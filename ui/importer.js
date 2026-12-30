import { empty, prepare, errorText } from './common';
import { ref, computed } from 'vue';
export function useImports(active, refresh, toast, loosePhotos = () => []) {
  const list = ref([]),
    progress = ref(''),
    session = ref(''),
    waiting = ref(false);
  let files = [],
    token = 0;
  const ready = computed(() => list.value.filter((p) => p.date && !p.skip && !p.error));
  function cancel() {
    token++;
    for (const p of list.value) if (p.url) URL.revokeObjectURL(p.url);
    list.value = [];
    files = [];
    progress.value = '';
    waiting.value = false;
  }
  async function scan(input) {
    cancel();
    const run = token;
    const known = new Set(active.value.flatMap((e) => e.photos.map((p) => p.id)));
    for (const p of loosePhotos()) known.add(p.id);
    const picked = Array.from(input);
    for (const [i, f] of picked.entries()) {
      if (run !== token) return;
      progress.value = '读取 ' + (i + 1) + ' / ' + picked.length;
      try {
        const p = await prepare(f);
        if (run !== token) {
          URL.revokeObjectURL(p.preview);
          return;
        }
        const duplicate = known.has(p.photo.id);
        known.add(p.photo.id);
        list.value.push({
          key: i,
          date: p.photo.taken,
          photo: p.photo,
          url: p.preview,
          skip: duplicate,
          duplicate,
        });
        if (!duplicate) files.push({ id: p.file.id, source: f, thumb: p.file.thumb });
      } catch (e) {
        if (run === token) list.value.push({ key: i, name: f.name, error: errorText(e) });
      }
    }
    if (run === token) {
      progress.value = '';
      list.value.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }
  }
  async function apply() {
    if (!ready.value.length || waiting.value || progress.value) return;
    if (ready.value.some((row) => !/^\d{4}-\d{2}-\d{2}$/.test(row.date)))
      return toast('请检查照片的日期，年份应为四位。');
    waiting.value = true;
    try {
      const batch = crypto.randomUUID(),
        days = new Map();
      for (const r of ready.value) {
        if (!days.has(r.date)) days.set(r.date, { ...empty(r.date), batch });
        const photos = days.get(r.date).photos;
        if (!photos.some((p) => p.id === r.photo.id)) photos.push(r.photo);
      }
      const entries = JSON.parse(JSON.stringify([...days.values()]));
      const ids = new Set(ready.value.map((r) => r.photo.id));
      const pending = files.filter((f) => ids.has(f.id));
      for (const [i, f] of pending.entries()) {
        progress.value = '复制原图 ' + (i + 1) + ' / ' + pending.length;
        const data = new Uint8Array(await f.source.arrayBuffer());
        await window.journal.invoke('stagePhoto', { id: f.id, data, thumb: f.thumb });
      }
      await window.journal.invoke('import', { entries });
      session.value = batch;
      const count = entries.reduce((s, e) => s + e.photos.length, 0);
      const skipped = list.value.length - count;
      cancel();
      await refresh();
      toast(
        '已放入 ' +
          count +
          ' 张照片，共 ' +
          days.size +
          ' 天。' +
          (skipped ? '跳过 ' + skipped + ' 项。' : ''),
        true,
      );
      return true;
    } catch (e) {
      toast(errorText(e));
    } finally {
      waiting.value = false;
      progress.value = '';
    }
  }
  return { list, progress, scan, apply, cancel, session, waiting };
}
