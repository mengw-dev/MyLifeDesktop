import { catalog, alias, stages } from './catalog';
import { settings, persist, refreshVault, invalidate, serialize, vaultStatus } from './session';
import { cover, notes, kinds, requireRow, reviewKey, read } from './queries';
import { empty, localDate, invoke, prepare } from '../../ui/common';
import { weatherLabels } from '../shared/types/weather';
export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
  get writeUncertain() {
    return this.code === -1;
  }
}
function checkVersion(before, expected, code = 40902) {
  if (expected != null && +expected !== before)
    throw new ApiError(code, '记录已变更，请核对后再保存。', 409);
}
async function patchSettings(patch) {
  const p = settings(),
    old = { ...p };
  Object.assign(p, patch);
  try {
    await persist();
    invalidate();
  } catch (error) {
    for (const key of Object.keys(patch)) {
      if (Object.hasOwn(old, key)) p[key] = old[key];
      else delete p[key];
    }
    throw error;
  }
}
async function save(entry, snapshot = false) {
  await invoke('save', { entry, files: [], snapshot });
  await refreshVault();
}
function photo(id) {
  return requireRow(catalog().media.get(id)).photo;
}
// 连续编辑扉页标题、正文时只提交改动的那一项，避免后一次保存覆盖前一次。
export function saveBookText(field, original, value) {
  const owner = settings();
  return serialize(async () => {
    const status = vaultStatus();
    if (owner !== settings() || status.guest || status.readonly) throw Error('请先登录编辑。');
    const yearly = /^year-\d{4}$/.test(field);
    if (!yearly && !['dedicationTitle', 'dedication'].includes(field)) throw Error('文字位置无效。');
    const current = yearly ? owner.yearTitles?.[field] : owner[field];
    if ((current || '') !== original) throw Error('文字已变动，请重新打开后再修改。');
    if (yearly) {
      const yearTitles = { ...owner.yearTitles };
      if (value) yearTitles[field] = value;
      else delete yearTitles[field];
      await patchSettings({ yearTitles });
    } else {
      await patchSettings({ [field]: value, coverVersion: (owner.coverVersion || 0) + 1 });
    }
    return cover();
  });
}

export function uploadMedia(file, description, takenDate) {
  return serialize(async () => {
    const { photo: p, file: bytes, preview } = await prepare(file);
    URL.revokeObjectURL(preview);
    const id = alias(p.id);
    if (!catalog().media.has(id)) {
      Object.assign(p, {
        caption: description || '',
        taken: takenDate || p.taken,
        bytes: file.size,
        added: Date.now(),
      });
      await window.journal.invoke('stagePhoto', bytes);
      await patchSettings({ loosePhotos: [...settings().loosePhotos, p] });
    }
    return catalog().media.get(id);
  });
}
export async function change(method, path, data = {}, q = {}, config = {}) {
  const [, area, id, key, sub, noteId] = path.split('/');
  const c = catalog(),
    p = settings(),
    remove = method === 'delete';
  const entry = (id) => requireRow(c.entries.get(id));
  if (kinds[area]) {
    const requestKey = config.headers?.['Idempotency-Key'];
    if (!id && requestKey) {
      const found = [...c.entries.values()].find((e) => e.requestKey === requestKey);
      if (found) return alias(found.id);
    }
    const e = id ? entry(id) : empty(),
      kind = kinds[area];
    checkVersion(e.rev, data.expectedVersion ?? q.expectedVersion);
    if (remove) {
      await save({ ...e, deleted: Date.now() }, true);
      return null;
    }
    const next = {
      ...e,
      kind,
      requestKey: e.requestKey || requestKey,
      date: data.recordDate || data.eventDate,
      title: data.title || '',
      text: data.content ?? data.description ?? '',
      stageId: data.stageId || null,
      photos: data.mediaIds ? data.mediaIds.map(photo) : e.photos,
      weather: weatherLabels[data.weatherCode] || '',
      understanding: data.understanding || null,
      questions: data.questions || null,
      diaryId: data.diaryId || null,
    };
    if (!id) next.tags = { event: '重要时刻', diary: '' }[kind];
    if (kind === 'diary' && typeof data.tags === 'string') next.tags = data.tags.trim();
    await save(next, !!id);
    return id ? null : alias(next.id);
  }
  if (area === 'yearbook') {
    if (id === 'cover') {
      checkVersion(p.coverVersion || 0, data.expectedVersion, 40908);
      await patchSettings({
        title: data.title,
        dedicationTitle: data.dedicationTitle,
        dedication: data.dedication,
        coverVersion: (p.coverVersion || 0) + 1,
      });
      return cover();
    }
    if (id === 'bookmarks') {
      await save({ ...entry(sub), star: !!q.folded });
      return;
    }
    if (id === 'diaries' && sub === 'afterthoughts') {
      const e = entry(key),
        list = notes(e).map((n) => ({ id: n.id, date: n.writtenOn, text: n.content }));
      if (!remove && !list.some((n) => n.id === noteId))
        list.push({ id: noteId, date: localDate(), text: data.content });
      await save({ ...e, later: remove ? list.filter((n) => n.id !== noteId) : list }, true);
      return notes(catalog().entries.get(key));
    }
  }
  if (area === 'year-profiles' || area === 'month-profiles') {
    const before = read(path);
    checkVersion(before.version || 0, data.expectedVersion ?? q.expectedVersion, 40908);
    if (remove) {
      await invoke('removeReview', { id: reviewKey(id, key), version: Number(q.expectedVersion) });
      await refreshVault();
      return;
    }
    const review = {
      id: reviewKey(id, key),
      version: (before.version || 0) + 1,
      title: data.title || '',
      text: data.summary || '',
      photo: data.coverMediaId ? photo(data.coverMediaId) : null,
      highlights: (data.highlights || []).map((h) => {
        const r = c.entries.get(h.id),
          m = c.media.get(h.id);
        return { ...h, title: r?.title || m?.originalName, date: r?.date || m?.takenDate };
      }),
    };
    await invoke('review', { review, files: [] });
    await refreshVault();
    return read(path);
  }
  if (area === 'deleted-records') {
    const e = entry(id);
    if (!e.deleted) throw Error('这篇记录已经恢复');
    if (remove) {
      await invoke('purge', e.id);
      await refreshVault();
      return null;
    }
    await save({ ...e, deleted: 0 });
    return { missingMediaCount: 0, categoryChanged: false };
  }
  if (area === 'life-stages') {
    let list = stages(),
      newId = id || alias(crypto.randomUUID());
    if (id === 'order')
      list = list.map((s) => ({
        ...s,
        sortOrder: data.items.find((i) => i.id === s.id)?.sortOrder ?? s.sortOrder,
      }));
    else if (remove) list = list.filter((s) => s.id !== id);
    else {
      const { expected, ...values } = data;
      const row = { ...list.find((s) => s.id === id), ...values, id: newId };
      row.from = row.startDate.slice(0, 7);
      row.to = row.endDate?.slice(0, 7) || '';
      list = [...list.filter((s) => s.id !== id), row];
    }
    await patchSettings({ chapters: list });
    return id ? null : newId;
  }
  if (area === 'media') {
    const m = requireRow(c.media.get(id));
    if (
      remove &&
      Object.entries(p.reader).some(
        ([k, value]) => /draft|pending-create/i.test(k) && String(value).includes(id),
      )
    )
      throw Error('草稿仍在使用这张照片。请先打开草稿，移除照片后再删除。');
    if (
      remove &&
      (m.owners.length ||
        c.reviews.some((r) => r.coverMediaId === id) ||
        stages().some((s) => s.coverMediaId === id || s.mediaIds.includes(id)) ||
        p.cover?.id === m.photo.id)
    )
      throw Error('照片仍在年鉴中使用，请先移除关联。');
    const next = { ...m.photo, caption: data.description || '', taken: data.takenDate ?? '' };
    const loose = p.loosePhotos.filter((x) => x.id !== m.photo.id);
    if (!remove) {
      if (m.owners.length) {
        await invoke('metadata', { photo: next });
        await refreshVault();
      }
      loose.push(next);
    }
    await patchSettings({ loosePhotos: loose });
    return remove ? null : catalog().media.get(id);
  }
  throw Error('本机年鉴未支持此项操作 ' + path);
}
