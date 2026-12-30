import { catalog, filterRows, snippet, paginate, brief, iso, stages } from './catalog';
import { library, settings } from './session';
import { localDate } from '../../ui/common';
export const kinds = { diaries: 'diary', events: 'event' };
export const notes = (e) =>
  (e.later || []).map((n, i) => ({ id: n.id || String(i + 1), writtenOn: n.date, content: n.text }));
export const cover = () => {
  const p = settings();
  return {
    title: p.title || '我的年鉴',
    dedication: p.dedication || '',
    dedicationTitle: p.dedicationTitle || '',
    version: p.coverVersion || 0,
  };
};
export const reviewKey = (y, m) => y + (m ? '-' + String(m).padStart(2, '0') : '');
export const requireRow = (row) => {
  if (!row) throw Error('记录已变动，请返回后重试。');
  return row;
};
export function read(path, q = {}) {
  const [, area, id, key, sub] = path.split('/');
  const c = catalog();
  if (area === 'timeline') {
    const t = c.timeline(q.stageId);
    switch (id) {
      case 'bounds':
        return t.bounds(q.types || undefined);
      case 'years':
        return key
          ? t.year(+key, q.types || undefined, q.eventPage)
          : t.years(q.types || undefined, q.fromYear, q.toYear);
      case 'months':
        return t.month(+key, +sub, q.types || undefined);
      case 'days':
        return t.day(key, { ...q, types: q.types || undefined });
      case 'page-index':
        return {
          dates: c.dates,
          matchingDates:
            q.types || q.stageId
              ? [...new Set(filterRows(c.index, q).map((r) => r.date))].sort()
              : null,
        };
      case 'records': {
        const rows = filterRows(c.index, q);
        if (key === 'calendar')
          return [
            ...new Map(
              rows
                .filter((r) => r.date.startsWith(q.date.slice(0, 7)))
                .map((r) => [r.type + r.date, { type: r.type, date: r.date }]),
            ).values(),
          ];
        if (key === 'position') {
          const offset = rows.filter((r) => r.date > q.date).length,
            count = rows.filter((r) => r.date === q.date).length;
          return {
            offset,
            count,
            previousDate: rows[offset + count]?.date,
            nextDate: rows[offset - 1]?.date,
          };
        }
        const page = paginate(rows, q);
        return { ...page, records: page.records.map((r) => snippet(r, q)) };
      }
    }
  }
  if (area === 'search') {
    const page = paginate(filterRows(c.all, q), q);
    return { ...page, records: page.records.map((r) => snippet(r, q)) };
  }
  if (area === 'yearbook') {
    if (id === 'cover')
      return {
        cover: cover(),
        firstYear: +c.dates[0]?.slice(0, 4) || null,
        lastYear: +c.dates.at(-1)?.slice(0, 4) || null,
      };
    if (id === 'bookmarks')
      return [...c.entries.values()].filter((e) => !e.deleted && e.star).map(brief);
    if (id === 'diaries') return notes(requireRow(c.entries.get(key)));
    if (id === 'photos') return c.media.get(key)?.owners || [];
    if (id === 'memories') {
      const today = localDate(),
        past = c.dates.filter((d) => d < today);
      if (!q.random) return past.filter((d) => d.slice(5) === today.slice(5));
      const pool = past.length > 1 ? past.filter((d) => d !== q.previous) : past;
      return pool.length ? [pool[Math.floor(Math.random() * pool.length)]] : [];
    }
  }
  if (area === 'year-profiles' || area === 'month-profiles') {
    if (!id) return c.reviews.filter((r) => !r.month).sort((a, b) => b.year - a.year);
    return (
      c.reviews.find((r) => r.id === reviewKey(id, key)) || {
        year: +id,
        month: +key || undefined,
        version: 0,
        title: null,
        summary: null,
        coverMediaId: null,
        highlights: [],
      }
    );
  }
  if (area === 'media') {
    if (id) return requireRow(c.media.get(id));
    const word = (q.q || '').trim().toLowerCase();
    return paginate(
      c.images.filter((p) =>
        [p.originalName, p.description, p.takenDate, ...p.owners.flatMap((r) => [r.title, r.date])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(word),
      ),
      q,
    );
  }
  if (area === 'life-stages')
    return id
      ? requireRow(stages().find((s) => s.id === id))
      : stages().sort((a, b) => a.sortOrder - b.sortOrder);
  if (area === 'deleted-records')
    return paginate(
      library.items
        .filter((e) => e.deleted)
        .sort((a, b) => b.deleted - a.deleted)
        .map((e) => ({
          ...brief(e),
          recordType: brief(e).type,
          photoCount: e.photos?.length ?? 0,
          fallbackTitle: e.text?.trim().split('\n', 1)[0].slice(0, 60) || e.photos?.[0]?.name || '',
          deletedAt: iso(e.deleted),
          expiresAt: iso(e.deleted + 2592000000),
        })),
      q,
    );
  if (kinds[area]) {
    if (id)
      return requireRow(c.records.find((r) => r.record.id === id && r.type === kinds[area])).record;
    const hits = new Set(filterRows(c.index, { ...q, types: kinds[area] }).map((r) => r.id));
    return paginate(
      c.records
        .filter((r) => hits.has(r.record.id))
        .map((r) => r.record)
        .sort((a, b) => b.recordDate.localeCompare(a.recordDate)),
      q,
    );
  }
  throw Error('本机年鉴未支持此项读取 ' + path);
}
