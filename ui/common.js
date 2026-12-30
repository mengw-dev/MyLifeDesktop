import {
  CloudSun,
  Sun,
  Cloud,
  CloudFog,
  CloudRain,
  CloudDrizzle,
  CloudSnow,
  CloudLightning,
  Wind,
  Rainbow,
  Snowflake,
} from 'lucide-vue-next';
import exifr from 'exifr';
export const quick = location.hash === '#quick';
export const invoke = (op, value) =>
  window.journal.invoke(op, value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
export const pad = (n) => ('0' + n).slice(-2);
export function localDate(d = new Date()) {
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
}
export const stamp = (date) => Date.parse(date) / 86400000;
export const dateAt = (n) => new Date(Math.round(n) * 86400000).toISOString().slice(0, 10);
export function label(d) {
  return d.slice(0, 4) + ' 年 ' + Number(d.slice(5, 7)) + ' 月 ' + Number(d.slice(8, 10)) + ' 日';
}
export const weekday = (d) => '星期' + '日一二三四五六'[new Date(d).getUTCDay()];
export const title = (e) =>
  e.title?.trim() ||
  e.text.trim().split('\n')[0].slice(0, 42) ||
  e.photos[0]?.caption ||
  '照片 · ' + e.photos.length + ' 张';
export const empty = (date = localDate()) => ({
  id: crypto.randomUUID(),
  date,
  text: '',
  title: '',
  weather: '',
  star: false,
  tags: '',
  photos: [],
  later: [],
  rev: 0,
});
export const weathers = [
  '晴天',
  '多云',
  '阴天',
  '雾',
  '小雨',
  '大雨',
  '雷雨',
  '小雪',
  '大雪',
  '大风',
  '雨后彩虹',
];
export const paint = import.meta.glob('../assets/scenes/**/*.{webp,jpg}', {
  eager: true,
  import: 'default',
});
export function season(month) {
  return ['winter', 'spring', 'summer', 'autumn', 'winter'][Math.floor(month / 3)];
}
export function background(month, dark, scene) {
  if (scene === 'paper') return '';
  const key =
    scene === 'lake'
      ? 'lake-' + (dark ? 'night' : 'day') + '.jpg'
      : 'steps/' + season(month) + '-' + (dark ? 'night' : 'day') + '.webp';
  return paint['../assets/scenes/' + key];
}
export const dataUrl = (f) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(f);
  });
export async function prepare(file) {
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type) || file.size > 80 * 1024 * 1024)
    throw Error('请选择 80 MB 以内的 JPG、PNG 或 WebP 图片');
  const data = new Uint8Array(await file.arrayBuffer());
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  let taken = '';
  try {
    const tags = await exifr.parse(file, { pick: ['DateTimeOriginal'], reviveValues: false });
    const m = String(tags?.DateTimeOriginal).match(/^(\d{4}):(\d\d):(\d\d)/);
    if (m && dateAt(stamp(m.slice(1).join('-'))) === m.slice(1).join('-')) taken = m.slice(1).join('-');
  } catch {}
  const bitmap = await createImageBitmap(file);
  const s = Math.min(1, 650 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(s * bitmap.width));
  canvas.height = Math.max(1, Math.round(s * bitmap.height));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const small = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.82));
  return {
    photo: { id, taken, bytes:file.size, name: file.name, caption: '', ext: file.type.split('/')[1] },
    file: { id, data, thumb: new Uint8Array(await small.arrayBuffer()) },
    preview: URL.createObjectURL(small),
  };
}
export function errorText(e) {
  return String(e.message || e)
    .split('Error: ')
    .pop();
}

export const weatherCodes = {
  晴天: 'SUNNY',
  多云: 'CLOUDY',
  阴天: 'OVERCAST',
  雾: 'FOG',
  大风: 'WINDY',
  雨后彩虹: 'RAINBOW',
  小雨: 'LIGHT_RAIN',
  大雨: 'HEAVY_RAIN',
  雷雨: 'THUNDERSTORM',
  小雪: 'LIGHT_SNOW',
  大雪: 'HEAVY_SNOW',
};

export const weatherGlyph = {
  晴天: Sun,
  多云: CloudSun,
  阴天: Cloud,
  雾: CloudFog,
  小雨: CloudDrizzle,
  大雨: CloudRain,
  雷雨: CloudLightning,
  小雪: CloudSnow,
  大雪: Snowflake,
  大风: Wind,
  雨后彩虹: Rainbow,
};
