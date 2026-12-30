<script setup lang="ts">
import { vaultStatus } from '@/local/session'
import {temporary as sessionStorage} from '@/local/session'

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import { ElSelect, ElOption, ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useLibraryRows } from './useLibraryRows'
import { Calendar } from '@element-plus/icons-vue'
import LibraryDateDialog from './LibraryDateDialog.vue'
import { useReadingModes } from '@/modules/yearbook/readingModes'
import LocalSearch from '@/modules/search/components/LocalSearch.vue'
import { openFinder } from '@/modules/search/finder'
import { isCatalogView } from './catalog'
import { useLibraryPosition } from './useLibraryPosition'
import { useLibraryLocator } from './useLibraryLocator'
import { useLibraryActions } from './useLibraryActions'
import { usePageIndex } from '@/modules/yearbook/pageIndex'
import ReadingMode from '@/modules/yearbook/components/ReadingMode.vue'
import IndexPager from '@/modules/yearbook/components/IndexPager.vue'
import { useIndexPages, useWideIndex } from '@/modules/yearbook/indexLeaves'
import CatalogChapters from './CatalogChapters.vue'
import YearbookCatalog from './YearbookCatalog.vue'
import { useScrollActivity } from './useScrollActivity'
import { todayKey, validDateKey } from '@/shared/utils/date'
import { readPageNumber } from '@/shared/utils/pagination'
import { readScope, type SearchScope } from '@/modules/search/scope'
import LibraryScope from './LibraryScope.vue'
import AppDialog from '@/shared/components/AppDialog.vue'
import OrdinalField from '@/modules/yearbook/components/OrdinalField.vue'
import { usePreviewStore } from '@/stores/preview'
import { Trash2, ListOrdered, PenLine, Flag, Maximize2, Minimize2, PanelLeftOpen } from 'lucide-vue-next'
import { readLibrary, chapterRange, itemKey, readLibraryTarget, type LibraryItem } from './library'
import { ENTRY_LABELS, ENTRY_TYPES } from '@/modules/timeline/types/timeline'
import RecordKind from '@/shared/components/RecordKind.vue'
import AppPopover from '@/shared/components/AppPopover.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import BookmarkList from '@/modules/yearbook/components/BookmarkList.vue'
import BlankPage from '@/shared/components/BlankPage.vue'
import CollectionEmpty from '@/shared/components/CollectionEmpty.vue'

const route = useRoute(), router = useRouter(), auth = useAuthStore()
const reading = useReadingModes()
const catalog = computed(() => isCatalogView(route.query, reading.modes.library))
const newDiary = computed(() => ({
  name: 'library-new',
  query: { ...route.query, view: catalog.value ? 'catalog' : 'split' },
}))
const newEvent = computed(() => ({ name: 'library-event-new', query: newDiary.value.query }))
const creating = computed(() => route.name === 'library-new' || route.name === 'library-event-new')
const preview = usePreviewStore()
const draftLabel = computed(() => {
  if (route.name === 'library-event-new') return '新建重要事件'
  const draft = preview.draft
  return draft?.title?.trim() || draft?.content?.trim().slice(0,32) || '新日记'
})
const keyword = computed(() => String(route.query.q || ''))
const type = computed(() => String(route.query.types || ''))
const scope = computed<SearchScope | undefined>(previous => {
  const range = readScope(route.query)
  if (previous && previous.from === range.from && previous.to === range.to && previous.stageId === range.stageId) return previous
  return Object.values(range).some(Boolean) ? range : undefined
})
const chapterKey = computed(() => !keyword.value && !scope.value ? route.query.chapter : undefined)
const chapter = computed(() => chapterRange(chapterKey.value))
const page = computed(() => readPageNumber(route.query.page))
const term = ref(keyword.value)
// A temporary lookup remembers the unfiltered selection and reading offsets.
let beforeSearch=''
function rememberSearch(){
  if(beforeSearch || keyword.value || route.name !== 'library') return
  beforeSearch=route.fullPath
  remember(undefined,keyword.value)
}
async function clearSearch(){
  term.value=''
  const old=beforeSearch
  beforeSearch=''
  if(!old) return keyword.value ? applyCatalogFilters('', type.value) : undefined
  await router.replace(old)
}


const calendarOpen = ref(false)
watch(() => route.fullPath, () => { calendarOpen.value = false })
const calendarButton = ref<HTMLButtonElement>()
const organizeOpen = ref(false)
const wideIndex = useWideIndex()
const chaptersOpen = ref(false)
watch(keyword, value => { term.value = value })
const collapsed = ref(false)
const focused = ref(false)
const focusButton = ref<HTMLButtonElement>()
async function toggleFocus() {
  focused.value = !focused.value
  await nextTick()
  focusButton.value?.focus({ preventScroll:true })
}
const hideCatalogButton = ref<HTMLButtonElement>()
const showCatalogButton = ref<HTMLButtonElement>()
async function toggleCatalog() {
  autoFolded = false
  collapsed.value = !collapsed.value
  await nextTick()
  const button = collapsed.value ? showCatalogButton.value : hideCatalogButton.value
  button?.focus({ preventScroll: true })
}
const editor = computed(() => route.name !== 'library')
async function returnToCatalog() {
  const cursor = route.query.item
  await navigateToCatalog({ ...route.query, cursor, item: undefined, focusDate: undefined })
}
const filterActive = computed(() => !!keyword.value || !!type.value || !!chapter.value || !!scope.value)
const catalogRecords = ref<HTMLElement>()
const { data, loading, error, retry, rows, backward, closedMonths, lastPage, moreError, moreRetry } =
  useLibraryRows(catalogRecords, catalog, page, keyword, type, chapter, scope)
watch(data, result => {
  if (!result || route.name !== 'library') return
  const finalPage = Math.max(1, result.pages)
  if (page.value > finalPage) {
    void router.replace({ name: 'library', query: { ...route.query, page: finalPage > 1 ? finalPage : undefined } })
  }
})
const months = computed(() => {
  const groups = new Map<string, LibraryItem[]>()
  for (const row of rows.value) {
    const key = row.date.slice(0, 7)
    const group = groups.get(key)
    if (group) group.push(row)
    else groups.set(key, [row])
  }
  return groups
})
function toggleMonthGroup(key: string) {
  if (closedMonths.value.has(key)) closedMonths.value.delete(key)
  else closedMonths.value.add(key)
}
const bookmarksOpen = ref(false)
const requested = computed(() => readLibraryTarget(route.query.item)
  ?? readLibraryTarget(highlighted.value || route.query.cursor))
const selected = computed(() => {
  // 深链指向的记录可能不在当前页；不能用第一页的其他记录代替。
  const target = requested.value
  if (target) return target
  if (route.query.locate || route.query.edge) return undefined
  return rows.value.find(r => r.date <= todayKey()) || rows.value[0]
})
const currentIndex = computed(() => {
  const key = selected.value ? itemKey(selected.value) : ''
  return rows.value.findIndex(r => itemKey(r) === key)
})
const prevItem = computed(() => currentIndex.value > 0 ? rows.value[currentIndex.value - 1] : undefined)
const nextItem = computed(() => currentIndex.value >= 0 && currentIndex.value < rows.value.length - 1 ? rows.value[currentIndex.value + 1] : undefined)
// 新建和编辑共用目录。专注模式只改变可见区域，退出时恢复原布局。
const narrow = matchMedia('(max-width:960px)')
let autoFolded = false
function adaptCatalog() {
  if (!editor.value) return
  if (narrow.matches && !collapsed.value) {
    autoFolded = true
    collapsed.value = true
  } else if (!narrow.matches && autoFolded) {
    autoFolded = false
    collapsed.value = false
  }
}
narrow.addEventListener('change', adaptCatalog)
onUnmounted(() => narrow.removeEventListener('change', adaptCatalog))
watch(editor, value => {
  focused.value = false
  if (value) adaptCatalog()
  else autoFolded = collapsed.value = false
}, { immediate: true })
const storageKey = 'mylife.library.' + auth.user?.id
const { scrolling, onScroll } = useScrollActivity()
const { remember, restore, highlighted, manuscript, prepareSwitch, restoreSwitch } = useLibraryPosition(
  catalogRecords, closedMonths, collapsed, term, () => selected.value && itemKey(selected.value),
)
const { edit, removing, remove } = useLibraryActions(remember, catalog)
useLibraryLocator(rows, highlighted, () => !!data.value && !loading.value, () => [keyword.value, type.value], () => scope.value)
const empty = computed(() => !editor.value && !loading.value && data.value && !rows.value.length
  && !filterActive.value && page.value === 1 && !requested.value)
const showCatalog = computed(() => !editor.value && catalog.value)
const current = computed(() => highlighted.value || (selected.value && itemKey(selected.value)))
const expanded = ref(new Set<string>())
const firstOfDay = computed(() => {
  const first = new Map<string, LibraryItem>()
  for (const row of rows.value) if (!first.has(row.date)) first.set(row.date, row)
  return first
})
const { spread, style: indexStyle, first, end, reveal, turnTo } = useIndexPages(
  catalogRecords, rows, showCatalog, wideIndex,
  row => expanded.value.has(row.date) || firstOfDay.value.get(row.date) === row,
  undefined, backward,
)
watch(rows, () => expanded.value.clear(), { flush: 'sync' })
watch([currentIndex, showCatalog, rows, highlighted], ([index, book, entries]) => {
  if (!book || index < 0 || (!highlighted.value && !route.query.item && !route.query.cursor)) return
  const row = entries[index]
  if (firstOfDay.value.get(row.date) !== row) expanded.value.add(row.date)
  reveal(index)
}, { immediate: true })
function toggleDate(date: string) {
  reveal(rows.value.findIndex(row => row.date === date))
  if (expanded.value.has(date)) expanded.value.delete(date)
  else expanded.value.add(date)
}
const { pageOf, matchingDates, loading: indexLoading, error: indexError, retry: retryIndex } =
  usePageIndex(() => ({ types: type.value || undefined }))

function openChapter(date?: string) {
  chaptersOpen.value = false
  void navigateToCatalog({ types: type.value || undefined, chapter: date?.slice(0, 7) })
}

async function changeView(value: boolean) {
  if (value === catalog.value || removing.value) return
  const explicit = route.query.item || route.query.cursor || highlighted.value
  const key = !explicit && !route.query.at && !route.query.until && page.value === 1 ? undefined
    : catalog.value && rows.value[first.value] &&
    (currentIndex.value < first.value || currentIndex.value >= end.value)
    ? itemKey(rows.value[first.value]) : current.value
  // 视图切换按记录标识落位。初次直接切换时，各自从默认的一端开始。
  const rowIndex = rows.value.findIndex(row => itemKey(row) === key)
  const result = data.value
  let targetPage: number | undefined
  if (key && result && rowIndex >= 0) {
    if (catalog.value) {
      const day = rows.value[rowIndex].date
      const sameDay = rows.value.filter(row => row.date === day)
      const afterDay = rows.value.findIndex(row => row.date === day) + sameDay.length
      const offset = result.total - result.offset - afterDay + sameDay.indexOf(rows.value[rowIndex])
      targetPage = Math.floor(offset / result.pageSize) + 1
    } else targetPage = page.value + Math.floor(rowIndex / result.pageSize)
  }
  const target = router.resolve({
    name: 'library',
    query: {
      ...route.query, view: value ? 'catalog' : 'split', page: targetPage, at: undefined, until: undefined,
      cursor: !route.query.item ? key : undefined,
      item: route.query.item ? key : undefined,
    },
  })
  prepareSwitch(catalog.value, target.fullPath, key)
  if (await router.replace(target.fullPath)) return
  collapsed.value = false
  reading.change('library', value)
}

function navigateToCatalog(query: LocationQueryRaw) {
  return router.push({ name: 'library', query: { view: catalog.value ? 'catalog' : 'split', ...query } })
}
function submitKeyword() {
  term.value = term.value.trim()
  if(!term.value && beforeSearch) return clearSearch()
  if(term.value)rememberSearch()
  applyCatalogFilters(term.value, type.value)
}
function applyCatalogFilters(q: string, types: string, range: SearchScope = scope.value ?? {}) {
  void navigateToCatalog({ ...range, q: q.trim() || undefined, types: types || undefined })
}
function resetFilters() {
  beforeSearch = ''
  term.value = ''
  applyCatalogFilters('', '', {})
}
async function selectRecord(item: LibraryItem) {
  const failure = await navigateToCatalog({...route.query,focusDate:undefined,item:itemKey(item)})
  if (!failure && matchMedia('(max-width:720px)').matches) window.scrollTo({top:0})
}
const pager = computed<{
  offset: number; first: number; end: number; total: number
  page: number; size: number; pages: number; last: number; count: number
} | undefined>(previous => {
  if (loading.value) return previous
  const result = data.value
  if (error.value || !result || !rows.value.length) return
  return {
    offset: result.offset, first: first.value, end: end.value, total: result.total,
    page: page.value, size: result.pageSize, pages: result.pages, last: lastPage.value, count: rows.value.length,
  }
})
function turnCatalog(position: number, exact = false) {
  const result = data.value
  if (!result) return
  const local = position - result.offset
  if (exact && rows.value[local]) {
    const row = rows.value[local]
    if (firstOfDay.value.get(row.date) !== row) expanded.value.add(row.date)
    reveal(local)
    void nextTick(() => catalogRecords.value?.querySelector<HTMLElement>(`[data-key="${itemKey(row)}"]`)?.focus())
    return
  }
  const previous = !exact && local === first.value - 1
  const neighbor = previous ? first.value : end.value - 1
  // 单日展开超过一面时，先在当前窗口内翻完当天，保留展开状态。
  if (rows.value[local]?.date === rows.value[neighbor]?.date) {
    turnTo(local)
    return
  }
  void navigateToCatalog({
    ...route.query, page: undefined, cursor: undefined, item: undefined, focusDate: undefined,
    at: previous ? undefined : position + 1, until: previous ? position + 1 : undefined,
  })
}
const previousPages = new Map<number, number>()
watch([keyword, type, scope, chapter, catalog], () => previousPages.clear())
function changePage(value: number, edge?: 'first' | 'last') {
  if (value > page.value) previousPages.set(value, page.value)
  void navigateToCatalog({ ...route.query, page: String(value), cursor: undefined, item: undefined, focusDate: undefined, edge })
}

const jumping = ref(false)
const ordinal = ref(1)
const resolving = ref(false)
async function jumpToRecord() {
  const number = ordinal.value, batch = pager.value
  if (!batch || resolving.value || !Number.isInteger(number) || number < 1 || number > batch.total) return
  const path = route.fullPath
  const target = Math.floor((number - 1) / batch.size) + 1
  resolving.value = true
  try {
    const result = await readLibrary(keyword.value, type.value, target, chapter.value, scope.value)
    if (!jumping.value || route.fullPath !== path) return
    const record = result.records[(number - 1) % batch.size]
    if (!record) return ElMessage.warning('目录已更新，请重新选择序号')
    jumping.value = false
    previousPages.clear()
    await navigateToCatalog({ ...route.query, page: target, item: itemKey(record), focusDate: record.date,
      cursor: undefined, edge: undefined, locate: undefined, at: undefined, until: undefined })
  } catch {
    ElMessage.error('暂时无法定位这条记录，请重试')
  } finally {
    resolving.value = false
  }
}

const readingDate = computed(() => (showCatalog.value && (currentIndex.value < first.value || currentIndex.value >= end.value)
  ? rows.value[first.value]?.date : rows.value[currentIndex.value]?.date) ||
  (typeof route.query.focusDate === 'string' && validDateKey(route.query.focusDate) ? route.query.focusDate : ''))

function closeCalendar() {
  calendarOpen.value = false
  calendarButton.value?.focus({ preventScroll: true })
}
async function locateDate(date: string, targetPage: number, clear: boolean) {
  closeCalendar()
  if (clear) term.value = ''
  const query = clear ? {} : { q: keyword.value || undefined, types: type.value || undefined }
  if (!chapter.value && page.value === targetPage && !(clear && filterActive.value)) retry()
  await navigateToCatalog({ ...query, page: targetPage, locate: date })
}

// 分页只读一次；用实际返回的同日首条记录落定 URL，避免并发增删后误开其他日期。
watch([rows, () => route.fullPath, loading], () => {
  if (editor.value || loading.value || !data.value || page.value > Math.max(1, data.value.pages)) return
  const { locate, edge } = route.query
  if (!locate && !edge) return
  const row = locate ? rows.value.find(item => item.date === locate)
    : edge === 'last' ? rows.value.at(-1) : rows.value[0]
  if (!row) ElMessage.info('目录刚刚发生了变化，请重新按日期定位。')
  void router.replace({ name: 'library', query: {
    ...route.query, locate: undefined, edge: undefined,
    item: row && itemKey(row), focusDate: row?.date,
  } })
}, { flush: 'post' })

watch([catalogRecords, () => route.fullPath, loading, editor], async () => {
  if (loading.value || !catalogRecords.value || editor.value || restore() || restoreSwitch(catalog.value)) return
  if (currentIndex.value < 0 || (!route.query.item && !route.query.cursor)) return
  const path = route.fullPath
  closedMonths.value.delete(readingDate.value.slice(0, 7))
  closedMonths.value.delete(readingDate.value.slice(0, 4))
  await nextTick()
  requestAnimationFrame(() => {
    if (route.fullPath !== path || !catalogRecords.value) return
    const mobile = matchMedia('(max-width:720px)').matches
    if (mobile && route.query.item && !showCatalog.value) {
      window.scrollTo({ top: 0 })
      return
    }
    const row = [...catalogRecords.value.querySelectorAll<HTMLElement>('[data-key]')]
      .find(element => element.dataset.key === current.value)
    if (!row) return
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches && !!route.query.focusDate
      && !document.documentElement.classList.contains('reduce-motion')
    if (showCatalog.value && route.query.focusDate && !mobile) {
      const scroll = catalogRecords.value
      const offset = row.getBoundingClientRect().top - scroll.getBoundingClientRect().top
      scroll.scrollTo({ top: scroll.scrollTop + offset - 46, behavior: smooth ? 'smooth' : 'auto' })
    } else row.scrollIntoView({ block: mobile || route.query.focusDate ? 'center' : 'nearest', behavior: smooth ? 'smooth' : 'auto' })
    if (smooth) row.animate([{ backgroundColor: 'color-mix(in srgb, var(--accent) 24%, var(--surface))' },
      { backgroundColor: 'transparent' }], { duration: 850 })
  })
}, { flush: 'post' })
watch(() => [route.name,route.fullPath], () => {
  if (route.name !== 'library' || storageKey !== 'mylife.library.' + auth.user?.id) return
  try { sessionStorage.setItem(storageKey, JSON.stringify(route.query)) } catch { /* Optional navigation memory. */ }
})
onMounted(() => {
  if (route.name !== 'library' || Object.keys(route.query).length) return
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '{}')
    if (saved && typeof saved === 'object' && Object.keys(saved).length) void router.replace({name:'library',query:saved})
  } catch { /* 使用当前阅读模式的默认起点。 */ }
})
</script>
<template>
  <section class="library" :class="{firstPage: empty && !showCatalog, book:showCatalog, collapsed:(collapsed || focused) && !showCatalog, 'focus-writing': focused,
    detail:(!showCatalog && !!route.query.item) || editor,editing:editor,
    unmatched:!showCatalog && filterActive && !rows.length && !loading && !error}">
    <AppDialog v-if="pager && jumping" visible title="按序号跳转" :icon="ListOrdered" width="366px" @close="jumping = false">
      <form id="record-jump" @submit.prevent="jumpToRecord">
        <OrdinalField v-model="ordinal" :total="pager.total" />
      </form>
      <template #footer>
        <button class="quiet-button" @click="jumping = false">取消</button>
        <button class="primary-link" form="record-jump" :disabled="resolving || !Number.isInteger(ordinal) || ordinal < 1 || ordinal > pager.total">跳转</button>
      </template>
    </AppDialog>
    <Teleport defer v-if="!editor" to="#catalog-actions">
      <RouterLink v-if="!vaultStatus().guest" class="create-event" :to="newEvent"><Flag :size="15" />记事件</RouterLink>
      <RouterLink v-if="!vaultStatus().guest" class="primary-link" :to="newDiary"><PenLine :size="15" />写日记</RouterLink>
      <ReadingMode :model-value="catalog" label="记录" @update:model-value="changeView" />
    </Teleport>
    <LibraryDateDialog v-if="calendarOpen" :keyword="keyword" :types="type" :selected="readingDate"
      @close="closeCalendar" @locate="locateDate" />
    <BookmarkList v-if="bookmarksOpen" :catalog="showCatalog" @close="bookmarksOpen = false" />
    <aside class="catalog" id="record-catalog" aria-label="记录目录">
      <div :class="showCatalog ? 'yearbook-spread yearbook-index catalog-paper' : 'catalog-body'"
        :data-book-index="showCatalog ? 'library' : undefined" :data-printing="showCatalog && loading || undefined">
        <Teleport defer to="#catalog-tools" :disabled="!showCatalog || !wideIndex">
          <div :class="showCatalog ? 'index-tools' : 'catalog-controls'">
            <div class="catalog-heading">
              <h1>{{ showCatalog ? '年鉴目录' : '我的记录' }}</h1>
              <ReadingMode v-if="!editor && !showCatalog" class="mobile-mode" :model-value="catalog" label="记录" @update:model-value="changeView" />
              <AppPopover v-if="showCatalog && !keyword && !scope && matchingDates.length" v-model="chaptersOpen"
                class="chapter-menu" title="按年月" :width="358">
                <template #trigger>{{ chapter ? String(route.query.chapter).replace('-', ' / ') : '按年月' }} ⌄</template>
                <button v-if="chapter" type="button" class="all-months quiet-button" @click="openChapter()">全部月份</button>
                <CatalogChapters :dates="matchingDates" :active-date="readingDate || rows[0]?.date || ''" @locate="openChapter" />
              </AppPopover>
              <button v-else-if="!editor && chapter" type="button" class="all-months quiet-button" @click="openChapter()">全部月份</button>
              <button v-if="!editor && !scope && (loading || rows.length || filterActive)" ref="calendarButton" class="catalog-calendar"
                type="button" :disabled="loading" aria-label="按日期定位" aria-haspopup="dialog" title="按日期定位" @click="calendarOpen = true">
                <Calendar aria-hidden="true" width="17" height="17" />
                <span v-if="showCatalog" class="calendar-label">按日期定位</span>
              </button>
              <button v-if="!showCatalog" ref="hideCatalogButton" type="button" class="catalog-fold" aria-label="收起目录" title="收起目录" aria-controls="record-catalog" :aria-expanded="true" @click="toggleCatalog">
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="16" height="14" rx="2"/><path d="M8 3v14m6-10-3 3 3 3"/></svg>
              </button>
              <RouterLink v-if="!editor" class="primary-link" :to="newDiary">写日记</RouterLink>
            </div>
            <LocalSearch class="lookup" v-model="term" scope="记录" :applied="!!keyword"
              :placeholder="showCatalog ? '搜索记录' : '标题或正文'" @submit="submitKeyword()" @clear="clearSearch" />
            <div class="tools"><div class="type-field"><label for="catalog-type">类型</label>
              <ElSelect id="catalog-type" aria-label="记录类型" :model-value="type" :empty-values="[null, undefined]"
                popper-class="catalog-type-menu" :fit-input-width="false" @change="applyCatalogFilters(keyword, $event)">
                <ElOption label="全部" value="" />
                <ElOption v-for="kind in ENTRY_TYPES" :key="kind" :value="kind" :label="ENTRY_LABELS[kind]"><RecordKind :type="kind" /></ElOption>
              </ElSelect></div>
              <LibraryScope v-if="!empty" :scope="scope" @apply="applyCatalogFilters(term, type, $event)" />
              <AppPopover v-if="!vaultStatus().guest" v-model="organizeOpen" class="organize" title="整理选项" :width="240" compact>
                <template #trigger><span>整理<span class="tool-suffix">选项</span></span> <span aria-hidden="true" class="menu-caret">⌄</span></template>
                <nav aria-label="整理记录">
                  <section>
                    <button type="button" @click="organizeOpen = false; bookmarksOpen = true">
                    <span class="option-symbol" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M5 2h10v15l-5-3-5 3z"/>
                      </svg>
                    </span>我的折页
                  </button>
                  <RouterLink :to="{name:'manage-stages',query:{fromCatalog:route.fullPath}}" @click="organizeOpen=false">
                    <span aria-hidden="true" class="option-symbol"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 17V4M5 4.5h9l-2 3 2 3H5"/></svg></span>人生阶段
                  </RouterLink>
                  </section>
                  <RouterLink v-if="!auth.user?.trial" class="trash-link" :to="{ name:'manage-trash', query:{ fromCatalog:route.fullPath } }" @click="organizeOpen = false">
                    <span class="option-symbol" aria-hidden="true"><Trash2 :size="16" /></span>最近删除
                  </RouterLink>
                </nav>
              </AppPopover>
            </div>
          </div>
        </Teleport>
        <div v-if="creating" class="draft-row" aria-current="true">
          <PenLine :size="16" aria-hidden="true" /><strong>{{draftLabel}}</strong><span>正在书写</span>
        </div>
        <ResourceState :loading="loading" :error="error" @retry="retry">
          <div ref="catalogRecords" class="catalog-records library-scroll" :style="indexStyle" :class="{ scrolling, 'index-scroll': showCatalog }" @scroll.passive="onScroll"
            role="region" aria-label="按月浏览记录" tabindex="0">
            <div v-if="showCatalog && rows.length" class="index-leaves">
              <YearbookCatalog :leaves="spread" :rows="rows" :expanded="expanded" @toggle="toggleDate" :page-of="pageOf"
                :busy="removing" :index-loading="indexLoading" :index-error="!!indexError"
                @edit="edit" @remove="remove" @retry-index="retryIndex"
                @select="highlighted = itemKey($event)" />
            </div>
            <template v-if="!showCatalog">
              <section v-for="[key, items] in months" :key="key" class="month">
                <h2><button type="button" class="month-toggle" :aria-expanded="!closedMonths.has(key)" :aria-controls="'month-'+key" @click="toggleMonthGroup(key)">
                  <span>{{ key.slice(0,4) }} 年 {{ Number(key.slice(5)) }} 月</span>
                  <span class="chevron" aria-hidden="true">›</span>
                </button></h2>
                <div :id="'month-'+key" v-show="!closedMonths.has(key)">
                  <button v-for="item in items" :key="itemKey(item)" class="row reading-row" :data-key="itemKey(item)" :aria-pressed="!creating && !!selected && itemKey(selected)===itemKey(item)" @click="selectRecord(item)">
                    <time :datetime="item.date">{{ item.date.slice(8) }}</time>
                    <span><b>{{ item.title || ENTRY_LABELS[item.type] }} <em v-if="item.date > todayKey()">计划</em></b><small><RecordKind :type="item.type" /></small></span>
                  </button>
                </div>
              </section>
              <button v-if="moreError" class="quiet-button" type="button" @click="moreRetry++">继续加载后面的月份</button>
            </template>
            <BlankPage v-if="showCatalog && !rows.length" spread
              :title="filterActive ? '没有符合条件的记录' : page > 1 ? '这一页已没有记录' : '从今天写起'"
              :hint="filterActive ? '换个关键词，或放宽筛选条件。' : page > 1 ? '回到第一页，继续翻阅。' : '一顿晚餐，一段路，或一句舍不得忘的话。'">
              <button v-if="filterActive || page > 1" class="quiet-button" @click="resetFilters()">{{ filterActive ? '清除筛选' : '回到首页' }}</button>
              <RouterLink v-else-if="!vaultStatus().guest" class="primary-link" :to="newDiary">写下第一篇日记</RouterLink>
              <button v-if="keyword" class="quiet-button" @click="openFinder(keyword)">搜全书</button>
            </BlankPage>
            <div v-else-if="!rows.length" class="empty"><CollectionEmpty compact :filtered="!!filterActive" :title="filterActive ? (keyword ? '没有找到“' + keyword + '”' : '没有符合条件的记录') : page > 1 ? '这一页已没有记录' : '还没有记录'" />
              <button v-if="filterActive || page>1" class="quiet-button catalog-reset" @click="resetFilters()">{{ filterActive ? '清除筛选' : '回到首页' }}</button>
              <RouterLink v-else-if="!vaultStatus().guest" :to="newDiary">写下第一篇日记</RouterLink>
              <button type="button" v-if="keyword" class="search-all" @click="openFinder(keyword)">搜全书</button>
            </div>
          </div>
        </ResourceState>
      </div>
      <IndexPager v-if="showCatalog && pager" :inert="loading"
        :offset="pager.offset" :total="pager.total" :first="pager.first" :end="pager.end"
        @go="turnCatalog" />
      <nav v-else-if="!showCatalog && pager && pager.pages > 1" :inert="loading" class="pages" aria-label="记录列表分页">
        <button type="button" :disabled="page <= 1" @click="changePage(previousPages.get(page) ?? page - 1)">‹ 上一页</button>
        <button type="button" title="按序号跳转" class="batch-number" @click="ordinal = (page - 1) * pager.size + 1; jumping = true"><b>{{ (pager.page - 1) * pager.size + 1 }}–{{ (pager.page - 1) * pager.size + pager.count }}</b> / {{ pager.total }} 条</button>
        <button type="button" :disabled="pager.last >= pager.pages" @click="changePage(lastPage + 1)">下一页 ›</button>
      </nav>
    </aside>
    <div v-if="!showCatalog" class="sheet" :class="{ 'book-paper': editor }">
      <div v-if="!editor" class="sheet-nav" :class="{ 'catalog-open': !collapsed }"><button v-if="collapsed" ref="showCatalogButton" class="desktop-only" aria-controls="record-catalog" :aria-expanded="!collapsed" @click="toggleCatalog">› 展开目录</button>
        <button class="mobile-back" @click="returnToCatalog">← 目录</button>
        <ReadingMode class="mobile-mode" :model-value="catalog" label="记录" @update:model-value="changeView" />
        <RouterLink v-if="collapsed" class="desktop-only primary-link" :to="newDiary">写日记</RouterLink>
      </div>
      <p v-if="!editor && !error && (route.query.locate || route.query.edge)" role="status">正在定位…</p>
      <section v-else-if="!editor && !loading && data && !selected && filterActive" class="library-welcome no-match">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <h2>{{ keyword ? '没有找到“' + keyword + '”' : '没有符合条件的记录' }}</h2>
        <p>换个关键词，或清除筛选后再找找。</p>
        <button type="button" class="quiet-button" @click="resetFilters()">清除筛选</button>
      </section>
      <section v-else-if="!editor && !loading && data && !selected" class="library-welcome">
        <BlankPage title="从今天写起" hint="一顿晚餐，一段路，或一句舍不得忘的话。">
          <RouterLink v-if="!vaultStatus().guest" class="primary-link" :to="newDiary">写下第一篇日记</RouterLink>
        </BlankPage>
      </section>
      <RouterView v-else v-slot="{Component}"><component :is="Component" :key="editor ? route.path + ':' + (route.name === 'library-new' ? route.query.draft : '') : 'reader'" v-bind="editor ? {} : { item:selected, pageOf, manuscript, onEdit:edit, onRemove:remove, busy:removing, prev:prevItem, next:nextItem,
        previousPage:currentIndex === 0 && page > 1, nextPage:currentIndex >= 0 && currentIndex === rows.length - 1 && lastPage < (data?.pages || 1),
        onPreviousPage:() => changePage(page - 1, 'last'), onNextPage:() => changePage(lastPage + 1, 'first') }">
        <template v-if="editor" #tools>
          <div class="writing-mode">
            <button v-if="collapsed && !focused" ref="showCatalogButton" type="button" class="expand-catalog"
              aria-controls="record-catalog" :aria-expanded="false" @click="toggleCatalog"><PanelLeftOpen :size="15" />展开目录</button>
            <button ref="focusButton" type="button" class="focus-toggle" :aria-pressed="focused" @click="toggleFocus">
              <component :is="focused ? Minimize2 : Maximize2" :size="15" />{{focused ? '退出专注' : '专注书写'}}
            </button>
          </div>
        </template>
      </component></RouterView>
    </div>
  </section>
</template>
<style scoped>
.draft-row { display:flex; align-items:center; gap:9px; min-width:0; padding:11px 12px; margin:3px 0 11px; border-radius:10px; color:var(--accent-deep); background:var(--accent-soft); border-inline-start:3px solid var(--accent); }
.draft-row strong { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:14px; }
.draft-row span { font-size:12px; }
.create-event,.writing-mode,.writing-mode button { display:flex;align-items:center;gap:7px;font:var(--type-meta); }
.create-event { min-height:36px; padding:0 10px; border-radius:12px; color:var(--mark-event);white-space:nowrap; }
.create-event:hover { background:var(--accent-soft); }
@media(max-width:720px){.writing-mode .expand-catalog { display:none }}
@property --library-scroll-thumb {
  syntax: '<color>';
  inherits: true;
  initial-value: transparent;
}
.library { display:grid; grid-template-columns:clamp(290px,29%,380px) minmax(0,1fr); align-items:start; gap:clamp(18px,2.2vw,34px); }
/* 宽屏保留左右留白，目录和正文按同一比例伸缩。 */
@media(min-width:1280px) {
  .library:not(.collapsed, .book, .editing) {
    grid-template-columns:28.1% minmax(0,1fr);
    gap:min(2vw, 34px);
  }
}
.library.collapsed { grid-template-columns:minmax(0,1fr); }
.collapsed .catalog { display:none; }
.catalog { min-width:0; position:sticky; top:calc(var(--header-height) + 16px); max-height:max(320px,calc(var(--page-height) - var(--header-height) - 116px)); overflow:auto; scrollbar-width:thin; border:1px solid var(--line); border-radius:16px; background:var(--sheet); box-shadow:var(--shadow-card); padding:16px; }
.catalog-heading,.tools,.pages,.sheet-nav { display:flex; align-items:center; gap:10px; }
.catalog-heading,.tools,.pages,.sheet-nav { justify-content:space-between; }
.catalog-heading { flex-wrap:wrap; align-items:flex-end; margin-bottom:12px; }
.catalog-eyebrow { display:block; margin-bottom:5px; color:var(--warm); font:600 9px/1.4 var(--font-sans); letter-spacing:.16em; }
h1 { font:600 24px/1.25 var(--font-serif); letter-spacing:-.04em; }
button,summary { border:0; background:transparent; font:inherit; color:var(--accent-deep); cursor:pointer; padding:6px; }
button:disabled { opacity:.5; }
.tools { container-type:inline-size; flex-wrap:wrap; font-size:13px; color:var(--muted); margin:10px 0; }
.pages {
  display: grid;
  grid-template-columns: minmax(max-content,1fr) auto minmax(max-content,1fr);
  gap: 6px;
  margin: 8px 0 0;
  padding-top: 4px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font: var(--type-meta);
}
.pages button { min-height:34px; padding: 4px 6px; border-radius: 7px; }
.pages button:first-child { justify-self: start; }
.pages button:last-child { justify-self: end; }
.pages button:is(:hover, :focus-visible):enabled { background: var(--accent-soft); }
.batch-number { white-space: nowrap; font-variant-numeric: tabular-nums; }
.batch-number b { color: var(--ink); }
.type-field { display:flex; align-items:center; gap:8px; }
.type-field .el-select { width:112px; }
@container (max-width:355px) {
  .type-field label { display:none; }
  .type-field .el-select { width:104px; }
  .organize :deep(.popover-trigger) { padding-inline:4px; }
}
@container (max-width:289px) {
  .tool-suffix { display:none; }
}
@media (max-width:720px) {
  .tools { gap:4px; }
}
.library:not(.book) .tools { gap:4px; }
.organize :deep(.popover-trigger) { border:0; background:transparent; color:var(--accent-deep); }
.organize :deep(.popover-trigger:is(:hover,[aria-expanded=true])) { background:var(--accent-soft); }
.menu-caret { display:inline-block; margin-inline-start:3px; }
.organize :deep([aria-expanded=true]) .menu-caret { transform:rotate(180deg); }
.tools nav { display:grid; gap:10px 16px; grid-template-columns:repeat(auto-fit,minmax(min(100%,10em),1fr)); }
.tools nav h3 { color:var(--muted); font:var(--type-meta); padding:2px 9px; }
.tools nav section { display:grid; align-content:start; }
.tools nav .trash-link { grid-column:1/-1; border-top:1px solid var(--line); border-radius:0; color:var(--muted); }
@media(max-width:560px) { .tools nav { grid-template-columns:1fr; } }
.tools nav :is(a,button) { background:none; border:0; display:flex; align-items:center; gap:10px; min-height:44px; padding:6px 9px; border-radius:7px; color:var(--ink); font:500 14px/1.5 var(--font-sans); }
.option-symbol { display:grid; place-items:center; width:25px; height:25px; border-radius:6px; background:var(--bg-soft); color:var(--accent-deep); }
.tools nav :is(a,button):is(:hover,:focus-visible) { background:var(--bg-soft); color:var(--accent-deep); }
.month { border-top:1px solid var(--line); padding:4px 0; }
.month:first-child { border-top:0; }
.month h2 { margin:0; }
.month-toggle { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:34px; color:var(--ink-2); font:600 12.5px var(--font-sans); }
.chevron { font:20px/1 var(--font-sans); }
[aria-expanded=true] .chevron { transform:rotate(90deg); }
.row { display:grid; width:100%; grid-template-columns:28px minmax(0,1fr); gap:8px; align-items:baseline; padding:7px 10px; border:1px solid transparent; text-align:left; color:var(--ink); }
.month-toggle:hover { background:var(--bg-soft); }
.row > span { min-width:0; }
.row b,.row small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.row b { margin-bottom:2px; font:580 14px/1.45 var(--font-sans); }
.row time { color:var(--warm); font:500 17px/1.3 var(--font-numeral); }
.row small { display:flex; align-items:center; gap:4px; color:var(--muted); font-size:12px; line-height:1.4; }
.row-snippet { min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.row em { color:var(--accent-deep); font:12px var(--font-sans); }
.empty { display:grid; justify-items:center; padding:16px 0; }
.empty :deep(.collection-empty) { padding-block:30px 18px; }
.sheet { width:100%; min-width:0; max-width:940px; margin:0 auto; }
.library-welcome { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:clamp(320px,52dvh,480px); padding:clamp(30px,6vw,72px); border:1px solid var(--line); border-radius:24px; background:var(--sheet); box-shadow:var(--shadow-card); text-align:center; }
.library-welcome svg { width:104px; margin-bottom:24px; color:var(--accent); opacity:.72; }
.library-welcome > span { color:var(--warm); font:600 9px/1.5 var(--font-sans); letter-spacing:.18em; }
.library-welcome h2 { margin:10px 0 14px; font:600 clamp(30px,4vw,42px)/1.25 var(--font-serif); letter-spacing:-.04em; }
.library-welcome p { max-width:32em; margin-bottom:26px; color:var(--muted); font:400 15px/1.9 var(--font-sans); text-wrap:balance; }
.sheet-nav { padding-bottom:10px; margin-bottom:12px; border-bottom:1px solid var(--line); font-size:13px; }
.catalog-calendar { display:grid; place-items:center; width:36px; height:36px; margin-left:auto; border-radius:9px; color:var(--ink-2); }
.catalog-calendar:hover, .catalog-calendar:focus-visible { color:var(--accent-deep); background:var(--accent-soft); }
.catalog-calendar + .catalog-fold { margin-left:0; }
@media(pointer:coarse) { .catalog-calendar { width:44px; height:44px; } }
.catalog-fold { display:grid; place-items:center; width:36px; height:36px; border-radius:6px; color:var(--muted); margin-left:auto; }
.catalog-fold:hover { background:var(--bg-soft); }
.sheet-nav.catalog-open,.mobile-back { display:none; }
@media (min-width:721px) and (min-height:460px) {
  .library { flex:1; min-height:0; grid-template-rows:minmax(0,1fr); }
  .catalog, .sheet { display:flex; flex-direction:column; min-height:0; max-height:100%; }
  .catalog { position:static; overflow:visible; }
  .catalog-controls > *, .catalog > .pages, .sheet-nav { flex:none; }
  .catalog-records, .sheet :deep(.library-reading) {
    min-height:0;
    overflow:auto;
    overscroll-behavior-y:contain;
    scrollbar-gutter:stable;
  }
  .catalog-records {
    container-type: scroll-state;
    scroll-padding-block: 42px 18px;
    overflow-x: hidden;
    padding-right: 4px;
  }
  @container scroll-state(scrollable: bottom) {
    .catalog-records:not(.index-scroll)::after {
      content: '';
      display: block;
      position: sticky;
      bottom: 0;
      height: 16px;
      margin-top: -16px;
      pointer-events: none;
      background: linear-gradient(transparent, var(--paper-stock));
    }
  }
  .library :deep(.library-scroll) {
    --library-scroll-thumb: transparent;
  }
  @media (prefers-reduced-motion: no-preference) {
    :root:not(.reduce-motion) .library :deep(.library-scroll) {
      transition: --library-scroll-thumb .24s ease;
    }
  }
  .library :deep(.library-scroll.scrolling) {
    --library-scroll-thumb: color-mix(in srgb, var(--line-strong) 78%, transparent);
  }
  @media (forced-colors: active) {
    .library :deep(.library-scroll) { --library-scroll-thumb: ButtonText; }
  }
  /* 透明边框保留拖动范围，悬停时只加粗可见部分，不改变正文宽度。 */
  .library :deep(.library-scroll::-webkit-scrollbar) { width: 10px; }
  .library :deep(.library-reading::-webkit-scrollbar-track) { margin-block: 22px; }
  .library :deep(.library-scroll::-webkit-scrollbar-thumb) {
    border: 3px solid transparent;
    border-radius: 10px;
    background: var(--library-scroll-thumb) padding-box;
  }
  .library :deep(.library-scroll::-webkit-scrollbar-thumb:hover) {
    border-width: 2px;
    background-color: var(--line-strong);
  }
  @supports not selector(::-webkit-scrollbar) {
    .library :deep(.library-scroll) {
      scrollbar-width: thin;
      scrollbar-color: var(--library-scroll-thumb) transparent;
    }
  }
  .month h2 { position:sticky; top:0; z-index:1; background:var(--sheet); }
  .sheet { align-self:stretch; }
  /* 左右纸页共用网格行，编辑页仅正文滚动。 */
  .editing .sheet {
    --inset:clamp(24px,3.5vw,56px);
    max-width:940px;
    background:var(--paper-background);
    border:1px solid var(--line);
    border-radius:16px;
    box-shadow:var(--paper-shadow),var(--shadow-card);
    overflow:clip;
  }
  .editing .sheet :deep(.scroll-page) {
    flex:1; width:100%; max-width:none; min-height:0;
    margin:0; padding:0; overflow:hidden; display:flex; flex-direction:column;
  }
  .editing .sheet :deep(.editor-nav) {
    flex:none; min-height:0; padding:18px calc(var(--inset) - 8px) 4px;
    margin:0; gap:12px; align-items:center; justify-content:space-between;
  }
  .editing .sheet :deep(.editor-nav button) {
    font:var(--type-meta); color:var(--muted); min-height:36px; padding:4px 8px;
    border-radius:8px; background:none; border:0;
  }
  .editing .sheet :deep(.editor-nav button:hover) {background:var(--accent-soft);color:var(--accent-deep)}
  @media(max-height:620px) {
    .editing .sheet :deep(.editor-nav) {padding-top:12px}
    .editing .sheet :deep(.diary-heading), .editing .sheet :deep(.event-meta) {min-height:36px}
  }
  .editing .sheet :deep(.event-body) {display:contents}
  .library.editing .sheet :deep(form:is(.diary-form,.event-form)) {
    display:flex; flex-direction:column; min-height:0; flex:1; max-width:none; gap:0;
    padding:0; margin:0; background:none; border:0; box-shadow:none; overflow:hidden;
  }
  .editing .sheet :deep(.manuscript-content) {
    display:block; flex:1; min-height:0; overflow:auto; overscroll-behavior:contain;
    padding:6px calc(var(--inset) - 10px) 10px var(--inset);
    scrollbar-gutter:stable; scroll-padding-block:12px;
  }
  .editing .sheet :deep(.manuscript-content::-webkit-scrollbar-track) { margin-block:8px; }
  .editing .sheet :deep(.manuscript-content::-webkit-scrollbar-thumb:hover) {
    background-color:var(--line-strong);
  }
  .library.editing .sheet :deep(form :is(.form-actions,.editor-actions)) {
    flex:none; position:static; margin:0 var(--inset); background:none; backdrop-filter:none;
    padding:9px 0 12px; border-top:1px solid var(--line);
  }
  .editing .sheet :deep(.save-notice) { max-height:36%; overflow:auto; margin:0 var(--inset); }
}
@media (max-height:619px) {
  .catalog { position:static; max-height:none; overflow:visible; }
}
@media(max-width:720px) {
  .library,.library.collapsed { display:block; }
  .catalog,.collapsed .catalog { display:block; position:static; max-height:none; overflow:visible; }
  .sheet,.detail .catalog,.sheet-nav .desktop-only { display:none; }
  .detail .sheet,.mobile-back { display:block; }
  .sheet-nav.catalog-open { display:flex; }
  .expand-catalog { display:none; }
  .catalog-fold { display:none; }
  .row { padding:10px 8px; }
  .row time { font-size:18px; }
}
.catalog { border-radius:var(--radius-card); padding:clamp(14px,1.5vw,22px); }
.month-toggle { color:var(--warm); font-size:14px; letter-spacing:.05em; }
.catalog .row { align-items:center; gap:12px; }
.catalog .row time { font-size:19px; }
.no-match { overflow-wrap:anywhere; }
.no-match svg { width:36px; margin-bottom:8px; }
.no-match h2 { font-size:clamp(21px,2vw,28px); }
@media(min-width:721px) {
  .library:not(.editing) .catalog-heading { align-items:center; }
  .catalog-heading h1 { font-size:19px; }
  .catalog-heading .primary-link, .sheet-nav .primary-link { display:none; }
  .library.unmatched:not(.editing) { align-items:stretch; flex:none; grid-template-rows:auto; }
  .unmatched .no-match { flex:1; min-height:clamp(345px,48dvh,460px); }
  .unmatched:not(.editing) .catalog-reset { display:none; }
  .unmatched .empty { overflow-wrap:anywhere; }
  .library .catalog { align-self:stretch; }
  .catalog-records { flex:1; }
  .sheet :deep(.library-reading) { flex:1; }
  .expand-catalog { padding:0 6px; min-height:40px; font:var(--type-meta); color:var(--accent-deep); }
  .expand-catalog:hover { color:var(--ink); }
  .editing .sheet { container-type:inline-size; }
  @container (width < 620px) {
    .editing .sheet :deep(.scroll-page) { --inset:22px; }
    .editing .sheet :deep(.editor-nav) {padding:13px 14px 0;}
    .sheet :deep(.stage-field) { width:100%; }
  }

}
@media(max-width:720px) {
  .catalog-heading h1 { font-size:22px; }
  .empty { overflow-wrap:anywhere; }
}

/* 首次使用保留整理入口，收起还没有内容的搜索、筛选和目录。 */
.library.firstPage {
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:8px;
  overflow:auto;
}
.library.firstPage .catalog {
  position:static;
  display:block;
  align-self:stretch;
  border:none;
  padding:0;
  box-shadow:none;
  background:none;
  overflow:visible;
}
.firstPage .catalog-controls > :not(.tools), .firstPage .catalog-records, .firstPage .catalog :deep(.resource-state), .firstPage .type-field, .firstPage .sheet-nav { display:none; }
.firstPage .tools { margin:0; justify-content:flex-end; }
.library.firstPage .sheet { display:block; max-width:680px; }
.firstPage .library-welcome { padding:clamp(20px,3vw,36px); min-height:0; }
@media(min-width:721px) {
  .unmatched:not(.editing) .catalog-records .empty { padding-top:36px; }
  .unmatched:not(.editing) .catalog-records .empty :deep(.collection-empty) { display:none; }
  .unmatched:not(.editing) .catalog-records .empty::before { content:'没有匹配的记录'; color:var(--muted); font:var(--type-meta); }
}

.mobile-mode { display:none; }
.search-all { margin-top:12px; color:var(--accent-deep); }
@media(pointer:coarse) {
  .pages button, .month-toggle, .organize :deep(.popover-trigger) { min-height:44px; }
  .search-all { display:inline-flex; align-items:center; min-height:44px; }
}
.catalog-body, .catalog-controls { display:contents; }
.library.book {
  display:grid;
  grid-template-columns:minmax(0,1fr);
  grid-template-rows:subgrid;
  grid-row:1 / 3;
  gap:0;
  align-items:stretch;
}
.library.book .catalog { display:contents; }
.catalog-paper .catalog-heading { align-items:center; margin-bottom:14px; }
.catalog-paper .catalog-heading h1 { font:600 clamp(21px,2vw,28px)/1.35 var(--font-serif); }
.all-months { color:var(--accent-deep); font:var(--type-meta); padding-inline:6px; }
.catalog-paper .catalog-calendar { display:flex; align-items:center; gap:6px; width:auto; padding-inline:10px; border:1px solid var(--line); }
.catalog-paper .catalog-calendar svg { flex:none; }
.calendar-label { white-space:nowrap; font:var(--type-meta); }
.book .index-pager { grid-row:2; }
.book .empty { overflow-wrap:anywhere; }
.chapter-menu :deep(.popover-trigger) { padding-inline:8px; color:var(--accent-deep); font:var(--type-meta); }
@media(min-width:900px) {
  .index-tools { display:flex; align-items:center; gap:clamp(6px,1vw,16px); max-width:920px; margin:auto; }
  .index-tools .catalog-heading { display:contents; }
  .index-tools h1, .index-tools .primary-link, .index-tools .type-field label { display:none; }
  .index-tools .lookup { order:-1; flex:1; min-width:0; }
  .index-tools .tools { flex:none; width:304px; margin:0; flex-wrap:nowrap; }
  .index-tools .catalog-calendar { display:flex; align-items:center; gap:6px; width:auto; margin:0; }
  .index-tools .type-field .el-select { width:98px; }
  .index-tools .tool-suffix { display:inline; }
}
@media(min-width:900px) and (max-width:1200px) {
  .index-tools .tools { width:213px; gap:4px; }
  .index-tools .calendar-label,.index-tools .tool-suffix { display:none; }
}
@media(max-width:380px) {
  .index-tools .catalog-heading h1 { display:none; }
}
.catalog-paper .index-scroll { overflow:clip; padding:0; scrollbar-gutter:auto; }
.catalog-paper .index-scroll:has(.blank-page) { overflow:auto; container:blank-leaf / size; }
.index-scroll > .blank-page { flex:1; min-height:0; }
.catalog-paper :deep(.resource-state) { align-self:center; border:none; }
@media(max-width:899px) {
  .catalog-paper .catalog-heading { margin-bottom:6px; }
  .catalog-paper .tools { margin:4px 0; }
  .catalog-paper .index-scroll { border-top:1px solid var(--line); }
}
@media(max-width:720px) {
  .library .mobile-mode { display:inline-flex; }
  .catalog-heading { align-items:center; flex-wrap:wrap; gap:6px; }
  .catalog-heading h1, .catalog-paper .catalog-heading h1 { font-size:19px; }
  .all-months { order:3; }
  .catalog-heading .mobile-mode { order:3; margin-left:auto; }
  .catalog-heading .primary-link { padding:6px 9px; }
  .catalog-calendar { margin-left:0; order:1; }
  .calendar-label { display:none; }
  .catalog-paper .catalog-calendar { width:36px; padding-inline:8px; justify-content:center; }
  .catalog-heading .primary-link { order:2; }
}
@media(max-width:720px) and (pointer:coarse) { .catalog-paper .catalog-calendar { width:44px; } }
@media(max-width:380px) {
  .catalog-heading .mobile-mode { order:0; }
  .catalog-heading .primary-link { margin-left:auto; }
  .library:not(.book) .catalog-heading::after { content:''; flex-basis:100%; height:0; order:0; }
}
</style>
