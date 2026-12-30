const fs = require('node:fs'),
  path = require('node:path'),
  sharp = require('sharp'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { Library, digest } = require('../main/library.cjs');
const dir = path.join(process.argv[2], 'backend/src/main/resources/trial');
const get = (key) =>
  JSON.parse(fs.readFileSync(path.join(dir, 'college-life' + key + '.json'), 'utf8').trim());
const items = get(''),
  reviews = [...get('-month-profiles'), ...get('-year-profiles')];
const dates = items.map((e) => e.date).sort();
const draws = new Map(
  execFileSync('java', ['tools/WeatherDraw.java', dates[0], dates.at(-1)], {
    encoding: 'utf8',
    windowsHide: true,
  })
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(' ')),
);
function weather(d) {
  const n = Number(draws.get(d)),
    m = +d.slice(5, 7);
  if (n < 35) return '晴天';
  if (n < 58) return '多云';
  if (n < 70) return '阴天';
  if (n < 76) return '大风';
  if (n < 81) return '雾';
  if (m < 3 || m === 12) return n < 87 ? '小雨' : n < 97 ? '小雪' : '大雪';
  if (m >= 5 && m <= 9) return n < 90 ? '小雨' : n < 95 ? '大雨' : '雷雨';
  return n < 96 ? '小雨' : n < 99 ? '大雨' : '雨后彩虹';
}
async function generate() {
  const images = new Map(),
    folder = path.join(dir, 'college-life-illustrations');
  for (const name of fs.readdirSync(folder).filter((n) => n.endsWith('.webp'))) {
    const data = fs.readFileSync(path.join(folder, name));
    const thumb = await sharp(data)
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    images.set(name.slice(0, 10), { data, id: digest(data), thumb });
  }
  const out = path.resolve(process.argv[3] || 'build/大学四年.mylife');
  assert.ok(!fs.existsSync(out));
  const book = new Library(out, { create: true });
  try {
    const photos = new Map();
    book.tx(() => {
      for (const [i, r] of items.entries()) {
        const file = r.type === 'DIARY' && images.get(r.date);
        const p = file
          ? { id: file.id, ext: 'webp', taken: '', caption: '', name: r.date + ' ' + r.title + '.webp' }
          : null;
        if (p) photos.set(r.date, p);
        book.write(
          {
            id: 'sample-' + String(i).padStart(5, '0'),
            date: r.date,
            title: r.title,
            text: r.content,
            weather: r.type === 'DIARY' ? weather(r.date) : '',
            tags: { DIARY: '生活日记', STUDY: '学习记录', EVENT: '重要时刻' }[r.type],
            star: r.type === 'EVENT',
            photos: p ? [p] : [],
            later: [],
            rev: 0,
          },
          file ? [file] : [],
          false,
        );
      }
      for (const r of reviews) {
        const id = String(r.year) + (r.month ? '-' + String(r.month).padStart(2, '0') : '');
        const photo = [...photos].find(([d]) => d.startsWith(id))?.[1];
        book.put('review', id, { id, title: r.title, text: r.summary, photo });
      }
      book.put('prefs', 'user', {
        title: '大学四年',
        theme: 'dark',
        scene: 'steps',
        camera: { center: Date.parse('2025-08-21') / 86400000, scale: 90 },
        cover: photos.get('2025-08-21'),
      });
    });
    const state = book.state();
    console.log(
      book.verify(),
      state.reviews.length,
      photos.size,
      weather('2025-08-21'),
      dates[0],
      dates.at(-1),
    );
    assert.equal(state.items.length, items.length);
    assert.equal(state.reviews.length, reviews.length);
    assert.equal(photos.size, images.size);
    for (const e of state.items) {
      const src = items[Number(e.id.slice(7))];
      assert.deepEqual([e.text, e.title, e.date], [src.content, src.title, src.date]);
    }
  } finally {
    book.close();
  }
}
generate().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
