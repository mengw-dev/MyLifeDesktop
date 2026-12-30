import { readerId } from '../../main/reader-id.mjs';
import { snapshotTimeline } from './timelineSnapshot';
import { settings, version, library } from './session';
import { weatherCodes } from '../../ui/common';

// Web routes expect decimal IDs. The reversible lookup stays in memory. Never rename vault entries.
const aliases = new Map();
export function alias(key) {
  if (!key) return null;
  if (!aliases.has(key)) aliases.set(key, readerId(key));
  return aliases.get(key);
}
// Old books retain their original rows. Only a deliberate edit saves a unified diary.
export const kind = (e) =>
  e.kind === 'event' || (!e.kind && e.tags === '重要时刻') ? 'event' : 'diary';
function forReader(e) {
  if (e.kind !== 'study' && (e.kind || e.tags !== '学习记录')) return e;
  const text = [
    e.text,
    e.understanding && '当时的理解\n' + e.understanding,
    e.questions && '留下的问题\n' + e.questions,
  ]
    .filter(Boolean)
    .join('\n\n');
  return {
    ...e,
    kind: 'diary',
    tags: e.tags === '学习记录' ? '' : e.tags,
    text,
    understanding: null,
    questions: null,
  };
}
export const iso = (n) => new Date(n || Date.now()).toISOString();
export const brief = (e) => ({ type: kind(e), id: alias(e.id), date: e.date, title: e.title });
const byDate = (a, b) => b.date.localeCompare(a.date) || b.order - a.order || b.id.localeCompare(a.id);
export function stages() {
  return settings().chapters.map((c, i) => ({
    ...c,
    id: c.id || alias(c.from + c.name),
    startDate: c.startDate || c.from + '-01',
    endDate:
      c.endDate ||
      (c.to
        ? new Date(Date.UTC(+c.to.slice(0, 4), +c.to.slice(5), 0)).toISOString().slice(0, 10)
        : null),
    sortOrder: c.sortOrder ?? i,
    mediaIds: c.mediaIds || [],
  }));
}
function build() {
  const entries = new Map(),
    media = new Map(),
    records = [],
    index = [],
    reviews = [],
    phases = stages();
  function addPhoto(p, when, owner) {
    if (!p) return null;
    const id = alias(p.id);
    if (!media.has(id))
      media.set(id, {
        id,
        photo: p,
        owners: [],
        originalName: p.name || '照片',
        description: p.caption || null,
        takenDate: p.taken || null,
        mimeType: 'image/' + p.ext,
        sizeBytes: p.bytes || p.size || 0,
        createdAt: iso(when),
        templatePhoto: false,
      });
    const m = media.get(id);
    if (owner) m.owners.push(brief(owner));
    return id;
  }
  for (const p of settings().loosePhotos || []) addPhoto(p, p.added);
  for (const original of library.items) {
    const e = forReader(original);
    const { id, title, type, date } = brief(e);
    if (entries.has(id)) throw Error('记录标识冲突，请使用备份导出。');
    entries.set(id, original);
    if (e.deleted) continue;
    const mediaIds = e.photos.map((p) => addPhoto(p, e.created, e));
    const stageId =
      e.stageId === undefined
        ? phases.find((s) => s.startDate <= date && (!s.endDate || s.endDate >= date))?.id
        : e.stageId;
    for (const mediaId of mediaIds) {
      const image = media.get(mediaId);
      if (image && stageId) (image.stages ||= new Set()).add(stageId);
    }
    const record = {
      id,
      title,
      tags: e.tags || '',
      stageId: stageId || null,
      version: e.rev,
      mediaIds,
      content: e.text,
      recordDate: date,
      eventDate: date,
      studyDate: date,
      description: e.text,
      weatherCode: weatherCodes[e.weather] || null,
      understanding: e.understanding || null,
      questions: e.questions || null,
      noteId: null,
      diaryId: e.diaryId || null,
      createdAt: iso(e.created),
      updatedAt: iso(e.updated),
    };
    records.push({ type, record });
    index.push({
      ...brief(e),
      order: e.created,
      stageId: record.stageId,
      coverMediaId: mediaIds[0] || null,
      text: [
        e.text,
        e.tags,
        e.weather,
        e.understanding,
        e.questions,
        ...(e.later || []).map((n) => n.text),
        ...e.photos.map((p) => p.caption),
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  for (const r of library.reviews)
    reviews.push({
      ...r,
      year: +r.id.slice(0, 4),
      month: +r.id.slice(5) || undefined,
      version: r.version || 0,
      summary: r.text,
      coverMediaId: addPhoto(r.photo),
      highlights: (r.highlights || []).map((h) => (h.type === 'study' ? { ...h, type: 'diary' } : h)),
    });
  const images = [...media.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const photos = images.map((m) => ({
    type: 'media',
    id: m.id,
    title: m.description || m.originalName,
    text: [m.originalName, ...m.owners.map((row) => row.title)].filter(Boolean).join(' '),
    stages: m.stages,
    coverMediaId: m.id,
    date: m.owners[0]?.date || m.takenDate || m.createdAt.slice(0, 10),
    order: 0,
  }));
  const dates = [...new Set(index.map((r) => r.date))].sort();
  const snapshots = new Map();
  function timeline(stageId) {
    if (!snapshots.has(stageId)) {
      const select = (k) =>
        records
          .filter((r) => r.type === k && (!stageId || r.record.stageId === stageId))
          .map((r) => r.record);
      snapshots.set(
        stageId,
        snapshotTimeline({
          diaries: select('diary'),
          studyRecords: [],
          events: select('event'),
          profiles: stageId ? [] : reviews.filter((r) => !r.month),
          monthProfiles: stageId ? [] : reviews.filter((r) => r.month),
        }),
      );
    }
    return snapshots.get(stageId);
  }
  return {
    entries,
    media,
    records,
    index: index.sort(byDate),
    all: [...index, ...photos].sort(byDate),
    reviews,
    images,
    dates,
    timeline,
  };
}
let cached,
  revision = -1;
export function catalog() {
  if (revision !== version()) {
    cached = build();
    revision = version();
  }
  return cached;
}
export function photoUrl(id, thumb) {
  const p = catalog().media.get(String(id))?.photo;
  return p ? 'yearbook-image://' + (thumb ? 'thumb' : 'original') + '/' + p.id : '';
}
export function paginate(rows, q) {
  const page = +q.page || 1,
    pageSize = +q.pageSize || 20,
    total = rows.length;
  return {
    page,
    pageSize,
    total,
    pages: Math.ceil(total / pageSize),
    records: rows.slice((page - 1) * pageSize, page * pageSize),
  };
}
export function filterRows(rows, q) {
  const word = (q.q || q.keyword || '').trim().toLowerCase(),
    types = q.types?.split(',');
  return rows.filter(
    (r) =>
      (!types || types.includes(r.type)) &&
      (!q.stageId || r.stageId === q.stageId || r.stages?.has(q.stageId)) &&
      (!q.from || r.date >= q.from) &&
      (!q.to || r.date <= q.to) &&
      (!word || [r.title, r.text, r.date].join(' ').toLowerCase().includes(word)),
  );
}
export function snippet(row, q) {
  const text = row.text || '',
    at = Math.max(0, text.toLowerCase().indexOf((q.q || '').toLowerCase()) - 24);
  return { ...row, snippet: (at ? '…' : '') + text.slice(at, at + 150) };
}
