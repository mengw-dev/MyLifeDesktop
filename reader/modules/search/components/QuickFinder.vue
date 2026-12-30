<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useReadingMatch } from '../useReadingMatch';
import { ChevronLeft, ArrowRight } from 'lucide-vue-next';
import FinderPreview from './FinderPreview.vue';
import { useRouter } from 'vue-router';
import { photoCaption } from '@/modules/media/photoCaption';
import { Search, Calendar, ArrowDown } from '@element-plus/icons-vue';
import { catalog, filterRows, photoUrl, snippet } from '@/local/catalog';
import AppDialog from '@/shared/components/AppDialog.vue';
import DateField from '@/shared/components/DateField.vue';
import LifeStageSelect from '@/modules/life-stage/components/LifeStageSelect.vue';
import { finder, closeFinder } from '../finder';
import type { SearchItem } from '../api/search.api';

const router = useRouter();
const term = ref(finder.value?.term || '');
const limits = ref(false);
const scope = ref('');
const from = ref(''),
  to = ref(''),
  stageId = ref('');
const batch = 24;
const shown = ref(batch);
function loadMore() {
  const el = list.value;
  if (
    el &&
    el.scrollHeight - el.scrollTop - el.clientHeight < 160 &&
    shown.value < matches.value.length
  )
    shown.value += batch;
}
const list = ref<HTMLElement>();
const selected = ref<SearchItem>();
const preview = ref<HTMLElement>();
useReadingMatch(
  preview,
  () => selected.value,
  () => term.value,
  () => false,
);
const filters = computed(() => ({
  q: term.value.trim(),
  types: scope.value || undefined,
  from: from.value,
  to: to.value,
  stageId: stageId.value,
}));
const reversed = computed(() => !!to.value && from.value > to.value);
const matches = computed<SearchItem[]>(() => {
  if (reversed.value) return [];
  const data = catalog();
  const hits: SearchItem[] = filterRows(data.all, filters.value);
  if (scope.value) return hits;
  // In All, show a matching entry with its cover once. Other photos remain individually reachable.
  const covers = new Set(hits.filter((hit) => hit.type !== 'media').map((hit) => hit.coverMediaId));
  return hits.filter(
    (hit) => hit.type !== 'media' || !covers.has(hit.id) || data.media.get(hit.id)?.description,
  );
});
const results = computed<SearchItem[]>(() =>
  matches.value.slice(0, shown.value).map((item) => {
    const row = snippet(item, filters.value);
    if (item.type !== 'media') return row;
    const media = catalog().media.get(item.id);
    if (!media) return row;
    const title = photoCaption(media);
    const owner = media.owners?.find((e: { title?: string }) => e.title && e.title !== title);
    const q = filters.value.q.toLowerCase();
    const byFile =
      q && !title.toLowerCase().includes(q) && media.originalName.toLowerCase().includes(q);
    return { ...row, title, snippet: byFile ? media.originalName : owner?.title || '' };
  }),
);
const labels = { diary: '日记', event: '事件', media: '照片' };
watch(filters, () => {
  shown.value = batch;
  selected.value = undefined;
  if (list.value) list.value.scrollTop = 0;
});
function swapDates() {
  [from.value, to.value] = [to.value, from.value];
}
function reset() {
  stageId.value = from.value = to.value = '';
}
const input = ref<HTMLInputElement>();
const noRecords = computed(() => !catalog().all.length);
function clearSearch() {
  reset();
  scope.value = term.value = '';
  limits.value = false;
  input.value?.focus();
}
function focusResults(e: KeyboardEvent) {
  if (e.isComposing || selected.value) return;
  e.preventDefault();
  list.value?.querySelector('button')?.focus();
}
function focusField() {
  nextTick(() => {
    if (
      !input.value ||
      input.value === document.activeElement ||
      document.activeElement?.closest('.finder')
    )
      return;
    input.value.focus({ preventScroll: true });
    input.value.select();
  });
}
function highlight(text = '') {
  const start = text.toLowerCase().indexOf(filters.value.q.toLowerCase());
  if (start < 0 || !filters.value.q) return [text, '', ''];
  const end = start + filters.value.q.length;
  return [text.slice(0, start), text.slice(start, end), text.slice(end)];
}
let previousHit: HTMLButtonElement | undefined;
function moveResult(e: KeyboardEvent) {
  if (e.isComposing || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const hit = (e.target as HTMLElement).closest('.result-row');
  if (!hit) return;
  e.preventDefault();
  if (e.key === 'ArrowDown' && !hit.nextElementSibling && shown.value < matches.value.length) {
    shown.value += batch;
    nextTick(() => hit.nextElementSibling?.querySelector<HTMLButtonElement>('.hit')?.focus());
    return;
  }
  const next = e.key === 'ArrowDown' ? hit.nextElementSibling : hit.previousElementSibling;
  if (next) next.querySelector<HTMLButtonElement>('.hit')?.focus();
  else if (e.key === 'ArrowUp') input.value?.focus();
}
function showPhoto(item: SearchItem, event: MouseEvent) {
  const id = item.coverMediaId;
  const media = id && catalog().media.get(id);
  if (!id || !media) return;
  return show(
    {
      id,
      type: 'media',
      title: photoCaption(media),
      coverMediaId: id,
      date: media.takenDate || item.date,
      snippet: '',
    },
    event.currentTarget as HTMLButtonElement,
  );
}
async function show(item: SearchItem, origin?: HTMLButtonElement) {
  previousHit =
    origin ?? list.value?.querySelectorAll<HTMLButtonElement>('.hit')[results.value.indexOf(item)];
  selected.value = item;
  await nextTick();
  preview.value?.focus({ preventScroll: true });
}
async function backToResults() {
  selected.value = undefined;
  await nextTick();
  if (previousHit?.isConnected) previousHit.focus({ preventScroll: true });
  else input.value?.focus();
}
async function visit(item: SearchItem) {
  const result = await router.push(
    item.type === 'media'
      ? { name: 'manage-albums', query: { photo: item.id } }
      : {
          name: 'timeline-day',
          params: { date: item.date },
          query: { focusType: item.type, focusId: item.id },
        },
  );
  if (!result) closeFinder();
}
</script>
<template>
  <AppDialog
    visible
    @open-auto-focus="focusField"
    @opened="focusField"
    title="搜索年鉴"
    width="800px"
    @close="closeFinder"
  >
    <section class="finder">
      <div class="finder-line">
        <Search aria-hidden="true" />
        <input
          ref="input"
          type="search"
          v-model="term"
          maxlength="200"
          aria-label="搜索全部"
          placeholder="搜索整本年鉴里的文字、标签、日期或照片"
          @keydown.down="focusResults"
          @keydown.enter="!$event.isComposing && results.length && show(results[0])"
        />
        <button
          v-if="term"
          class="clear"
          aria-label="清空搜索"
          @click="
            term = '';
            input?.focus();
          "
        >
          清空
        </button>
      </div>
      <div class="kinds">
        <button
          v-for="(label, key) in { '': '全部', ...labels }"
          :key="key"
          :aria-pressed="scope === key"
          @click="scope = key"
        >
          {{ label }}
        </button>
        <button
          :aria-expanded="limits"
          :class="{ filtered: from || to || stageId }"
          @click="limits = !limits"
        >
          <Calendar />日期与阶段{{ from || to || stageId ? ' · 已筛选' : '' }}<ArrowDown />
        </button>
      </div>
      <div v-if="limits" class="range">
        <DateField v-model="from" label="开始日期" placeholder="开始日期" />
        <span>至</span>
        <DateField v-model="to" label="结束日期" placeholder="结束日期" />
        <LifeStageSelect v-model="stageId" empty-label="全部阶段" />
        <button class="quiet-button" :disabled="!from && !to && !stageId" @click="reset">清除</button>
      </div>
      <div ref="list" class="hits" @scroll.passive="loadMore" @keydown="moveResult" v-show="!selected">
        <p v-if="reversed" role="alert">结束日期不能早于开始日期。<button @click="swapDates">交换日期</button></p>
        <div v-else-if="!results.length" class="still-lake">
          <svg aria-hidden="true" viewBox="0 0 300 106" fill="none" stroke="currentColor" stroke-linecap="round">
            <circle cx="176" cy="36" r="19" fill="var(--warm)" stroke="none" opacity=".75"/>
            <path d="M8 75Q41 66 68 43T119 47Q150 63 176 54T226 43L290 75" fill="currentColor" fill-opacity=".08" stroke-opacity=".35"/>
            <path d="M6 75Q38 73 64 60T126 64Q158 76 192 55T245 59Q264 71 294 75" fill="currentColor" fill-opacity=".13" stroke-width="1.4"/>
            <path d="M27 76h246M63 84h50m13 10h23m9-11h32m-22 7h18m-13 8h6m27-12h19" opacity=".65"/>
            <path d="M110 22q8 1 11 6 3-7 12-9M90 13q5 0 8 4 2-4 7-6" stroke-width="2"/>
          </svg>
          <div role="status">
            <h3>{{ noRecords ? '年鉴里还没有记录' : '没有找到匹配的内容' }}</h3>
            <p>{{ noRecords ? '等你写下日记、记下事件或放入照片，就能在这里找到它们。' : '换个关键词，或试试其他日期。' }}</p>
          </div>
          <button v-if="!noRecords" type="button" class="quiet-button" @click="clearSearch">清除搜索条件</button>
        </div>
        <div v-for="hit in results" :key="hit.type + hit.id" class="result-row">
          <button class="hit" @click="show(hit)">
            <time :datetime="hit.date">
              <b>{{ hit.date.slice(5).replace('-', ' / ') }}</b
              >{{ hit.date.slice(0, 4) }} 年
            </time>
            <span class="kind">{{ labels[hit.type] }}</span>
            <strong
              ><template v-for="(piece, i) in highlight(hit.title || '无标题')" :key="i"
                ><mark v-if="i === 1">{{ piece }}</mark
                ><template v-else>{{ piece }}</template></template
              ></strong
            >
            <img
              loading="lazy"
              v-if="hit.coverMediaId && hit.type === 'media'"
              :src="photoUrl(hit.coverMediaId, true)"
              alt=""
            />
            <small v-if="hit.snippet && hit.snippet !== hit.title"
              ><template v-for="(piece, i) in highlight(hit.snippet)" :key="i"
                ><mark v-if="i === 1">{{ piece }}</mark
                ><template v-else>{{ piece }}</template></template
              ></small
            >
          </button>
          <button
            v-if="hit.coverMediaId && hit.type !== 'media'"
            class="result-photo"
            :aria-label="'预览照片 · ' + hit.title"
            @click="showPhoto(hit, $event)"
          >
            <img loading="lazy" :src="photoUrl(hit.coverMediaId, true)" alt="" />
          </button>
        </div>
      </div>
      <article
        ref="preview"
        tabindex="0"
        aria-label="搜索结果预览"
        v-if="selected"
        :key="selected.type + selected.id"
        class="hits"
      >
        <FinderPreview :query="term" :item="selected" :label="labels[selected.type]" />
      </article>
      <footer v-if="selected">
        <button class="quiet-button" @click="backToResults"><ChevronLeft :size="16" aria-hidden="true" />返回结果</button>
        <button class="primary-link" @click="visit(selected)">
          {{ selected.type === 'media' ? '在相册中打开' : '打开当天' }}<ArrowRight :size="16" aria-hidden="true" />
        </button>
      </footer>
      <footer v-else-if="results.length">
        <span role="status">{{ term.trim() ? matches.length+' 条结果' : scope || from || to || stageId ? '筛选后共 '+matches.length+' 项' : '全书共 '+matches.length+' 项' }}</span>
        <span class="key-hints"><kbd>↑</kbd> <kbd>↓</kbd> 选择　<kbd>Enter</kbd> 预览　<kbd>Esc</kbd> 关闭</span>
      </footer>
    </section>
  </AppDialog>
</template>
<style>
.el-dialog.app-scroll-dialog:has(.finder) > .el-dialog__header {
  height: 0;
  margin: 0;
  z-index: 1;
}
.app-scroll-dialog:has(.finder) .el-dialog__title {
  position: absolute;
  clip-path: inset(100%);
  width: 1px;
  height: 1px;
  min-height: 0;
  overflow: hidden;
}
.app-scroll-dialog:has(.finder) .el-dialog__headerbtn {
  border: 0;
  color: var(--ink);
}
.el-dialog.app-scroll-dialog:has(.finder) > .el-dialog__body {
  overflow: visible;
  padding: 0;
}
</style>
<style scoped>
.finder {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: min(70vh, 610px);
  min-height: 300px;
  color: var(--ink);
}
.finder-line {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 46px;
  padding: 0 50px 6px 5px;
  border-bottom: 1px solid var(--line-strong);
}
.finder-line:focus-within {
  border-color: var(--accent);
}
.finder-line svg {
  width: 22px;
  flex: none;
  color: var(--accent-deep);
}
.finder-line input {
  flex: 1;
  min-width: 0;
  outline: none;
  background: none;
  border: 0;
  font: 500 clamp(16px, 1.55vw, 19px) / 1.6 var(--font-sans);
  color: var(--ink);
}
.finder-line input::placeholder {
  color: var(--muted);
}
.finder-line input::-webkit-search-cancel-button {
  display: none;
}
.finder-line button.clear {
  border-right: 1px solid var(--line);
  border-radius: 0;
  padding-block: 2px;
}
.kinds,
footer,
.range {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.range {
  display: grid;
  grid-template-columns: minmax(130px,1fr) auto minmax(130px,1fr) minmax(142px,1.3fr) auto;
  gap: 10px;
  padding: 2px 0 5px;
  color:var(--muted);
  font-size:13px;
}
.range :deep(.date-trigger), .range :deep(.stage-select .el-select__wrapper) {
  min-height: 40px;
  font-size: 14px;
  border-radius: 10px;
  background: var(--bg);
}
.range :deep(.date-trigger.empty) { color:var(--ink-2); }
.range .quiet-button { min-height:40px; border-radius:10px; }
.finder .hits p[role=alert] { font:var(--type-meta); color:var(--danger); }
.finder .hits p[role=alert] button { background:var(--accent-soft); color:var(--accent-deep); margin-left:8px; }
@media(max-width: 675px) {
  .range { grid-template-columns:minmax(0, 1fr) auto minmax(0, 1fr); gap:6px; }
  .range :deep(.stage-select) { grid-column: 1 / 3; }
  .range .quiet-button { justify-self:end; }
}
.range :deep(.stage-select > label) {
  position: absolute;
  clip-path: inset(100%);
}
.range :deep(.stage-select .el-select) {
  margin-top: 0;
}
button:not(.quiet-button, .primary-link) {
  color: var(--ink-2);
  background: none;
  border: 0;
  padding: 7px 12px;
  border-radius: 10px;
  font: var(--type-meta);
}
button:not(.primary-link):enabled:hover,
button[aria-pressed='true']:not(.primary-link) {
  color: var(--accent-deep);
  background: var(--accent-soft);
}
.finder .kinds button[aria-pressed='true'] {
  background:var(--accent);
  color:var(--on-accent);
  font-weight:600;
}
.kinds button:last-child {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 7px;
}
.kinds svg {
  width: 15px;
}
.kinds [aria-expanded='true'] svg:last-child {
  transform: rotate(180deg);
}
.kinds button.filtered {
  color: var(--warm);
}
.hits {
  overflow: auto;
  overscroll-behavior: contain;
  flex: 1;
  min-height: 0;
  padding: 3px 9px 3px 3px;
}
/* Fit complete rows in the opening viewport, including when date filters are expanded. */
div.hits {
  container: results / size;
}
.still-lake {
  display:flex;
  align-items:center;
  justify-content:center;
  flex-direction:column;
  min-height:100%;
  gap:14px;
  text-align:center;
}
.still-lake svg { width:min(58%,32cqh * 2.8,300px); color:var(--accent); }
.still-lake h3 { margin:0; font:600 clamp(20px,2vw,27px)/1.5 var(--font-serif); }
.hits .still-lake p { margin:8px 0 0; color:var(--muted); font-size:14px; text-wrap:balance; }
@container results (max-height: 185px) {
  .still-lake svg { display:none; }
  .still-lake { gap:5px; }
}
.hits::-webkit-scrollbar {
  width: 5px;
}
@container results (min-height: 210px) {
  .result-row { --rows: 3; }
}
@container results (min-height: 280px) {
  .result-row { --rows: 4; }
}
@container results (min-height: 350px) {
  .result-row { --rows: 5; }
}
@container results (min-height: 420px) {
  .result-row { --rows: 6; }
}
.result-row {
  position: relative;
  height: calc(100cqh / var(--rows, 3));
  min-height: 69px;
  border-bottom: 1px solid var(--line);
}
.finder .hits .result-photo {
  display: block;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  right: 10px;
  background: none;
  padding: 0;
  border-radius: 6px;
}
.result-photo img {
  display: block;
  width: 78px;
  height: 52px;
  border-radius: 6px;
  object-fit: cover;
}
.result-photo:hover {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.finder .hits .result-row:has(.result-photo) .hit {
  padding-right: 88px;
}
.finder .hits .hit {
  display: grid;
  width: 100%;
  align-items: center;
  text-align: left;
  grid-template-columns: 74px auto minmax(0, 1fr) auto;
  column-gap: 12px;
  row-gap: 3px;
  height: 100%;
  padding: 6px 10px;
  border-radius: 0;
}
.finder .hits .hit:is(:hover, :focus-visible) {
  background: var(--accent-soft);
  border-radius: 10px;
}
.hit time {
  display: grid;
  grid-area: 1 / 1 / 3 / 2;
  gap: 3px;
  color: var(--muted);
  border-right: 1px solid var(--line);
  font: 500 12px/1.4 var(--font-serif);
  font-variant-numeric: tabular-nums;
}
.hit time b {
  color: var(--warm);
  font-size: 15px;
}
.hit img {
  width: 78px;
  height: 52px;
  object-fit: cover;
  grid-area: 1 / 4 / 3 / 5;
  border-radius: 6px;
}
.kind {
  color: var(--accent-deep);
  font: var(--type-meta);
}
.hit strong,
.hit small {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hit strong {
  font: 600 17px/1.5 var(--font-serif);
  color: var(--ink);
}
.hit small {
  font: 400 14px/1.6 var(--font-sans);
  color: var(--muted);
  grid-column: 2 / 4;
}
.hit:not(:has(small)) :is(.kind, strong) {
  grid-row: 1 / 3;
}
.key-hints {
  font: var(--type-meta);
}
@media (max-height: 620px) {
  .finder {
    height: calc(100vh - 105px);
  }
  .finder .hits .hit {
    padding-block: 6px;
  }
}
mark {
  color: var(--warm);
  background: var(--accent-soft);
}
.hits p {
  margin: 14px 0;
  font: var(--type-reading);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
h3 {
  font: var(--type-subtitle);
  overflow-wrap: anywhere;
}
article.hits {
  container-type: size;
  padding: 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  scroll-padding: 12px;
}
footer button { display:inline-flex; align-items:center; gap:6px; }
footer {
  font: var(--type-meta);
  justify-content: space-between;
  color: var(--muted);
  border-top: 1px solid var(--line);
  padding-top: 8px;
}
</style>
