<script setup lang="ts">
import { vaultStatus } from '@/local/session'
import ReviewPhoto from '../components/review/ReviewPhoto.vue'
import {preferences} from '@/local/session'
import { useRoute, useRouter } from 'vue-router'
import { onMounted, computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { YearHighlight } from '@/shared/types/entities'
import ReviewNavigation from '../components/review/ReviewNavigation.vue'
import ReviewPeriodPicker from '../components/review/ReviewPeriodPicker.vue'
import ReviewCalendar from '../components/ReviewCalendar.vue'
import { useReadingModes } from '@/modules/yearbook/readingModes'
import { useReviewScroll } from '../composables/useReviewScroll'
import { periodRecordSearch } from '../utils/reviewPeriod'
import YearHighlightEditor from '../components/review/YearHighlightEditor.vue'
import YearHighlightList from '../components/review/YearHighlightList.vue'
import ReviewSheet from '../components/review/ReviewSheet.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import AppImage from '@/shared/components/AppImage.vue'
import { useResource } from '@/shared/composables/useResource'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'
import { useTimelineStore } from '../stores/timeline'
import { isReviewVersionConflict } from '../api/timeline.api'
import { yearProfileApi, type YearProfileForEditing } from '../api/yearProfile.api'
import { useReviewPeriod } from '../composables/useReviewPeriod'
import { mediaThumbnailUrl } from '@/shared/utils/media'
import { confirmChange } from '@/shared/composables/confirmChange'
import { Trash2 } from 'lucide-vue-next'
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'

const { data, error, loading, retry } = useResource(yearProfileApi.list)
const auth = useAuthStore()
const highlightsAvailable = computed(() => auth.user != null && !auth.user.trial)
const timeline = useTimelineStore()
const { year, query, selectPeriod } = useReviewPeriod('year', confirmYearChange)
const savedYears = computed(() => new Set(data.value?.map(row => row.year) ?? []))
async function confirmYearChange() {
  if (busy.value || uploading.value) return false
  if (!hasUnsavedChanges()) return true
  try {
    await confirmChange('切换年份会放弃本年尚未保存的修改。', '切换年份',
      { confirmButtonText: '放弃并切换', cancelButtonText: '继续编辑' })
    preferences.removeItem(draftKey())
    return true
  } catch { return false }
}
const title = ref('')
const summary = ref('')
const cover = ref<string[]>([])
const highlights = ref<YearHighlight[]>([])
const busy = ref(false)
const uploading = ref(false)
const notice = ref('')
function toTop() { document.querySelector('.review-period')?.scrollIntoView({ block:'nearest' }) }
const editing = ref(false)
useReviewScroll(editing, () => String(year.value))
const expectedVersion = ref(0)
const editingBaseline = ref<YearProfileForEditing>()
const latest = ref<YearProfileForEditing>()
const needsReview = ref(false)
const saveError = ref('')
const currentProfile = computed(() => data.value?.find(row => row.year === year.value))
const reading = useReadingModes()
const hasReview = computed(() => !!(currentProfile.value?.title || currentProfile.value?.summary
  || currentProfile.value?.coverMediaId || currentProfile.value?.highlights?.length))
const relatedRecords = computed(() => periodRecordSearch(year.value))
const lastPhoto=ref('')
const direction=ref(0)
function pickPeriod(value:string){
  direction.value=0
  selectPeriod(value)
}
const coverUrl = computed(() => currentProfile.value?.coverMediaId ? mediaThumbnailUrl(currentProfile.value.coverMediaId, 'medium') : '')
const highlightKeys = (items: YearHighlight[] = []) => items.map(({ type, id }) => `${type}:${id}`).join(',')
function shiftYear(delta: number) {
  direction.value=delta
  const next = year.value + delta
  if (next < 1000 || next > 9999) return
  selectPeriod(next + '-' + query.value.month)
}
function hasUnsavedChanges() {
  const original = editingBaseline.value
  return editing.value && (title.value !== (original?.title ?? '') || summary.value !== (original?.summary ?? '')
    || cover.value[0] !== (original?.coverMediaId ?? undefined)
    || highlightKeys(highlights.value) !== highlightKeys(original?.highlights))
}
const nonempty = computed(() => !!(title.value.trim() || summary.value.trim() || cover.value.length || highlights.value.length))
const canSave = computed(() => nonempty.value && hasUnsavedChanges() && !!data.value && !error.value && !loading.value
  && !busy.value && !uploading.value && !needsReview.value && isSelectedYearValid())
const confirmDiscard = useUnsavedGuard(() => uploading.value || busy.value || hasUnsavedChanges())

const draftKey=()=> 'reviewDraft.year.'+year.value
watch([title,summary,cover,highlights],()=>{
  if(!editing.value||busy.value)return
  if(!hasUnsavedChanges())return preferences.removeItem(draftKey())
  preferences.setItem(draftKey(),JSON.stringify({title:title.value,summary:summary.value,cover:cover.value,highlights:highlights.value,version:expectedVersion.value}))
},{deep:true,flush:'sync'})
const route=useRoute(), router=useRouter()
const origin=typeof route.query.fromYearbook==='string' && /^\/timeline(?:\?|\/year\/|$)/.test(route.query.fromYearbook) ? route.query.fromYearbook : ''
onMounted(()=>{if (origin && route.query.edit==='1') void beginEditing()})
async function cancelEditing() {
  if (!busy.value && !uploading.value && await confirmDiscard()){preferences.removeItem(draftKey());editing.value=false;if(origin)await router.replace(origin)}
}
const isSelectedYearValid = () => Number.isInteger(year.value) && year.value >= 1000 && year.value <= 9999
watch(year, () => {
  notice.value = ''
  editing.value = false
})

async function beginEditing() {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  saveError.value = ''
  needsReview.value = false
  latest.value = undefined
  try {
    const profile = await yearProfileApi.read(year.value)
    editingBaseline.value = profile
    expectedVersion.value = profile.version ?? 0
    title.value = profile.title ?? ''
    summary.value = profile.summary ?? ''
    cover.value = profile.coverMediaId ? [profile.coverMediaId] : []
    highlights.value = [...(profile.highlights ?? [])]
    const draft=JSON.parse(preferences.getItem(draftKey())||'null')
    if(draft?.version===expectedVersion.value){
      title.value=draft.title;summary.value=draft.summary;cover.value=draft.cover;highlights.value=draft.highlights
    }
    editing.value = true
  } catch (cause) {
    notice.value = cause instanceof Error ? cause.message : '暂时无法读取年度回顾。'
  } finally {
    busy.value = false
  }
}

async function readLatest() {
  const selected = year.value
  const baseline = editingBaseline.value
  try {
    const current = await yearProfileApi.read(selected)
    if (selected === year.value && baseline === editingBaseline.value && needsReview.value) latest.value = current
  } catch {
    if (selected === year.value && baseline === editingBaseline.value && needsReview.value) {
      saveError.value = '暂时无法读取最新年度回顾，当前输入仍保留。'
    }
  }
}

function acceptLatestVersion() {
  if (!latest.value) return
  expectedVersion.value = latest.value.version ?? 0
  latest.value = undefined
  needsReview.value = false
  saveError.value = ''
}

async function saveYearProfile() {
  if (!data.value || !canSave.value) return
  busy.value = true
  notice.value = ''
  saveError.value = ''
  try {
    const saved = await yearProfileApi.save(year.value, {
      title: title.value.trim() || null, summary: summary.value.trim() || null, coverMediaId: cover.value[0] ?? null,
      expectedVersion: expectedVersion.value,
      highlights: highlightsAvailable.value ? highlights.value.map(({ type, id }) => ({ type, id })) : undefined,
    })
    data.value = [...data.value.filter(row => row.year !== saved.year), saved]
    preferences.removeItem(draftKey())
    notice.value = '年度回顾已保存。'
    editing.value = false
    timeline.invalidateTimelineData()
  } catch (cause) {
    saveError.value = cause instanceof Error ? cause.message : '年度回顾保存失败。'
    needsReview.value = isReviewVersionConflict(cause)
    if (needsReview.value) await readLatest()
  }
  finally { busy.value = false }
  if(!editing.value && origin) await router.replace(origin)
}

async function confirmYearProfileDeletion() {
  if (busy.value || uploading.value) return
  const selected = year.value
  const version = currentProfile.value?.version ?? 0
  try {
    await confirmChange(`删除 ${selected} 年的回顾、封面和精选？当年的各类记录会保留。`, '删除年度回顾',
      { type: 'warning', confirmButtonText: '删除回顾', confirmButtonClass: 'danger-confirm', cancelButtonText: '取消' })
  } catch { return }
  busy.value = true
  try {
    await yearProfileApi.remove(selected, version)
    preferences.removeItem('reviewDraft.year.' + selected)
    notice.value = '年度回顾已删除。'
    timeline.invalidateTimelineData()
    data.value = data.value?.filter(row => row.year !== selected)
  } catch (cause) {
    if (isReviewVersionConflict(cause)) retry()
  }
  finally { busy.value = false }
}
watch([loading,coverUrl],([waiting,photo])=>{if(!waiting&&!photo)lastPhoto.value=''})
</script>

<template>
  <section class="annual-page scroll-page" :class="{ composing: editing }">
    <header class="workspace-heading">
      <ReviewNavigation active="year" :query="query" />
      <RouterLink v-if="origin" class="timeline-link" :to="origin">返回长卷</RouterLink>
      <RouterLink v-else class="timeline-link" :to="{ path: '/timeline', query: { center: year + '-01-01', scale: '.65' } }">查看长卷 ↗</RouterLink>
      <ReviewPeriodPicker level="year" :year="year" :month="Number(query.month)" :written-years="savedYears"
      :disabled="busy || uploading" @step="shiftYear" @select="pickPeriod" />
    </header>
    <ResourceState :loading="loading" :error="error" @retry="retry">
      <article v-if="!editing" :key="year" class="review-spread workspace-panel book-paper" :class="{ compact: !reading.modes.library }">
        <ReviewPhoto v-if="coverUrl" :src="coverUrl" :alt="`${year} 年封面`" :previous="lastPhoto" :direction="direction" @displayed="lastPhoto=$event" />
        <div class="review-body" :class="{ 'is-empty': !hasReview }">
          <p class="review-kicker">年度回顾</p>
          <h2 class="review-period">{{ year }} 年</h2>
          <h3 v-if="currentProfile?.title" class="review-title">{{ currentProfile.title }}</h3>
          <p v-if="currentProfile?.summary" class="review-summary">{{ currentProfile.summary }}</p>
          <section v-if="currentProfile?.highlights?.length" class="review-highlights" aria-label="年度精选">
            <h3>年度精选</h3>
            <YearHighlightList :items="currentProfile.highlights" />
          </section>
          <p v-if="!hasReview" class="review-summary">这一年，有哪些事想留在年鉴里？</p>
          <div class="review-actions">
              <button v-if="(currentProfile?.summary?.length ?? 0) > 1200" type="button" class="quiet-button" @click="toTop">回到顶部</button>
            <button v-if="!vaultStatus().guest && !hasReview" type="button" class="primary-link" :disabled="busy" @click="beginEditing">写下本年回顾</button>
            <button v-else-if="!vaultStatus().guest" type="button" class="quiet-button" :disabled="busy" @click="beginEditing">编辑回顾</button>
            <RouterLink class="quiet-button" :to="relatedRecords">翻看本年记录</RouterLink>
            <ElDropdown popper-class="action-menu" placement="bottom-end" :show-arrow="false" v-if="!vaultStatus().guest && savedYears.has(year)" trigger="click" @command="confirmYearProfileDeletion">
              <button type="button" class="workspace-action" :disabled="busy || uploading" aria-label="更多操作" title="更多回顾操作">···</button>
              <template #dropdown><ElDropdownMenu><ElDropdownItem class="delete-option"><Trash2 :size="16" aria-hidden="true" />删除这篇回顾</ElDropdownItem></ElDropdownMenu></template>
            </ElDropdown>
            <span role="status" class="review-notice">{{ notice }}</span>
          </div>
        </div>
        <ReviewCalendar v-if="!hasReview" :year="year" />
      </article>
      <ReviewSheet v-else class="annual-form workspace-panel book-paper" v-model:title="title" v-model:summary="summary" v-model:cover="cover"
        :busy="busy || uploading" :issue="saveError || (!nonempty && hasReview ? '清空不会删除已有回顾，可取消编辑还原。' : '')" @uploading="uploading = $event" @save="saveYearProfile"
        :edit="{
          level: 'year', date: year + '-01-01', title, content: summary,
          coverMediaId: cover[0], dirty: hasUnsavedChanges(),
        }">
        <section v-if="needsReview" class="review-conflict">
          <template v-if="latest">
            <h3>最新保存的年度回顾</h3>
            <strong>{{ latest.title }}</strong>
            <p>{{ latest.summary }}</p>
            <AppImage v-if="latest.coverMediaId" class="conflict-cover" :src="mediaThumbnailUrl(latest.coverMediaId)" alt="最新年度封面" />
            <YearHighlightList v-if="latest.highlights?.length" :items="latest.highlights" />
            <button type="button" class="quiet-button" @click="acceptLatestVersion">已核对，保留我的编辑</button>
          </template>
          <button v-else class="quiet-button" type="button" @click="readLatest">重新读取最新回顾</button>
        </section>
        <template #tools>
          <YearHighlightEditor v-if="highlightsAvailable" v-model="highlights" :year="year" :disabled="busy" />
        </template>
        <template #actions>
          <button type="button" class="quiet-button" :disabled="busy || uploading" @click="cancelEditing">取消</button>
          <button type="submit" class="primary-link" :disabled="!canSave">{{ busy ? '处理中…' : '保存回顾' }}</button>
        </template>
      </ReviewSheet>
    </ResourceState>
  </section>
</template>

<style scoped>
.annual-page { max-width:1020px; margin-inline:auto; }
.review-spread { display:grid; grid-template-columns:minmax(0,46%) minmax(0,1fr); gap:clamp(16px,2.6vw,28px); align-items:center; padding:clamp(18px,3vw,32px); }
.review-spread:not(:has(.review-cover,.calendar)) { grid-template-columns:minmax(0,1fr); }
.review-cover img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:14px; border:1px solid var(--line); }
.review-body { min-width:0; }
.review-kicker { margin:0 0 6px; color:var(--warm); font:600 13px/1.5 var(--font-sans); letter-spacing:.17em; }
.review-period { margin:0 0 10px; color:var(--ink); font:600 clamp(28px,3vw,40px)/1.25 var(--font-serif); letter-spacing:-.04em; }
.review-title { margin:0 0 10px; color:var(--ink); font:600 clamp(24px,2.4vw,32px)/1.5 var(--font-serif); }
.review-summary { margin:0; max-width:40em; color:var(--ink-2); font:400 var(--reading-font-size)/1.9 var(--font-sans); white-space:pre-wrap; overflow-wrap:anywhere; }
.review-highlights { margin-top:24px; padding-top:20px; border-top:1px solid var(--line); }
.review-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:18px; }
.review-notice { color:var(--accent-deep); font:var(--type-meta); }
@media (max-width:640px) { .review-spread { grid-template-columns:minmax(0,1fr); } .review-cover img { aspect-ratio:16/9; } }
.timeline-link { color:var(--accent-deep); font:var(--type-meta); padding-block:8px; }
.timeline-link:hover { text-decoration:underline; }
.review-conflict p { max-height:160px; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; }
.conflict-cover { width:105px; margin-block:8px; }
.review-body.is-empty { align-items:start; text-align:left; padding-block:clamp(8px,2vh,20px); }
.review-body.is-empty .review-actions { justify-content:start; }
.review-spread:has(.calendar) { padding:clamp(16px,3vw,44px); }
.review-spread.compact { background-image:none; box-shadow:none; }
.review-spread.compact .review-period { font:var(--type-subtitle); }
@media(min-width:761px) {
  .review-spread .calendar { border-inline-start:1px solid var(--line); padding-inline-start:clamp(14px,3vw,40px); }
}
@media(max-width:760px) {
  .review-spread:has(.calendar) { grid-template-columns:minmax(0,1fr); }
}
</style>
