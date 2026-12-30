<script setup lang="ts">
import { vaultStatus } from '@/local/session'
import { computed, defineAsyncComponent, nextTick, onScopeDispose, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, BookOpen } from 'lucide-vue-next'
import { Filter, Reading } from '@element-plus/icons-vue'
import { bookInMotion } from '@/modules/yearbook/turnState'
import { useDayPagination } from '../composables/useDayPagination'
import { ElMessage } from 'element-plus'
import { parseDateKey, todayKey } from '@/shared/utils/date'
import { hasUnsavedChanges } from '@/shared/composables/useUnsavedGuard'
import AppPopover from '@/shared/components/AppPopover.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import {useSeasonPicture} from '@/shared/components/useSeasonPicture'
import BlankPage from '@/shared/components/BlankPage.vue'
import RecordKind from '@/shared/components/RecordKind.vue'
import DateField from '@/shared/components/DateField.vue'
import AppDialog from '@/shared/components/AppDialog.vue'
import { useBookmarks } from '@/modules/yearbook/reading'
import { useJourneyMotion } from '../composables/useJourneyPreferences'
import { useReadingModes } from '@/modules/yearbook/readingModes'
import { useDayTurns } from '@/modules/yearbook/useDayTurns'
import { paperDepth } from '@/modules/yearbook/turnGeometry'
import { useDayBook } from '../composables/useDayBook'
import { focusKey, type DayFocus } from '../utils/dayBook'
import { useTimelineStore } from '../stores/timeline'
import { ENTRY_TYPES, type EntryType } from '../types/timeline'
import TimelineFilter from '../components/TimelineFilter.vue'
import DayLeaf from '../components/DayLeaf.vue'

const route = useRoute()
const router = useRouter()
const store = useTimelineStore()
const reading = useReadingModes()
const animateJourney = useJourneyMotion(reading)
const book = computed(() => reading.bookFor(route.query.source))
const desktop = typeof window !== 'undefined' && window.matchMedia?.('(min-width:900px)')
const wide = ref(!!desktop && desktop.matches)
if (desktop) {
  const resize = () => { wide.value = desktop.matches }
  desktop.addEventListener('change', resize)
  onScopeDispose(() => desktop.removeEventListener('change', resize))
}
const spread = computed(() => book.value && wide.value)
const DiaryEditor = defineAsyncComponent(() => import('@/modules/diary/views/DiaryEditorView.vue'))
const DayRecordDialog = defineAsyncComponent(() => import('../components/DayRecordDialog.vue'))
const composing = ref<EntryType>()
const editingId = ref<string>()
const editorReady = ref(false)
const inlineId = computed(() => composing.value === 'diary' || composing.value === 'event' ? editingId.value : undefined)
const isEditing = (entry: DayFocus) => composing.value === entry.type && inlineId.value === entry.id
const {
  date, timeline, origin, index, page, temporary, resume, adjacent, jump, requested, outside, surface,
  data, loading, previewing, error, retry, focused, visit, select, goBack, singleLink, filter, swipeStart, swipeEnd,
} = useDayBook()
const { reader, paper, part, parts, writing, turnPart, onFocus, resetPosition } = useDayPagination(book, focused, inlineId)
const hasPreviousPart = computed(() => part.value > 0)
const hasNextPart = computed(() => part.value + 1 < parts.value)

function turn(delta: number) {
  if (!delta || bookInMotion.value || composing.value || writing.value) return
  if (turnPart(delta)) return
  const target = delta < 0 ? adjacent.value.prev : adjacent.value.next
  if (target) void select(target, false, undefined, book.value && delta < 0)
}

async function filterBook(types?: string, clearStage = false) {
  if (!await filter(types, clearStage)) resetPosition()
}

const day = parseDateKey(date)
const weekday = day.toLocaleDateString('zh-CN', { weekday: 'long' })
const picture = useSeasonPicture(()=>day.getMonth()+1)
const recorded=computed(()=>new Set(index.dates.value))
const matching=computed(()=>new Set(index.matchingDates.value))
const monthDay = (day.getMonth() + 1) + '月' + day.getDate() + '日'
const bookmarks = useBookmarks()
const { closeBook } = useDayTurns(surface, () => page.value, () => index.dates.value)
const total = computed(() => index.dates.value.length)
const filtered = computed(() => !!(timeline.types.value || timeline.stageId.value))
const showFilter = computed(() => !temporary.value && (filtered.value ||
  new Set(data.value?.entries.map(row => row.type)).size > 1))
const pageNumberOpen = ref(false)
const pageInput = ref<HTMLInputElement>()
const targetDay = computed(() => requested.value ? parseDateKey(requested.value).toLocaleDateString('zh-CN', {weekday:'long'}) : '')
const previewDate = (value?: string) => value ? value.slice(5).replace('-', '/') : ''
const thickness = computed(() => ({
  '--stack-left': paperDepth(page.value ? page.value - 1 : 0) + 'px',
  '--stack-right': paperDepth(page.value ? total.value - page.value : 0) + 'px',
}))

// 对页切换也必须走当前表单的校验、上传保护和实际保存结果。
const switchTarget = ref<DayFocus>()
let requestedSwitch = false
function stayHere() {
  requestedSwitch = false
  switchTarget.value = undefined
}
function saveAndSwitch() {
  const button = paper.value?.querySelector<HTMLButtonElement>('.inline-editor button[type=submit]')
  if (!button || button.disabled) {
    ElMessage.info('请先完成当前操作，确认可以保存后再切换。')
    return
  }
  if (!button.form?.reportValidity()) return
  requestedSwitch = true
  button.click()
}
async function onSaved(entry: DayFocus & { date: string }) {
  const next = requestedSwitch && entry.date === date ? switchTarget.value : undefined
  closeEditor()
  await nextTick()
  const outside = !!timeline.stageId.value || (!!timeline.types.value && !timeline.types.value.split(',').includes(entry.type))
  if (next) {
    openEditor(next.type, next.id)
  } else {
    await select(entry.date, temporary.value || outside, entry)
  }
  store.invalidateTimelineData()
}

function openEditor(type: EntryType, id?: string) {
  if (inlineId.value && !editorReady.value) return
  if (hasUnsavedChanges()) {
    if (inlineId.value && id) {
      requestedSwitch = false
      switchTarget.value = { type, id }
    } else ElMessage.info('请先保存或取消正在写的「后来」。')
    return
  }
  if (type === 'diary' && !id) {
    void router.push({ name: book.value ? 'timeline-write' : 'library-new', query: {
      back: route.fullPath, recordDate: date, stageId: timeline.stageId.value,
    } })
    return
  }
  stayHere()
  editorReady.value = false
  editingId.value = id
  composing.value = type
}

function closeEditor() {
  stayHere()
  editorReady.value = false
  composing.value = undefined
  editingId.value = undefined
}

function showPageNumber() {
  jump.value = page.value ? String(page.value) : ''
  pageNumberOpen.value = true
}

function jumpToPage() {
  if (!requested.value) return
  pageNumberOpen.value = false
  void select(requested.value, outside.value)
}
</script>

<template>
  <div class="day-page" :class="book ? 'yearbook-frame' : 'app-page simple'">
    <nav :inert="!!inlineId" class="book-nav" aria-label="阅读导航">
      <button type="button" @click="goBack">← {{ origin?.label || '返回长卷' }}</button>
      <div class="calendar-nav">
        <DateField :recorded="recorded" :matching="filtered ? matching : undefined" label="选择日期" required inline :model-value="date" @update:model-value="select($event, filtered && recorded.has($event) && !matching.has($event))" />
      </div>
      <div class="book-actions">
        <AppPopover v-if="!vaultStatus().guest" title="添加记录" :width="238">
            <template #trigger>＋ 添一笔</template>
            <template #default="{ close }">
              <div class="create-kinds">
                <button v-for="type in ENTRY_TYPES" :key="type" type="button" :disabled="hasUnsavedChanges()"
                  @click="close(); openEditor(type)"><RecordKind :type="type" /><ChevronRight :size="16" aria-hidden="true" /></button>
              </div>
            </template>
          </AppPopover>
        <template v-if="book">
        <AppPopover v-if="!temporary" title="按记录类型筛选" :width="238" :class="{ filtered }">
          <template #trigger><Filter width="16" height="16" aria-hidden="true" /><span>{{ filtered ? '已筛选' : '筛选' }}</span></template>
          <template #default="{ close }">
            <TimelineFilter menu :types="timeline.types.value" @change="close(); filterBook($event)" />
            <button v-if="timeline.stageId.value" class="all-stages" type="button" @click="close(); filterBook(timeline.types.value, true)">查看全部阶段</button>
          </template>
        </AppPopover>
        <button type="button" class="close-yearbook" :aria-label="animateJourney ? '合上年鉴' : '查看封面'" @click="closeBook">
          <Reading width="18" height="18" aria-hidden="true" /><span>{{ animateJourney ? '合上年鉴' : '查看封面' }}</span>
        </button>
        </template>
      </div>
    </nav>
    <section ref="surface" class="day-spread" :class="{ 'yearbook-spread': book }" :style="thickness" :data-page="page" :data-total="total"
      aria-label="正文书页" data-yearbook-page :data-printing="loading || undefined" @touchstart.passive="!composing && swipeStart($event)" @touchend.passive="!composing && turn(swipeEnd($event) ?? 0)"
      @touchcancel.passive="swipeEnd">
      <div ref="reader" :style="spread ? {'--season':'url('+picture+')'} : {}" data-reading-list class="day-scroll" role="region" aria-label="当日记录" tabindex="0">
        <header class="day-heading" :inert="!!inlineId">
          <h1>
            <time :datetime="date" :aria-label="monthDay">{{ date.slice(-2) }}</time>
            <span>{{ day.getFullYear() }} 年 {{ day.getMonth() + 1 }} 月<small>{{ weekday }}{{ date > todayKey() ? ' · 未来日期' : '' }}</small></span>
          </h1>
          <TimelineFilter v-if="!book && showFilter && !timeline.stageId.value" :types="timeline.types.value" @change="filter($event)" />

        </header>
        <div v-if="temporary && filtered" class="scope" :inert="!!inlineId" role="status">
          正在临时查看全书
          <button type="button" class="quiet-button" @click="select(resume)">返回原筛选</button>
        </div>
        <div v-else-if="!book && showFilter && timeline.stageId.value" class="scope" :inert="!!inlineId">
          <TimelineFilter :types="timeline.types.value" @change="filter($event)" />
          <button v-if="timeline.stageId.value" type="button" class="quiet-button" @click="filter(timeline.types.value, true)">查看全部阶段</button>
        </div>
        <ResourceState :loading="loading" :error="error" :label="'正在打开 ' + date + '…'" @retry="retry">
          <template v-if="data">
            <p v-if="data.note" role="status">{{ data.note }}</p>
            <BlankPage v-if="!data.entries.length && filtered && !temporary" :spread="spread" :month="day.getMonth()+1"
              title="当前筛选下没有记录" hint="清除筛选，看看这一天的全部记录。">
              <button class="quiet-button" @click="filterBook(undefined, true)">清除筛选</button>
            </BlankPage>
            <BlankPage v-else-if="!data.entries.length" :spread="spread" :month="day.getMonth()+1"
              :title="date > todayKey() ? '留给未来的一页' : '这一天还没有记录'"
              :hint="date > todayKey() ? '等这一天到来，再把故事写在这里。' : '有些小事，过了很久还会想起。'">
              <button v-if="date > todayKey()" class="quiet-button" @click="select(todayKey())">回到今天</button>
              <button v-else-if="!vaultStatus().guest" class="primary-link" @click="openEditor('diary')">写下这一天</button>
            </BlankPage>
            <div v-if="data.entries.length" ref="paper" class="day-window" @focusin="onFocus">
              <div class="day-content" @input.capture="stayHere" :inert="previewing" :class="{ single: data.entries.length === 1, paired: spread && data.entries.length === 2 }">
                <template v-for="(entry, position) in data.entries" :key="focusKey(entry)">
                  <DiaryEditor v-if="entry.type === 'diary' && isEditing(entry)"
                    :class="{ 'right-leaf': position === 1 }" :inline-id="inlineId" :spread="spread && data.entries.length !== 2"
                    @ready="editorReady = true" @close="closeEditor" @saved="onSaved" />
                  <DayRecordDialog v-else-if="entry.type === 'event' && isEditing(entry)" inline type="event"
                    :class="{ 'right-leaf': position === 1 }" :date="date" :day-label="monthDay" :record-id="entry.id"
                    @ready="editorReady = true" @close="closeEditor" @saved="onSaved" @recheck="store.invalidateTimelineData()" />
                  <DayLeaf v-show="!editorReady || !isEditing(entry)" :class="{ 'right-leaf': position === 1 }"
                    :other-editing="!!inlineId" :inert="!!inlineId && !editorReady" :row="entry" :preload="position < 2" :book="book" :simple="!spread" :focused="focused === focusKey(entry)"
                    :bookmarks="bookmarks" :single-link="singleLink(entry)" @remember="visit.remember(focusKey(entry))"
                    @edit="openEditor(entry.type, entry.id)" @reload="retry" />
                </template>
              </div>
            </div>
            <p v-if="previewing" role="status">正在展开当天其余记录…</p>
          </template>
        </ResourceState>
      </div>
    </section>
    <footer v-if="switchTarget" class="page-nav switch-edit" aria-label="切换编辑">
      <span role="status">当前修改还没保存</span>
      <button type="button" class="quiet-button" @click="stayHere">继续编辑</button>
      <button type="button" class="primary-link" @click="saveAndSwitch">保存并切换</button>
    </footer>
    <footer v-else-if="total || index.error.value || index.loading.value || adjacent.prev || adjacent.next" :inert="!!inlineId || writing" class="page-nav" aria-label="翻阅有记录的日期">
      <button class="page-turn previous" type="button" :disabled="!hasPreviousPart && !adjacent.prev"
        :title="hasPreviousPart ? '翻阅当天记录' : '翻到前一个有记录的日期'" @click="turn(-1)">
        <span class="page-chevron" aria-hidden="true">‹</span>
        <span>{{ book ? '上一页' : '上个记录日' }}<small v-if="hasPreviousPart">当天</small><time v-else-if="adjacent.prev" :datetime="adjacent.prev" :title="adjacent.prev">{{ previewDate(adjacent.prev) }}</time></span>
      </button>
      <div class="folio-number">
        <span v-if="!book && !index.error.value">{{ monthDay }}</span>
        <template v-else-if="index.error.value">
          <span role="status">页码暂不可用</span>
          <button class="folio-action" type="button" @click="index.retry">重试</button>
        </template>
        <span v-else-if="index.loading.value" role="status">正在读取页码</span>
        <template v-else-if="total">
          <div class="folio-label">
            <span v-if="page">第 <strong>{{ page }}</strong> 页</span>
            <span v-else>空白日</span>
          </div>
          <div class="folio-tools">
            <small v-if="parts > 1" class="part" aria-live="polite">当日 {{ part + 1 }}/{{ parts }}</small>
            <small v-else-if="page === total">末页</small>
            <small v-else>共 {{ total }} 页</small>
            <button v-if="total > 1 || !page" class="folio-action folio-entry" type="button" aria-haspopup="dialog"
              aria-label="跳至年鉴页码" :aria-expanded="pageNumberOpen" @click="showPageNumber">跳页</button>
          </div>
        </template>
        <span v-else>年鉴还没有正文</span>
      </div>
      <button class="page-turn next" type="button" :disabled="!hasNextPart && !adjacent.next"
        :title="hasNextPart ? '翻阅当天记录' : '翻到下一个有记录的日期'" @click="turn(1)">
        <span>{{ book ? '下一页' : '下个记录日' }}<small v-if="hasNextPart">当天</small><time v-else-if="adjacent.next" :datetime="adjacent.next" :title="adjacent.next">{{ previewDate(adjacent.next) }}</time></span>
        <span class="page-chevron" aria-hidden="true">›</span>
      </button>
    </footer>
    <AppDialog :visible="pageNumberOpen" title="跳至年鉴页码" :icon="BookOpen" width="394px" @opened="pageInput?.focus()" @close="pageNumberOpen = false">
      <form class="jump-form" @submit.prevent="jumpToPage">
        <label>页码 <input ref="pageInput" v-model="jump" placeholder="输入页码" inputmode="numeric"
          :aria-invalid="!!jump && !requested" aria-describedby="jump-feedback"
          @focus="($event.target as HTMLInputElement).select()" autocomplete="off" maxlength="8">
          <small>共 {{ total }} 页</small></label>
        <progress :max="total" :value="requested ? Number(jump) : 0" aria-hidden="true"></progress>
        <p id="jump-feedback" role="status" :class="{ invalid: jump && !requested }">
          <template v-if="requested">
            <time :datetime="requested">{{ requested }}</time>
            <span>{{ targetDay }}</span>
            <small v-if="outside">不在当前筛选范围内</small>
            <small v-else-if="requested === date">当前页</small>
          </template>
          <template v-else>请输入 1 至 {{ total }} 的整数。</template>
        </p>
        <button type="submit" class="primary-link" :disabled="!requested">{{ outside ? '临时查看' : '翻到这一页' }}</button>
      </form>
    </AppDialog>
    <DayRecordDialog v-if="composing && composing !== 'diary' && !inlineId" :type="composing" :date="date" :day-label="monthDay"
      :record-id="editingId" :stage-id="timeline.stageId.value" @close="closeEditor" @saved="onSaved" @recheck="store.invalidateTimelineData()" />
  </div>
</template>

<style scoped>
@media(min-width:900px){
 .yearbook-spread .day-scroll{position:relative}
 .yearbook-spread .day-scroll:has(.day-window:not([data-paginated]) .single .day-leaf.book .spread-content:not(.illustrated,.long-prose)):not(:has(.inline-editor,.afterthoughts form,.afterthoughts article))::before{
   content:'';position:absolute;right:1.5%;bottom:1%;width:47%;height:66%;pointer-events:none;
   background:var(--season) center 62%/cover;opacity:.26;filter:saturate(.72);
   mask-image:radial-gradient(ellipse 64% 63% at 57% 57%,black 12%,transparent 86%);
 }
 .yearbook-spread .day-window:not([data-paginated]) .single :deep(.day-leaf.book:not(.with-album):not(:has(.long-prose)) .afterthoughts:has(article):not(:has(form))){
   margin-left:auto;margin-right:0
 }
}
.day-page.simple { width:100%; min-width:0; max-width:940px; padding-block:10px 24px; }
.yearbook-frame .book-nav { margin-bottom:var(--book-gap); }
.yearbook-frame .page-nav { border:0; background:none; padding-inline:2px; }
.day-page .folio-tools { margin:0; }
.book-nav,.calendar-nav,.day-heading,.scope { display:flex; align-items:center; flex-wrap:wrap; gap:6px; justify-content:space-between; }
.book-nav { margin-bottom:6px; }
.day-page.yearbook-frame{--book-heading:46px;--book-gap:6px;padding-top:8px}
.book-actions :deep(.popover-trigger[title="添加记录"]){color:var(--accent-deep)}
@media(min-width:900px){
  .yearbook-spread .day-scroll:not(:has(.scope,.afterthoughts form)) .day-window:not([data-paginated]) .paired :deep(.right-leaf:not([data-opening])){
    margin-top:calc(-1.05 * clamp(54px,6vw,86px));
  }
  @container(height < 490px){
    .yearbook-spread .day-scroll:not(:has(.scope,.afterthoughts form)) .day-window:not([data-paginated]) .paired :deep(.right-leaf:not([data-opening])){margin-top:-56px}
  }
}
.book-nav button,.calendar-nav button,.create-kinds button {
  min-height:42px; padding:5px 10px; background:transparent; border:0; border-radius:8px; font:var(--type-meta); color:var(--ink-2);
}
.book-nav button:enabled:hover,.create-kinds button:enabled:hover { color:var(--accent-deep); background:var(--bg-soft); }
button:disabled { opacity:.45; }
.book-nav .close-yearbook { color:var(--muted); }
.calendar-nav :deep(.date-trigger.inline) { padding:0; font-size:14px; color:var(--warm); }
.day-spread {
  --gutter:clamp(58px,7vw,94px);
  --margin:clamp(24px,4.6vw,68px);
}
.day-scroll { padding:clamp(12px,2vh,24px) var(--margin) 16px; min-width:0; scrollbar-width:thin; scrollbar-color:var(--line-strong) transparent; }
/* 书页内的吸底操作栏在按钮四周保留等量底色。 */
.yearbook-spread :deep(.diary-form.inline .form-actions) {
  padding:8px;
  padding-bottom:max(8px,env(safe-area-inset-bottom));
  border:1px solid var(--line);
  border-radius:12px;
}
.day-heading h1 { display:flex; gap:14px; align-items:center; font:600 16px/1.5 var(--font-serif); }
.day-heading time { font:500 clamp(54px,6vw,86px)/1.05 var(--font-numeral); letter-spacing:-.05em; }
.day-heading :deep(.timeline-filter) { padding:4px 0; }
@media(max-width:899px) {
  .day-heading :deep(.timeline-filter) { order:3; width:100%; }
}
.day-heading small { display:block; font:var(--type-meta); color:var(--warm); }
.day-heading :deep(.popover-trigger) { color:var(--accent-deep); background:none; border-radius:24px; }
.create-kinds { display:grid; gap:4px; }
.create-kinds button { display:flex; align-items:center; justify-content:space-between; }
.create-kinds :deep(.kind) { font-size:14px; gap:9px; }
.create-kinds button > svg { color:var(--muted); }
.book-nav .all-stages { margin-top:8px; width:100%; background:var(--bg); color:var(--accent-deep); }
.scope { color:var(--muted); padding-block:10px; font:var(--type-meta); }
.page-nav {
  display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:center;
  gap:clamp(4px,1.5vw,20px); min-height:64px; padding:6px 18px;
  border-top:1px solid var(--line); color:var(--muted); background:var(--paper-stock);
  border-radius:0 0 10px 10px; font:var(--type-meta);
}
.page-nav button { min-height:44px; border:0; padding:4px 8px; background:none; color:var(--ink-2); border-radius:8px; }
.page-nav button:is(:hover,:focus-visible):enabled { color:var(--accent-deep); background:var(--bg-soft); }
.page-turn { display:flex; align-items:center; gap:8px; justify-self:start; text-align:left; white-space:nowrap; }
.page-turn.next { justify-self:end; text-align:right; }
.page-chevron { font:22px/1 var(--font-serif); color:var(--warm); }
.page-turn time,.page-turn small { display:block; font:11px/1.4 var(--font-sans); font-variant-numeric:tabular-nums; color:var(--muted); }
.folio-number { display:flex; align-items:center; justify-content:center; gap:14px; text-align:center; font-variant-numeric:tabular-nums; }
.folio-label { display:flex; align-items:center; gap:7px; white-space:nowrap; }
.folio-label span { color:var(--warm); font:15px/1.5 var(--font-serif); }
.folio-label strong { font:600 18px/1.3 var(--font-serif); font-variant-numeric:lining-nums tabular-nums; }
.folio-tools { display:flex; gap:12px; align-items:center; white-space:nowrap; }
.folio-tools small { font:var(--type-meta); }
.page-nav .folio-entry {
  padding:4px 12px; border:1px solid var(--line-strong); min-height:34px;
  font:var(--type-meta); color:var(--accent-deep); border-radius:20px;
}
@media(max-width:560px) {
  .folio-number { gap:6px; }
  .folio-tools { display:contents; }
  .folio-tools small { display:none; }
  .page-nav .page-turn { gap:3px; padding-inline:2px; }
  .page-nav .folio-entry { padding-inline:8px; }
  .folio-label span { font-size:13px; }
  .folio-label strong { font-size:15px; }
}
@media(max-width:360px) {
  .folio-number { flex-direction:column; gap:0; }
  .page-nav .folio-entry { min-height:28px; }
}
.jump-form { display:grid; gap:10px; color:var(--ink-2); font:500 14px/1.6 var(--font-sans); }
.jump-form label { display:flex; gap:12px; align-items:center; }
.jump-form input { width:0; flex:1; min-height:44px; background:var(--bg); color:var(--ink); padding:9px 12px; border:1px solid var(--line-strong); border-radius:10px; font-size:16px; }
.jump-form small,.jump-form p { color:var(--muted); font-size:13px; }
.jump-form p { display:flex; flex-wrap:wrap; gap:6px 10px; align-items:center; margin:0; min-height:58px; padding:12px 14px; background:var(--bg-soft); border-radius:12px; font-variant-numeric:tabular-nums }
.jump-form time { font:600 18px/1.4 var(--font-serif); color:var(--ink) }
.jump-form p small { margin-left:auto; color:var(--warm) }
.jump-form input { text-align:center; font:600 20px/1.3 var(--font-numeral) }
.jump-form .invalid { color:var(--danger) }
.jump-form input[aria-invalid=true] { border-color:var(--danger) }
.jump-form button { margin-top:4px; justify-content:center; }
@media(min-width:900px) {
  .paired { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--gutter); align-items:start; }
  .day-scroll { scrollbar-gutter:stable both-edges; }
  .page-nav { background:none; }
  .folio-number:has(.folio-label) { display:grid; grid-template-columns:repeat(2,minmax(144px,auto)); gap:30px; }
  .folio-label { justify-self:end; }
  .folio-tools { justify-self:start; }
  .day-scroll > :deep(.resource-state),
  .scope :deep(.timeline-filter) { max-width:calc(50% - var(--gutter) / 2); }
}
@media(min-width:681px) and (min-height:460px) {
  .day-page.simple { display:flex; flex-direction:column; min-height:0; }
  .day-spread { display:flex; flex-direction:column; flex:1; min-height:0; }
  .day-scroll { display:flex; flex-direction:column; container-type:size; overflow-y:auto; min-height:0; flex:1; overscroll-behavior-y:contain; }
  .day-scroll > * { flex:none; }
  .day-scroll .single { display:grid; grid-template-columns:minmax(0,1fr); flex:1 0 auto; }
  @media(min-width:900px) {
    .day-scroll .paired { align-items:stretch; flex:1 0 auto; }
  }
  .page-nav { flex:none; }
  @container (height < 490px) {
    .day-heading time { font-size:54px; }
    .day-scroll :deep(.day-leaf h2) { font-size:24px; margin-block:2px 8px; }
    .day-scroll :deep(.text p:last-child) { margin-bottom:8px; }
  }
}
@media(max-width:680px) {
  .day-page.simple { padding-inline:12px; }
  .day-spread { --margin:16px; }
  .simple .calendar-nav { order:3; width:100%; justify-content:center; }
  .yearbook-frame .book-nav { flex-wrap:nowrap; }
  .book-nav button { font-size:13px; padding-inline:3px; }
  .calendar-nav :deep(.date-trigger.inline) { font-size:13px; gap:4px; }
  .yearbook-frame .page-nav { align-self:start; min-height:66px; margin-top:6px; background:var(--bg); border-radius:14px; }
  .book-nav { gap:0; margin-bottom:5px; }
  .page-nav { position:sticky; bottom:0; padding:4px 7px max(4px,env(safe-area-inset-bottom)); gap:3px; z-index:2; }
  .day-spread:has(.inline-editor) + .page-nav { position:static; }
  .page-nav button,.calendar-nav button { font-size:13px; padding-inline:5px; }
  .day-heading h1 { font-size:14px; gap:6px; }
  .day-heading :deep(.popover-trigger) { padding-inline:8px; font-size:13px; }
  .day-scroll { padding-bottom:12px; }
  .day-scroll :deep(.day-leaf:last-child) { padding-bottom:12px; }
}
@media (max-width:680px), (max-height:619px) {
  .day-spread { min-width:0; }
}
@media (max-width:352px) {
  .calendar-nav :deep(svg) { display:none; }
  .day-heading time { font-size:44px; }
  .day-scroll :deep(.day-leaf) { padding-top:8px; }
  .day-scroll :deep(.day-leaf h2) { margin-block:2px 8px; }
  .day-scroll :deep(.afterthoughts:not(:has(article))) { margin-top:6px; padding-top:0; }
}
.day-page.simple .day-spread { position:relative; isolation:isolate; border:1px solid var(--line); box-shadow:0 14px 38px #180e231a, inset 0 1px 0 var(--line); background:var(--sheet); border-radius:var(--radius); }
.simple .day-scroll { background:none; }
.simple .day-scroll > :deep(.resource-state) { max-width:none; }
.page-nav[inert] .page-turn { opacity:.55; }

.yearbook-frame .book-nav { display:grid; grid-template-columns:1fr auto 1fr; }
.yearbook-frame .book-nav > button { justify-self:start; }
.book-actions,.book-actions :deep(.popover-trigger),.book-nav .close-yearbook {
  display:flex; align-items:center; justify-content:flex-end; gap:6px; font:var(--type-meta);
}
.book-actions :deep(.popover-trigger) { border:0; background:transparent; }
.book-actions :deep(.filtered .popover-trigger) { color:var(--warm); background:var(--bg-soft); }
.book-actions :deep(.popover-trigger:hover) { color:var(--accent-deep); }
.day-window { display:contents; }
.day-spread.yearbook-spread { display:flex; flex-direction:column; min-height:0; }
.yearbook-spread .day-scroll {
  display:flex; flex-direction:column; container-type:size; flex:1; min-height:0; overflow:clip;
}
/* 阅读与书写使用相同的水平页边距。长编辑内容只在本页滚动。 */
.yearbook-spread .day-scroll { scrollbar-gutter:auto; }
@media(min-width:900px) {
  .yearbook-spread .day-scroll:has(.paired .inline-editor) .paired {
    min-height:0; flex:1 1 0; grid-template-rows:minmax(0,1fr);
  }
  .paired :deep(.inline-editor:not([data-opening])) {
    min-height:0; overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;
    padding-inline:7px; margin-inline:-7px;
  }
  .paired :deep(.inline-editor > .editor-content) { display:flex; flex-direction:column; flex:1; }
}
.yearbook-spread .day-scroll > * { flex:none; }
.yearbook-spread .day-scroll:has(.inline-editor, .afterthoughts form, .blank-page) { overflow:auto; }
.day-page .day-scroll > .blank-page { flex:1 0 auto; height:auto; min-height:225px; }
@media(min-width:900px) {
  .day-scroll .blank-page.facing :deep(.frontispiece) { margin-top:-64px; }
}
.day-scroll .day-window[data-paginated] { display:block; margin-top:8px; overflow:clip; min-height:0; flex:1 1 0; }
.day-window[data-paginated] .day-content {
  display:block; height:100%; column-fill:auto; column-count:1; column-gap:var(--gutter);
  transform:translateX(var(--offset-x,0px));
}
@media(min-width:900px) {
  .day-window[data-paginated] .day-content { column-count:2; }
}
@media(max-width:560px) {
  .book-nav > button { white-space:nowrap; }
  .book-nav .close-yearbook span { display:none; }
  .book-nav .close-yearbook { justify-content:center; width:36px; }
  .book-actions { gap:0; }
  .book-actions :deep(.popover-trigger) { padding-inline:4px; gap:3px; font-size:12px; }
  .folio-tools .part { display:block; font-size:11px; }
  .folio-number:has(.part) { display:grid; grid-template-columns:auto auto; gap:0 6px; }
  .folio-number:has(.part) .folio-entry { grid-column:2; grid-row:1/3; }
}
@media(max-width:360px) {
  .book-actions :deep(.popover-trigger span) { position:absolute; clip-path:inset(50%); }
  .book-actions :deep(.popover-trigger) { width:34px; justify-content:center; }
}
@media(max-height:570px){
 .day-page.yearbook-frame { --book-footer:64px; --book-heading:42px; --book-gap:6px; padding-top:4px }
 .day-page.yearbook-frame .page-nav { margin:0; padding-block:0; min-height:60px; background:none; }
 .day-heading time {font-size:40px}
 .day-scroll { padding-block:8px }
}
.page-nav.switch-edit { display:flex; justify-content:center; flex-wrap:wrap; gap:12px; }
.switch-edit span { color:var(--warm); }
.page-nav.switch-edit .primary-link { padding-inline:16px; color:var(--bg); background:var(--accent-deep); border-radius:24px; }
@media(min-width:900px) {
  .paired :deep(.right-leaf :is(header,.diary-heading,.event-meta)::after) {
    content:''; flex:1; height:1px; background:linear-gradient(to right,transparent,var(--line-strong),transparent);
  }
  .paired :deep(.right-leaf header > button), .paired :deep(.right-leaf :is(.diary-heading,.event-meta) .date-trigger) { order:1; }
}
</style>
