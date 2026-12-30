<script setup lang="ts">

import type { DiaryFormInitialValues, DiaryFormSubmission } from '../types/diary-form'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/shared/api/http'
import DraftTextRecovery from '@/shared/components/DraftTextRecovery.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import { PATHS } from '@/shared/constants/paths'
import { listOrigin } from '@/shared/composables/useListVisit'
import { useResource } from '@/shared/composables/useResource'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'
import { useAuthStore } from '@/stores/auth'
import { usePreviewStore } from '@/stores/preview'
import { useTimelineStore } from '@/modules/timeline/stores/timeline'
import { fetchDayDetail } from '@/modules/timeline/api/timeline.api'
import { todayKey, validDateKey } from '@/shared/utils/date'
import { confirmChange } from '@/shared/composables/confirmChange'
import { ElMessage } from 'element-plus'
import { draftKey, forgetDraft, readDraft, type WrittenFields } from '../draft'
import { useDiaryCreation } from '../useDiaryCreation'
import DiarySavedMark from '../components/DiarySavedMark.vue'
import DiaryForm from '../components/DiaryForm.vue'
import { diaryApi, isDiaryVersionConflict, type DiarySaveRequest } from '../api/diary.api'

const props = defineProps<{ inlineId?: string; spread?: boolean }>()
const emit = defineEmits<{ ready: []; close: []; saved: [entry: { type: 'diary'; id: string; date: string }] }>()
const route = useRoute()
const newPage = route.name === 'timeline-write'
const journeyOrigin = typeof route.query.fromYearbook === 'string' && /^\/timeline(?:\?|\/year\/|$)/.test(route.query.fromYearbook) ? route.query.fromYearbook : '/timeline'
const router = useRouter()
const auth = useAuthStore()
const preview = usePreviewStore()
const sessionGeneration = auth.generation
let active = true
const isCurrent = () => active && auth.generation === sessionGeneration
const timeline = useTimelineStore()
const isEdit = !!props.inlineId || route.params.id != null
const id = String(props.inlineId ?? route.params.id ?? '')
const draftDate=route.query.recordDate
const draftId=isEdit?'edit.'+id:'new.'+(typeof draftDate==='string'&&validDateKey(draftDate)?draftDate:'local')
const key=draftKey(String(auth.user.id),draftId)
const creation=useDiaryCreation(key)
const resumed = !isEdit ? creation.pending.value?.request : undefined
const retryNotice = '保存结果待确认，可以重试上次保存。'
const savedId = ref(id)
const back = typeof route.query.back === 'string' && /^\/(?:timeline\/day\/\d{4}-\d{2}-\d{2}(?:\/diary\/\d+)?|search)(?:\?|$)/.test(route.query.back) ? route.query.back : ''
function backToReading(date: string) {
  const path = PATHS.timelineDay(date)
  if (route.query.fromHome) return {path,query:{focusType:'diary',focusId:savedId.value,fromYearbook:journeyOrigin}}
  if (!back) return fromList || returnToCatalog()
  const target = router.resolve(back)
  if (target.name === 'search') return back
  const query = target.query
  const outside = (typeof query.types === 'string' && !query.types.split(',').includes('diary'))
    || (query.stageId && query.stageId !== submitted.value?.stageId)
  return { path, query: { ...query, focusType: 'diary', focusId: savedId.value,
    temporary: outside ? '1' : query.temporary, resumeDate: outside ? target.params.date : query.resumeDate } }
}
const fromList = !back && isEdit ? listOrigin(route.query.fromList, PATHS.diaries) : undefined
function returnToCatalog() {
  const query = { ...route.query, draft: undefined, back: undefined, fromList: undefined, recordDate: undefined }
  if (state.value !== 'saved' && state.value !== 'saved-stale') return { name: 'library', query }
  return { name: 'library', query: {
    ...query, focusDate: submitted.value?.recordDate, cursor: undefined, item: 'diary-' + savedId.value,
  } }
}
function leaveEditor() {
  if(route.query.fromHome)return router.replace(journeyOrigin)
  const target = back || fromList || returnToCatalog()
  const previous = window.history.state?.back
  if (previous === router.resolve(target).fullPath) return router.back()
  // 从目录进入时编辑器会补上当前条目和视图，取消要回到点击前的原始列表。
  if (!back && !fromList && typeof previous === 'string' && /^\/manage\/library(?:\?|$)/.test(previous)) {
    const origin = router.resolve(previous)
    if (['types', 'q', 'from', 'to', 'stageId', 'chapter', 'page'].every(k => origin.query[k] === route.query[k])) {
      return router.back()
    }
  }
  return router.replace(target)
}
const cancelling = ref(false)
const uploading = ref(false)
const editorBusy = computed(() => cancelling.value || state.value === 'saving')
async function cancel() {
  if (editorBusy.value || uploading.value) return
  if (loading.value || error.value || state.value === 'saved' || state.value === 'saved-stale') {
    if (props.inlineId) return emit('close')
    await leaveEditor()
    return
  }
  if (preview.hasDraft || creation.pending.value) {
    const prompt = creation.pending.value ? '上次保存可能已成功。放弃重试并离开？' : '放弃这次未保存的修改？'
    try {
      await confirmChange(prompt, '取消编辑', {
        confirmButtonText: creation.pending.value ? '放弃重试' : '放弃修改',
        cancelButtonText: '留在本页',
      })
    } catch { return }
  }
  if (!isCurrent() || editorBusy.value || uploading.value) return
  cancelling.value = true
  try {
    if (!isCurrent()) return
    creation.discard()
    forgetDraft(key)
    preview.discard()
    if (props.inlineId) return emit('close')
    await leaveEditor()
  } catch (cause) {
    message.value = cause instanceof Error ? cause.message : '暂时无法清除本机草稿，请重试。'
  } finally {
    cancelling.value = false
  }
}
const state = ref<'idle' | 'saving' | 'uncertain' | 'saved' | 'saved-stale'>(resumed ? 'uncertain' : 'idle')
const message = ref(resumed ? retryNotice : '')
const submitted = ref<DiarySaveRequest | undefined>(resumed)
const checking = ref(false)
const recoverableDraft = ref<WrittenFields>()
const versionConflict = ref(false)
const locked = computed(() => ['uncertain', 'saved', 'saved-stale'].includes(state.value))
const { data: initial, loading, error, retry } = useResource<DiaryFormInitialValues>(async () => {
  const local = readDraft(key)
  recoverableDraft.value=local
  if (isEdit) {
    const diary = await diaryApi.get(id)
    return { ...diary, stageId: diary.stageId ?? '', mediaIds: [...diary.mediaIds] }
  }
  if (resumed) return { ...resumed, stageId: resumed.stageId ?? '', mediaIds: resumed.mediaIds ?? [] }
  const from = route.query.recordDate
  const stage = route.query.stageId
  return { title: '', content: '', recordDate: typeof from === 'string' && validDateKey(from) ? from : todayKey(),
    stageId: typeof stage === 'string' && /^[1-9]\d{0,18}$/.test(stage) ? stage : '', mediaIds: [] }
})

// 读取草稿和原文时保留书页，避免正文先缩成一行加载提示。
watch(loading, busy => { if (props.inlineId && !busy) emit('ready') })

useUnsavedGuard(() => auth.isLoggedIn && (
  state.value === 'saving' || uploading.value || preview.hasDraft
), '本机将保留这份草稿，确定离开编辑页吗？')
onBeforeUnmount(() => {
  active = false
  preview.discard()
})

async function refreshSavedDiaryDay() {
  if (!submitted.value || checking.value) return
  checking.value = true
  try {
    await fetchDayDetail(submitted.value.recordDate, { types: 'diary', pageSize: 1 })
    state.value = 'saved'
    message.value = '日记已保存，可以在时间线中翻到这一天。'
    return true
  } catch {
    state.value = 'saved-stale'
    message.value = '日记已保存，时间线暂时未能刷新。可以单独重试读取。'
  } finally {
    checking.value = false
  }
}

async function saveDiary(submission: DiaryFormSubmission) {
  const { request } = submission
  if (state.value !== 'idle' || editorBusy.value || !isCurrent()) return
  state.value = 'saving'
  message.value = ''
  submitted.value = request
  preview.markSaving()
  try {
    if (submission.mode === 'edit') await diaryApi.update(id, submission.request)
    else savedId.value = (await creation.create(request)).id
  } catch (cause) {
    if (!isCurrent()) return
    preview.saving = false
    if (isDiaryVersionConflict(cause)) {
      state.value = 'idle'
      versionConflict.value = true
    } else if (creation.pending.value || (cause instanceof ApiError && cause.writeUncertain)) {
      state.value = 'uncertain'
      message.value = creation.pending.value ? retryNotice : '修改结果待确认。请按原日记核对已保存版本，再决定是否继续编辑。'
    } else {
      state.value = 'idle'
      message.value = cause instanceof Error ? cause.message : '保存失败，草稿已保留。'
    }
    return
  }
  if (!isCurrent()) return
  forgetDraft(key)
  preview.commit()
  if (props.inlineId) {
    state.value = 'saved'
    emit('saved', { type: 'diary', id, date: request.recordDate })
    return
  }
  timeline.invalidateTimelineData()
  if (await refreshSavedDiaryDay() && isCurrent()) {
    ElMessage.success({ message: '日记已保存', duration: 1450 })
    await router.replace(backToReading(request.recordDate))
  }
}

function checkUncertainUpdate() {
  if (!isEdit || state.value !== 'uncertain') return
  // 改期请求可能根本没有写入。按原 ID 核对，在用户确认前不重发写请求。
  versionConflict.value = true
  state.value = 'idle'
  message.value = ''
}

function finishVersionReview() {
  versionConflict.value = false
}

function retryCreation() {
  const attempt = creation.pending.value
  if (state.value !== 'uncertain' || !attempt) return
  state.value = 'idle'
  void saveDiary({ mode: 'create', request: attempt.request })
}
</script>

<template>
  <section :data-opening="(inlineId && loading) || undefined" :class="newPage ? 'writing-page yearbook-frame' : inlineId ? 'inline-editor' : 'editor-page scroll-page'">
    <div v-if="!inlineId || error || loading" class="editor-nav">
      <button type="button" class="back-link quiet-button" :disabled="editorBusy || uploading" @click="cancel">
        {{ inlineId ? '← 返回当天' : back.startsWith('/search') ? '← 返回搜索结果' : route.query.fromHome ? '← 返回长卷' : back ? '← 返回当天' : savedId && !fromList && route.query.view === 'split' ? '← 返回阅读' : '← 返回记录' }}
      </button>
      <slot name="tools" />
    </div>

    <h1 class="editor-title">{{ isEdit ? '编辑日记' : '写下一天' }}</h1>
    <DraftTextRecovery v-if="isEdit && error" :local="recoverableDraft" />
    <div :class="newPage ? 'writing-sheet yearbook-spread' : 'editor-content'">
    <ResourceState :loading="loading" :error="error" label="正在读取日记…" @retry="retry">
      <div v-if="message" class="save-notice" :data-state="state" role="status">
        <DiarySavedMark
          v-if="state === 'saved' && submitted"
          :date="submitted.recordDate"
          :cover-id="submitted.mediaIds?.[0]"
        />
        <p>{{ message }}</p>
        <p v-if="state === 'uncertain' && creation.pending.value && !creation.stored.value">本页可重试，关闭前请先核对保存结果。</p>
        <button v-if="state === 'uncertain' && creation.pending.value" type="button" class="quiet-button" @click="retryCreation">重试上次保存</button>
        <button v-if="state === 'uncertain' && isEdit" type="button" class="quiet-button" @click="checkUncertainUpdate">核对原日记</button>
        <div v-if="submitted && locked" class="notice-actions">
          <button v-if="state === 'saved-stale'" type="button" class="quiet-button" :disabled="checking" @click="refreshSavedDiaryDay">刷新时间线</button>
          <RouterLink class="quiet-button" :to="'/timeline/day/' + submitted.recordDate">{{ state === 'uncertain' ? '核对当日记录' : '查看这一天' }}</RouterLink>
          <RouterLink v-if="state !== 'uncertain'" class="quiet-button" :to="{path:'/timeline',query:{center:submitted.recordDate,scale:'55'}}">在年鉴中查看</RouterLink>
          <RouterLink v-if="state !== 'uncertain'" class="primary-link" :to="backToReading(submitted.recordDate)">返回阅读</RouterLink>
        </div>
      </div>
      <DiaryForm :inline="!!inlineId || newPage" :spread="spread || newPage" :class="{ 'scroll-content': !inlineId && !newPage }" v-if="initial && state !== 'saved'" :draft-key="key" :initial="initial" :mode="isEdit ? 'edit' : 'create'"
        :submitting="state === 'saving'" :locked="locked || cancelling " :uncertain="state === 'uncertain'" :version-conflict="versionConflict"
        @uploading="uploading = $event"
        @reviewed-version="finishVersionReview" @submit="saveDiary" @cancel="cancel" />
    </ResourceState>
    </div>
  </section>
</template>

<style scoped>
.editor-content{display:contents}
.writing-page.yearbook-frame{grid-template-rows:48px minmax(0,1fr);padding-block:8px clamp(14px,3vh,38px);align-self:stretch}
.writing-page .editor-nav{margin:0;align-self:center}
.writing-page .editor-title{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
.writing-sheet{--gutter:clamp(66px,8vw,124px);--stack-right:9px;min-height:0;overflow:auto;padding:clamp(20px,4vh,48px) clamp(30px,5vw,88px) 0;container-type:size}
.writing-sheet :deep(.diary-form){min-height:100%;background:none;box-shadow:none;border:0;padding:0}
@media(max-width:899px){.writing-sheet{padding:20px 26px 0}}

.inline-editor { display:flex; flex-direction:column; min-width:0; padding:18px 0 30px; }
.inline-editor[data-opening] { position:absolute; inset:0 0 auto auto; z-index:2; background:var(--surface); border-radius:10px;
  animation:show-loading .1s .3s backwards;
}
@keyframes show-loading { from { opacity:0; } to { opacity:1; } }
@media(min-width:900px) {
  .inline-editor { padding:10px 0 12px; }
}
.inline-editor :deep(.diary-form) { padding:0; border:none; box-shadow:none; background:none; }
.editor-page { max-width:860px; margin:0 auto; padding-top:0; }
.editor-title { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
.back-link { background:none; border:0; padding-inline:0; align-self:flex-start; margin-bottom:12px; color:var(--accent-deep); }
.save-notice { padding: 12px 15px; margin-bottom: 12px; background: var(--accent-soft); border: 1px solid var(--line-strong); border-radius: var(--radius); }
.save-notice[data-state="uncertain"], .save-notice[data-state="idle"] { color: var(--warning); background: var(--surface); }
.notice-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.save-notice[data-state="saved"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: clamp(8px, 5vh, 48px) auto;
  padding: clamp(20px, 5vw, 48px) 16px;
  width: min(100%, 620px);
  text-align: center;
  background: var(--surface);
  border-color: var(--line);
  box-shadow: var(--shadow-card);
}
.save-notice[data-state="saved"] p { margin: 0; text-wrap: balance; }
.save-notice[data-state="saved"] .notice-actions { justify-content: center; }
.editor-nav {
  display:flex; align-items:center; gap:8px; min-height:var(--editor-tools,56px); padding-bottom:10px;
}
.editor-nav .back-link { margin:0 auto 0 0; align-self:center; }

@media(max-width:720px) {
  .editor-nav { justify-content:space-between; flex-wrap:wrap; gap:4px; }
  .editor-nav .back-link { margin:0; }
  .editor-nav button { min-height:44px; white-space:normal; }
  .editor-page :deep(textarea) { scroll-margin-bottom:104px; }
}
</style>
