// The host owns the active vault. Reader modules never persist private data in browser storage.
import { toRaw, ref } from 'vue';
export const draftState = ref('idle');
let host;
export const desktop = (op, value) => host.tool(op, value);
export const vaultStatus = () => host.status();
export const settings = () => host.settings();
export const persist = () => host.save();
let revision = 0;
export function replaceLibrary(data) {
  library.items = data.items;
  library.reviews = data.reviews;
  revision++;
}
export const version = () => revision;
export const library = { items: [], reviews: [] };
export function bindVault(adapter, data) {
  host = adapter;
  replaceLibrary(data);
  const p = settings();
  p.reader ||= {};
  p.loosePhotos ||= [];
  p.chapters ||= [];
  const keys = p.reader;
  keys['mylife.timeline.motionHintSeen'] ??= '1';
  // 新生年鉴只在首次打开时展示封面，不覆盖现有用户的偏好。
  if (!keys['mylife.showCover.1'] && !data.items.length && !data.reviews.length && !p.loosePhotos.length)
    ephemeral.firstCover = true;
  keys['mylife.showCover.1'] ??= 'off';
  keys['mylife.theme'] ??= p.theme === 'auto' ? 'system' : p.theme;
  keys['mylife.timeline.scene'] ??= p.scene === 'paper' ? 'plain' : p.scene;
  if (p.camera?.scale) keys['mylife.camera.1'] ??= JSON.stringify(p.camera);
  if (p.reduce) keys['mylife.motion.reduce'] ??= 'true';
}
export function store() {
  if (!host) return {};
  return toRaw(settings()).reader;
}
const ephemeral = {};
function storage(session) {
  const target = (k) => (session && !/draft|pending-create/i.test(k) ? ephemeral : store());
  return {
    getItem(k) {
      return target(k)?.[k] ?? null;
    },
    setItem(k, v) {
      const o = target(k);
      if (o[k] === String(v)) return;
      o[k] = String(v);
      if (o !== ephemeral) {
        if (/diaryDraft/i.test(k)) draftState.value = 'pending';
        host.schedule();
      }
    },
    removeItem(k) {
      const o = target(k);
      if (k in o) {
        delete o[k];
        if (o !== ephemeral) host.schedule();
      }
    },
  };
}
export function takeWelcomeCover() {
  const first = !!ephemeral.firstCover;
  delete ephemeral.firstCover;
  if (first) host.schedule();
  return first;
}
export const preferences = storage(false),
  temporary = storage(true);
export async function refreshVault() {
  await host.refresh();
}
let pending = Promise.resolve();
export function serialize(action) {
  const next = pending.then(action, action);
  pending = next.catch(() => {});
  return next;
}
export async function finishWrites() {
  await pending;
}
export function invalidate() {
  revision++;
}
