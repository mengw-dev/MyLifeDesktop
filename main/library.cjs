const { DatabaseSync } = require('node:sqlite');
const { randomBytes, randomUUID, scryptSync, createHash, timingSafeEqual } = require('node:crypto');
const { open, seal, unlock, headerFor, validatePassword } = require('./keys.cjs');
const fs = require('node:fs');
const path = require('node:path');
const digest = (raw) => createHash('sha256').update(raw).digest('hex');
const validId = (id) => typeof id === 'string' && /^[a-z0-9-]{1,80}$/i.test(id);
const dateOK = (s) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const oneDay = 86400000;
function required(ok, reason = '资料格式不正确') {
  if (!ok) throw Error(reason);
}
class Library {
  constructor(file, { create = false, readonly = false } = {}) {
    this.file = file;
    this.readonly = readonly;
    this.key = null;
    if (!fs.existsSync(file) && !create) throw Error('未找到原年鉴，请重新接入资料盘。');
    const fresh = !fs.existsSync(file);
    this.db = new DatabaseSync(file, { readOnly: readonly, allowExtension: false });
    try {
      this.db.exec(
        'PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=2000; PRAGMA cell_size_check=ON;',
      );
      if (!readonly)
        this.db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;');
      if (fresh) {
        this.tx(() => {
          this.db.exec(
            'CREATE TABLE vault(id INTEGER PRIMARY KEY CHECK(id=1), header TEXT NOT NULL); CREATE TABLE item(kind TEXT NOT NULL,id TEXT NOT NULL,body BLOB NOT NULL,PRIMARY KEY(kind,id));',
          );
          this.db
            .prepare('INSERT INTO vault VALUES(1,?)')
            .run(JSON.stringify(headerFor(randomBytes(32))));
        });
      }
      this.header = JSON.parse(this.db.prepare('SELECT header FROM vault WHERE id=1').get().header);
      required(this.header.version === 1, '此年鉴的格式暂不支持。');
      required(!!this.header.local !== !!this.header.password, '年鉴密钥信息不完整。');
      if (this.header.local) this.enter('');
    } catch (e) {
      this.db.close();
      throw e;
    }
  }
  tx(fn) {
    required(!this.readonly, '当前资料只读，请复制到可写位置。');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      this.db.exec('COMMIT');
      return value;
    } catch (e) {
      try {
        this.db.exec('ROLLBACK');
      } catch {}
      throw e;
    }
  }
  get protected() {
    return Boolean(this.header.password);
  }
  // 编辑密码仅限制本应用中的修改。旧版加密年鉴仍由原来的密码解锁。
  get writer() {
    return this.header.local ? this.header.writer : undefined;
  }
  updateWriter(writer) {
    required(!this.protected && this.header.local);
    const next = { ...this.header, writer };
    this.tx(() => {
      this.db.prepare('UPDATE vault SET header=? WHERE id=1').run(JSON.stringify(next));
    });
    this.header = next;
  }
  setWriter(pass, sample = false) {
    validatePassword(pass);
    const salt = randomBytes(16).toString('hex');
    this.updateWriter({ salt, hash: scryptSync(pass, salt, 32).toString('hex'), sample });
  }
  verifyWriter(pass) {
    const writer = this.writer;
    required(
      writer &&
        typeof pass === 'string' &&
        timingSafeEqual(scryptSync(pass, writer.salt, 32), Buffer.from(writer.hash, 'hex')),
      '编辑密码不对，请再试一次。',
    );
  }
  requestReset() {
    required(this.writer);
    if (!this.writer.resetAt) this.updateWriter({ ...this.writer, resetAt: Date.now() + oneDay });
  }
  resetWriter(pass) {
    required(this.writer?.resetAt > 0 && Date.now() >= this.writer.resetAt, '还没到重设时间。');
    this.setWriter(pass);
  }
  enter(pass, recover = false) {
    const key = unlock(this.header, pass, recover);
    required(key.length === 32);
    this.key = key;
  }
  lock() {
    this.key?.fill(0);
    this.key = null;
  }
  close() {
    this.lock();
    this.db.close();
  }
  changePassword({ current, pass, code, recover }) {
    required(!this.writer);
    const old = unlock(this.header, current, recover);
    required(timingSafeEqual(this.key, old), '请重新打开年鉴。');
    if (pass) required(/^[\dA-F]{5}(-[\dA-F]{5}){7}$/.test(code), '请先保存恢复密钥。');
    // Rotate the content key as well, so an old unprotected backup never unlocks new entries.
    old.fill(0);
    const key = randomBytes(32),
      next = headerFor(key, pass, code);
    this.tx(() => {
      for (const { kind, id } of this.db.prepare('SELECT kind,id FROM item').all()) {
        const raw = this.raw(kind, id);
        this.put(kind, id, raw, key);
      }
      this.db.prepare('UPDATE vault SET header=? WHERE id=1').run(JSON.stringify(next));
    });
    this.lock();
    this.key = key;
    this.header = next;
  }
  raw(kind, id) {
    required(this.key, '年鉴已锁定');
    const row = this.db.prepare('SELECT body FROM item WHERE kind=? AND id=?').get(kind, id);
    return row ? open(this.key, kind + ':' + id, row.body) : null;
  }
  read(kind, id) {
    const x = this.raw(kind, id);
    return x ? JSON.parse(x) : null;
  }
  put(kind, id, data, key = this.key) {
    required(key && validId(id));
    this.db
      .prepare('INSERT OR REPLACE INTO item VALUES(?,?,?)')
      .run(
        kind,
        id,
        seal(key, kind + ':' + id, Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))),
      );
  }
  list(kind) {
    required(this.key, '年鉴已锁定');
    return this.db
      .prepare('SELECT id,body FROM item WHERE kind=?')
      .all(kind)
      .map((x) => JSON.parse(open(this.key, kind + ':' + x.id, x.body)));
  }
  state() {
    return {
      items: this.list('entry'),
      settings: this.read('prefs', 'user') || {},
      reviews: this.list('review'),
      protected: this.protected,
      readonly: this.readonly,
    };
  }
  attach(photos, files) {
    const existing = this.db.prepare("SELECT 1 FROM item WHERE kind='photo' AND id=?");
    for (const p of photos) {
      required(validId(p.id));
      if (existing.get(p.id)) continue;
      const f = files.find((x) => x.id === p.id);
      required(f?.data?.length && f.thumb?.length, '照片未完成复制，请重新选择。');
      const data = Buffer.from(f.data);
      required(digest(data) === p.id, '照片校验失败，请重新选择。');
      this.put('photo', p.id, data);
      this.put('thumb', p.id, Buffer.from(f.thumb));
    }
  }
  save(entry, files = [], snapshot = false) {
    return this.tx(() => this.write(entry, files, snapshot));
  }
  write(entry, files, snapshot) {
    const { id, date, text, photos } = entry;
    required(validId(id) && dateOK(date) && typeof text === 'string' && Array.isArray(photos));
    required(
      text.trim() || entry.title?.trim() || photos.length,
      '请保留文字或照片，删除整篇请使用「移到最近删除」。',
    );
    const old = this.read('entry', id);
    required((old?.rev || 0) === (entry.rev || 0), '内容已更新，请保留当前文字并重新打开。');
    this.attach(photos, files);
    const now = Date.now();
    if (old && (snapshot || now - (old.lastHistory || 0) > 300000)) {
      this.put('history', randomUUID(), { at: now, entry: old });
      entry.lastHistory = now;
    }
    const next = { ...entry, rev: (old?.rev || 0) + 1, created: old?.created || now, updated: now };
    this.put('entry', id, next);
    return { rev: next.rev, created: next.created, updated: now, lastHistory: next.lastHistory };
  }
  history(id) {
    return this.list('history')
      .filter((h) => h.entry.id === id)
      .sort((a, b) => b.at - a.at)
      .slice(0, 30);
  }
  review(r, files) {
    required(validId(r.id) && /^\d{4}(-\d{2})?$/.test(r.id));
    this.tx(() => {
      required(!!(r.title?.trim() || r.text?.trim() || r.photo || r.highlights?.length),
        '回顾内容为空，原回顾已保留。');
      const old = this.read('review', r.id);
      if (r.version !== undefined)
        required(r.version === (old?.version ?? 0) + 1, '回顾已变动，请重新打开。');
      this.attach(r.photo ? [r.photo] : [], files);
      this.put('review', r.id, r);
    });
  }
  removeReview(id, version) {
    required(validId(id) && /^\d{4}(-\d{2})?$/.test(id));
    this.tx(() => {
      const old = this.read('review', id);
      required(old && (old.version ?? 0) === version, '回顾已变动，请重新打开。');
      this.db.prepare("DELETE FROM item WHERE kind='review' AND id=?").run(id);
    });
  }
  purge(id) {
    this.tx(() => {
      const remove = this.db.prepare('DELETE FROM item WHERE kind=? AND id=?');
      const gone = new Set();
      for (const e of this.list('entry')) {
        if (e.deleted && (e.id === id || e.deleted < Date.now() - 30 * oneDay)) {
          remove.run('entry', e.id);
          gone.add(e.id);
        }
      }
      const seen = new Set();
      const keep = (e) => e.photos.forEach((p) => seen.add(p.id));
      for (const e of this.list('entry')) keep(e);
      for (const r of this.list('review')) if (r.photo) seen.add(r.photo.id);
      const prefs = this.read('prefs', 'user');
      if (prefs?.cover) seen.add(prefs.cover.id);
      for (const photo of prefs?.loosePhotos || []) seen.add(photo.id);
      for (const h of this.db.prepare("SELECT id FROM item WHERE kind='history'").all()) {
        const v = this.read('history', h.id);
        if (gone.has(v.entry.id) || v.at < Date.now() - 30 * oneDay) remove.run('history', h.id);
        else keep(v.entry);
      }
      for (const x of this.db.prepare("SELECT id FROM item WHERE kind='photo'").all())
        if (!seen.has(x.id)) {
          remove.run('photo', x.id);
          remove.run('thumb', x.id);
        }
    });
  }
  verify() {
    required(this.db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', '年鉴文件损坏');
    const ids = new Set(),
      thumbs = new Set(),
      links = [];
    for (const { kind, id } of this.db.prepare('SELECT kind,id FROM item').all()) {
      required(validId(id) && ['photo', 'thumb', 'entry', 'history', 'review', 'prefs'].includes(kind));
      const raw = this.raw(kind, id);
      if (kind === 'photo') {
        required(digest(raw) === id, '原图校验未通过');
        ids.add(id);
      } else if (kind === 'thumb') thumbs.add(id);
      else {
        const v = JSON.parse(raw);
        if (kind === 'entry' || kind === 'history') {
          const e = kind === 'entry' ? v : v.entry;
          required(
            validId(e.id) &&
              dateOK(e.date) &&
              typeof e.text === 'string' &&
              Array.isArray(e.photos) &&
              (kind !== 'entry' || id === e.id),
          );
          links.push(...e.photos.map((x) => x.id));
        } else {
          if (v.photo || v.cover) links.push((v.photo || v.cover).id);
          if (kind === 'prefs') for (const image of v.loosePhotos || []) links.push(image.id);
        }
      }
    }
    required(
      links.every((id) => ids.has(id) && thumbs.has(id)),
      '备份中缺少关联照片',
    );
    return { photos: ids.size, entries: this.list('entry').length };
  }
  backup(target) {
    required(!fs.existsSync(target), '请选一个新的文件名，以保留旧备份。');
    const tmp = target + '.' + randomUUID() + '.partial';
    try {
      this.db.prepare('VACUUM INTO ?').run(tmp);
      const check = new Library(tmp, { readonly: true });
      try {
        check.key = Buffer.from(this.key);
        check.verify();
      } finally {
        check.close();
      }
      fs.renameSync(tmp, target);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }
}
module.exports = { Library, digest, dateOK, required };
