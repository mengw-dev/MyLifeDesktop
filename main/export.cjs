const { readerId } = require('./reader-id.mjs');
const fs = require('node:fs'),
  path = require('node:path');
const escape = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
// 精选保存时的标题可能已改名或被删除。只导出本次仍可见的内容。
function currentReviews(rows, entries, settings) {
  if (!rows.some((row) => row.highlights?.length)) return rows;
  const current = new Map();
  for (const e of entries) current.set(readerId(e.id), { date: e.date, title: e.title });
  const photos = [
    ...(settings.loosePhotos || []),
    ...entries.flatMap((e) => e.photos),
    ...rows.map((row) => row.photo),
  ];
  for (const p of photos)
    if (p?.id) current.set(readerId(p.id), { date: p.taken, title: p.caption || p.name });
  return rows.map((row) =>
    !row.highlights?.length
      ? row
      : {
          ...row,
          highlights: row.highlights
            .filter((h) => current.has(h.id))
            .map((h) => ({ ...h, ...current.get(h.id) })),
        },
  );
}
function exportBook(book, target, ids) {
  const dir = path.join(target, 'MyLife-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(dir);
  fs.mkdirSync(path.join(dir, '照片'));
  const { items, settings, reviews: originalReviews } = book.state();
  const selected = items
    .filter((e) => !e.deleted && (!ids || ids.includes(e.id)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  const reviews = ids ? [] : currentReviews(originalReviews, selected, settings);
  const included = new Map();
  function add(p) {
    if (!/^[a-f0-9]{64}$/.test(p.id)) throw Error('原图编号无效');
    if (!included.has(p.id)) {
      const ext = ['png', 'webp', 'jpeg'].includes(p.ext) ? p.ext : 'jpg';
      const name = '照片/' + p.id + '.' + ext;
      fs.writeFileSync(path.join(dir, name), book.raw('photo', p.id));
      included.set(p.id, name);
    }
    return included.get(p.id);
  }
  let html =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>私人年鉴</title><style>body{max-width:780px;margin:6vh auto;background:#faf7ef;color:#302b36;padding:25px;font:18px/2 serif}article{margin:38px 0;border-top:1px solid #c7b7a1}p{white-space:pre-wrap;overflow-wrap:anywhere}img{max-width:100%;max-height:75vh}a{color:#60466c}small{color:#816546}</style></head><body><h1 id="top">' +
    escape(settings.title || '我的年鉴') +
    '</h1>';
  if (!ids) {
    if (settings.cover) html += '<img src="' + add(settings.cover) + '">';
    if (settings.dedicationTitle?.trim()) html += '<h2>' + escape(settings.dedicationTitle) + '</h2>';
    if (settings.dedication?.trim()) html += '<p>' + escape(settings.dedication) + '</p>';
    for (const r of reviews)
      html +=
        '<h2>' +
        escape(r.id) +
        ' ' +
        escape(r.title) +
        '</h2>' +
        (r.text?.trim() ? '<p>' + escape(r.text) + '</p>' : '') +
        (r.highlights?.length
          ? '<h3>年度精选</h3><ul>' +
            r.highlights
              .map(
                (h) =>
                  '<li>' + escape([h.date, h.title].filter(Boolean).join(' · ') || '精选') + '</li>',
              )
              .join('') +
            '</ul>'
          : '') +
        (r.photo ? '<img src="' + add(r.photo) + '">' : '');
  }
  const months = [...new Set(selected.map((e) => e.date.slice(0, 7)))];
  html += months.map((m) => '<a href="#m' + m + '">' + m + '</a>　').join('');
  let prev = '',
    n = 0;
  for (const e of selected) {
    const m = e.date.slice(0, 7);
    if (m !== prev.slice(0, 7)) html += '<h2 id="m' + m + '">' + m + '</h2>';
    n = prev === e.date ? n + 1 : 1;
    prev = e.date;
    const root = path.join(dir, ...m.split('-'));
    fs.mkdirSync(root, { recursive: true });
    const title = e.date + ' ' + (e.star ? '★ ' : '') + (e.title || '');
    const meta = [e.weather, e.tags].filter(Boolean).join(' · ');
    const text = [e.text, e.understanding, e.questions].filter(Boolean).join('\n\n');
    let md = ['# ' + title, meta, text];
    html +=
      '<article><h2>' +
      escape(title) +
      '</h2>' +
      (meta.trim() ? '<small>' + escape(meta) + '</small>' : '') +
      (text.trim() ? '<p>' + escape(text) + '</p>' : '');
    for (const p of e.photos) {
      const src = add(p),
        caption = [p.taken, p.caption].filter(Boolean).join(' · ');
      md.push('![](../../' + src + ')', caption);
      html +=
        '<a href="' +
        src +
        '"><img loading="lazy" src="' +
        src +
        '"></a>' +
        (caption.trim() ? '<p>' + escape(caption) + '</p>' : '');
    }
    for (const note of e.later || []) {
      md.push('## 后来 · ' + note.date, note.text);
      html += '<h3>后来 · ' + escape(note.date) + '</h3><p>' + escape(note.text) + '</p>';
    }
    html += '<a href="#top">返回目录</a></article>';
    fs.writeFileSync(path.join(root, e.date + '-' + n + '.md'), md.join('\n\n'));
  }
  if (!ids) {
    const single = (settings.loosePhotos || []).filter((p) => !included.has(p.id));
    if (single.length) html += '<h2>相册中的其他照片</h2>';
    for (const p of single)
      html +=
        '<figure><img loading="lazy" src="' +
        add(p) +
        '"><figcaption>' +
        escape([p.taken, p.caption || p.name].filter(Boolean).join(' · ')) +
        '</figcaption></figure>';
  }
  fs.writeFileSync(path.join(dir, '翻阅年鉴.html'), html + '</body></html>');
  fs.writeFileSync(
    path.join(dir, '资料.json'),
    JSON.stringify(
      {
        entries: selected,
        reviews,
        chapters: ids ? [] : settings.chapters,
        cover: ids ? undefined : settings.cover,
        title: settings.title,
        dedication: ids ? undefined : settings.dedication,
        dedicationTitle: ids ? undefined : settings.dedicationTitle,
        yearTitles: ids ? undefined : settings.yearTitles,
        album: ids ? undefined : settings.loosePhotos,
        files: Object.fromEntries(included),
      },
      null,
      2,
    ),
  );
  return dir;
}
module.exports = { exportBook };
