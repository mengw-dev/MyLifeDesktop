const test = require('node:test'),
  assert = require('node:assert/strict');
const { Library, digest } = require('../main/library.cjs');
const { recoveryCode } = require('../main/keys.cjs');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
function sample(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '年鉴-'));
  const file = path.join(dir, 'book.mylife');
  const book = new Library(file, { create: true });
  t.after(() => {
    book.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const data = Buffer.from('virtual photo'),
    id = digest(data);
  const entry = { id: 'a', text: '落雪的那天', date: '2024-02-29', photos: [{ id }], later: [] };
  const files = [{ id, data, thumb: data }];
  return { book, entry, files, dir, file };
}
test('记录、备份和图片关联', (t) => {
  const { book, entry, files, dir } = sample(t);
  Object.assign(entry, book.save(entry, files));
  assert.throws(() => book.save({ ...entry, rev: 0 }));
  Object.assign(entry, book.save({ ...entry, text: '第二次' }, [], true));
  assert.equal(book.history(entry.id)[0].entry.text, '落雪的那天');
  const dest = path.join(dir, '备份.mylife');
  book.backup(dest);
  assert.throws(() => book.backup(dest));
  const old = new Library(dest, { readonly: true });
  assert.deepEqual(old.verify(), { entries: 1, photos: 1 });
  old.backup(path.join(dir, '恢复.mylife'));
  old.close();
  book.save({ ...entry, deleted: Date.now() });
  book.purge(entry.id);
  assert.deepEqual(book.verify(), { entries: 0, photos: 0 });
});
test('异机凭恢复密钥重设密码', (t) => {
  const { book, entry, files, dir } = sample(t);
  book.save(entry, files);
  const code = recoveryCode(),
    pass = '秘密test1234';
  book.changePassword({ pass, code });
  book.lock();
  assert.throws(() => book.state());
  assert.throws(() => book.enter('bad'));
  book.enter(code, true);
  book.changePassword({ current: code, recover: true, pass: '1234newtest', code: recoveryCode() });
  const dest = path.join(dir, '另一台电脑.mylife');
  book.backup(dest);
  const b = new Library(dest);
  assert.throws(() => b.enter(pass));
  b.enter('1234newtest');
  assert.equal(b.state().items[0].text, entry.text);
  assert.equal(b.verify().photos, 1);
  b.close();
  assert.ok(!fs.readFileSync(dest).includes(entry.text));
});
test('无效日期、丢失附件回滚，不能用空白覆盖已有内容', (t) => {
  const { book, entry, files } = sample(t);
  assert.throws(() => book.save({ ...entry, date: '2025-02-29' }, files));
  assert.throws(() => book.save(entry));
  assert.throws(() => book.save({ ...entry, text: ' ', photos: [] }));
  assert.deepEqual(book.verify(), { photos: 0, entries: 0 });
});

test('共享照片、历史版本与回顾的引用独立保留', (t) => {
  const { book, entry, files } = sample(t);
  Object.assign(entry, book.save(entry, files));
  const b = { ...entry, id: 'b', rev: 0 };
  book.save(b);
  book.review({ id: '2024', text: '月湖', photo: entry.photos[0] }, []);
  book.save({ ...entry, deleted: Date.now() });
  book.purge(entry.id);
  assert.deepEqual(book.verify(), { entries: 1, photos: 1 });
  assert.equal(book.raw('photo', entry.photos[0].id).toString(), 'virtual photo');
  assert.throws(() => book.review({ id: '2024', text: '  ' }, []), /原回顾/);
  assert.equal(book.state().reviews[0].text, '月湖');
  assert.throws(() => book.removeReview('2024', 12), /已变动/);
  book.removeReview('2024', 0);
  assert.equal(book.state().reviews.length, 0);
});
test('模拟跨二十年、同日多篇、原图与文字导出，排除回收站和历史', (t) => {
  const { book, entry, files, dir } = sample(t);
  const { exportBook } = require('../main/export.cjs');
  book.tx(() => {
    for (let year = 2005; year <= 2025; year++)
      for (let m = 1; m <= 12; m++) {
        const id = year + '-' + String(m).padStart(2, '0');
        book.write({ ...entry, id, date: id + '-02', text: '年鉴 ' + id, photos: [] }, [], false);
      }
  });
  Object.assign(entry, book.save({ ...entry, text: '旧版本内容' }, files));
  book.save(
    { ...entry, text: '清晨<script>1</script>', later: [{ date: '2026-10-12', text: '后来再看' }] },
    [],
    true,
  );
  book.save({ ...entry, id: 'b', text: '不导出的删除记录', rev: 0, deleted: Date.now() });
  assert.equal(book.verify().entries, 254);
  const { readerId } = require('../main/reader-id.mjs');
  book.review(
    {
      id: '2024',
      highlights: [
        { id: readerId(entry.id), type: 'diary', title: '旧版本内容' },
        { id: readerId('b'), type: 'diary', title: '不导出的删除记录' },
      ],
    },
    [],
  );
  book.put('prefs', 'user', { dedication: '  ' });
  const out = exportBook(book, dir, null);
  const json = JSON.parse(fs.readFileSync(path.join(out, '资料.json')));
  assert.equal(json.entries.length, 253);
  assert.equal(json.entries[0].date, '2005-01-02');
  assert.equal(json.entries.at(-1).date, '2025-12-02');
  const html = fs.readFileSync(path.join(out, '翻阅年鉴.html'), 'utf8');
  assert.match(html, /<\/head><body>.*年度精选.*<\/body><\/html>$/s);
  assert.doesNotMatch(html, /<p>\s*<\/p>/);
  assert.equal(json.reviews[0].highlights.length, 1);
  assert.ok(html.includes('后来再看') && html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('旧版本内容') && !html.includes('不导出的删除记录'));
  assert.deepEqual(fs.readFileSync(path.join(out, json.files[files[0].id])), files[0].data);
});
test('拒绝损坏副本与只读写入，模拟事务写入中断', (t) => {
  const { book, entry, files, dir } = sample(t);
  book.save(entry, files);
  assert.throws(() =>
    book.tx(() => {
      book.write({ ...entry, id: 'next' }, files);
      throw Error('模拟断开');
    }),
  );
  assert.equal(book.verify().entries, 1);
  const copy = path.join(dir, '备份.mylife');
  book.backup(copy);
  const reader = new Library(copy, { readonly: true });
  try {
    assert.throws(() => reader.save({ ...entry, id: 'next' }, files));
  } finally {
    reader.close();
  }
  const broken = new Library(copy);
  try {
    broken.db.prepare("DELETE FROM item WHERE kind='photo'").run();
    assert.throws(() => broken.verify());
    const bad = path.join(dir, '不能切换到此副本.mylife');
    assert.throws(() => broken.backup(bad));
    assert.equal(fs.existsSync(bad), false);
  } finally {
    broken.close();
  }
  assert.equal(book.verify().entries, 1);
});

test('编辑密码跟随副本，重复申请不延长，满 24 小时才可重设', (t) => {
  const { book, dir } = sample(t);
  const clock = t.mock.method(Date, 'now', () => 1800000000000);
  assert.throws(() => book.setWriter('   '));
  assert.throws(() => book.setWriter(''));
  book.setWriter('12345678', true);
  assert.throws(() => book.resetWriter('2'));
  book.requestReset();
  const deadline = Date.now() + 86400000;
  const copy = path.join(dir, 'copy.mylife');
  book.backup(copy);
  const restored = new Library(copy);
  try {
    clock.mock.mockImplementation(() => deadline - 1);
    restored.requestReset();
    assert.equal(restored.writer.resetAt, deadline);
    assert.throws(() => restored.resetWriter('2'));
    restored.verifyWriter('12345678');
    clock.mock.mockImplementation(() => deadline);
    restored.resetWriter('2');
    restored.verifyWriter('2');
    assert.throws(() => restored.verifyWriter('12345678'));
    assert.equal(restored.writer.sample, false);
    assert.equal(restored.writer.resetAt, undefined);
    book.verifyWriter('12345678');
  } finally {
    restored.close();
  }
});
test('旧密码年鉴不能开启免密码阅读或等待重设', (t) => {
  const { book } = sample(t);
  book.changePassword({ pass: 'legacy-test', code: recoveryCode() });
  assert.throws(() => book.setWriter('writer-test'));
  assert.throws(() => book.requestReset());
  book.lock();
  assert.throws(() => book.enter(''));
  book.enter('legacy-test');
});
