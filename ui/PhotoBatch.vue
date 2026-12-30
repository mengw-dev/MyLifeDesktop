<script setup>
import { CalendarPlus, CircleAlert, Undo2 } from 'lucide-vue-next';
import { computed, ref, nextTick } from 'vue';
defineProps({ busy: Boolean, progress: String });
defineEmits(['apply']);
const rows = defineModel({ required: true, type: Array });
const bulk = ref('');
const assigned = ref([]);
const undated = computed(() => rows.value.filter((r) => !r.error && !r.skip && !r.date));
const stats = computed(() => {
  const photos = new Set(),
    days = new Set();
  let failed = 0;
  for (const r of rows.value) {
    if (r.error) {
      failed++;
      continue;
    }
    if (!r.date || r.skip) continue;
    photos.add(r.date + '/' + r.photo.id);
    days.add(r.date);
  }
  return { photos: photos.size, days: days.size, failed, skipped: rows.value.length - photos.size };
});
function group(row) {
  return row.error ? '无法读取' : row.date || '日期待确认';
}
function rearrange() {
  rows.value.sort(
    (a, b) => Number(!!a.error) - Number(!!b.error) || (b.date || '').localeCompare(a.date || ''),
  );
}
const undo = ref();
const field = ref();
function fillMissing() {
  if (!bulk.value || !field.value.reportValidity() || !undated.value.length) return;
  assigned.value = undated.value.map((r) => r.key);
  for (const r of undated.value) r.date = bulk.value;
  rearrange();
  nextTick(() => undo.value?.focus({ preventScroll: true }));
}
function undoFill() {
  const keys = new Set(assigned.value);
  for (const r of rows.value) if (keys.has(r.key)) r.date = '';
  assigned.value = [];
  rearrange();
  nextTick(() => field.value?.focus({ preventScroll: true }));
}
function updateRow(r) {
  assigned.value = assigned.value.filter((k) => k !== r.key);
}
</script>
<template>
  <h2 id="dialog-title"><CalendarPlus aria-hidden="true" />把照片放回那一天</h2>
  <p class="batch-hint">同一天的照片会放进一篇新日记。日期留空的照片将跳过，原文件保留在原处。</p>
  <div v-if="!progress && (assigned.length || undated.length > 1)" class="fill-missing">
    <template v-if="assigned.length">
      <span>已为 {{ assigned.length }} 张补上 {{ bulk }}</span>
      <button ref="undo" class="outline" @click="undoFill"><Undo2 aria-hidden="true" />撤回补填</button>
    </template>
    <template v-else>
      <label for="batch-day">有 {{ undated.length }} 张照片缺少日期</label>
      <input
        type="date"
        v-model="bulk"
        id="batch-day"
        aria-label="缺少日期的照片统一填写"
        ref="field"
        min="0001-01-01"
        max="9999-12-31"
      />
      <button class="outline" @click="fillMissing" :disabled="!bulk">补齐空白日期</button>
    </template>
  </div>
  <div
    class="queue"
    role="region"
    aria-label="按日期分组的照片"
    tabindex="0"
    :inert="busy || !!progress"
  >
    <template v-for="(r, i) in rows" :key="r.key">
      <h3 v-if="!i || group(rows[i - 1]) !== group(r)">{{ group(r) }}</h3>
      <div class="rowitem" :class="{ skipped: r.skip, failed: r.error }">
        <template v-if="r.error"
          ><CircleAlert aria-hidden="true" /><span>{{ r.name }} · {{ r.error }}</span></template
        >
        <template v-else>
          <input
            type="checkbox"
            :aria-label="'导入 ' + r.photo.name"
            :checked="!r.skip"
            @change="r.skip = !r.skip"
          />
          <img :src="r.url" alt="" loading="lazy" />
          <span class="batch-file"
            ><span :title="r.photo.name">{{ r.photo.name }}</span
            ><small v-if="r.duplicate">重复</small></span
          >
          <input
            type="date"
            :aria-label="r.photo.name + ' 的拍摄日期'"
            v-model="r.date"
            @input="updateRow(r)"
            @blur="rearrange"
            min="0001-01-01"
            max="9999-12-31"
          />
        </template>
      </div>
    </template>
  </div>
  <div class="flex import-summary">
    <small role="status" aria-live="polite">
      <template v-if="progress">{{ progress }}</template>
      <template v-else
        ><strong>将导入 {{ stats.photos }} 张</strong> · {{ stats.days }} 天<span v-if="stats.skipped">
          · 跳过 {{ stats.skipped }} 项</span
        >
        <span v-if="stats.failed">（含 {{ stats.failed }} 项无法读取）</span></template
      >
    </small>
    <button
      class="primary push"
      @click="$emit('apply')"
      :disabled="!stats.photos || busy || !!progress"
    >
      {{ busy ? '正在导入…' : '确认导入' }}
    </button>
  </div>
</template>
<style scoped>
#app .panel.import h2 {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0;
  font-size: 22px;
}
#app .panel.import h2::after {
  display: none;
}
#app .panel.import h2 svg {
  color: var(--accent);
  width: 22px;
  height: 22px;
}
#app .panel.import .batch-hint {
  font-size: 13px;
  margin: 9px 0 16px;
}
#app .panel.import .queue {
  margin: 4px -6px 0;
  padding: 0 6px;
  scrollbar-gutter: auto;
}
#app .queue h3 {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--accent);
  font: 600 14px/1.7 var(--font-sans);
}
.queue h3::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}
#app .queue .rowitem {
  gap: 14px;
  padding: 8px 6px;
  border: 0;
  border-radius: 10px;
}
#app .queue .rowitem:hover {
  background: var(--wash);
}
#app .queue .rowitem.failed {
  color: var(--danger);
  font-size: 13px;
}
#app .batch-file {
  display: flex;
  align-items: center;
  gap: 8px;
}
#app .batch-file span {
  flex: 0 1 auto;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.batch-file small {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--wash);
  flex: none;
}
.skipped .batch-file {
  color: var(--dim);
}
#app .panel.import input[type='date'] {
  width: 158px;
  font-variant-numeric: tabular-nums;
  padding: 7px 10px;
  min-height: 38px;
  border-radius: 9px;
}
#app .panel.import .import-summary {
  margin-top: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.import-summary strong {
  color: var(--ink);
  font-weight: 600;
  font-size: 14px;
}
#app .import-summary .primary {
  min-width: 110px;
  min-height: 40px;
}
#app .panel.import .fill-missing label {
  margin: 0 auto 0 0;
}
#app .panel.import .fill-missing button {
  background: var(--paper);
  min-height: 38px;
}
#app .panel.import .fill-missing button:enabled:hover {
  border-color: var(--accent);
}
.fill-missing {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--wash);
  border-radius: 12px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.fill-missing label,
.fill-missing span {
  margin: 0 auto 0 0;
  font-size: 14px;
}
.queue {
  min-height: 60px;
  padding-inline-end: 5px;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}
.queue h3 {
  position: sticky;
  top: 0;
  background: var(--paper);
  padding-block: 6px;
  z-index: 1;
  margin-top: 6px;
}
.queue img {
  flex-shrink: 0;
}
.queue .skipped img {
  opacity: 0.5;
}
.queue small {
  color: var(--gold);
}
input[type='date'] {
  max-width: 155px;
  min-width: 128px;
}
.import-summary {
  gap: 10px;
}
.import-summary button {
  flex-shrink: 0;
}
</style>
