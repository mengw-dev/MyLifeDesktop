<script setup lang="ts">
import { useScrollActivity } from '@/modules/library/useScrollActivity'
import RecordKind from '@/shared/components/RecordKind.vue'
import DateField from '@/shared/components/DateField.vue'
import WeatherPicker from './WeatherPicker.vue'
import RecordPreviewLink from '@/modules/timeline/components/RecordPreviewLink.vue'
import AppPopover from '@/shared/components/AppPopover.vue'
import { Images, Tag, Milestone } from 'lucide-vue-next'
import type { DiaryFormInitialValues, DiaryFormSubmission } from '../types/diary-form'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { forgetDraft, keepDraft, readDraft } from '../draft'
import LifeStageSelect from '@/modules/life-stage/components/LifeStageSelect.vue'
import { trialIllustrationUrl } from '@/shared/utils/media'
import AttachmentPicker from '@/shared/components/AttachmentPicker.vue'
import { usePreviewStore } from '@/stores/preview'
import { parseDateKey, validDateKey } from '@/shared/utils/date'
import type { Diary } from '@/shared/types/entities'
import DiaryVersionReview from './DiaryVersionReview.vue'

const props = defineProps<{
  inline?: boolean
  spread?: boolean
  draftKey: string
  mode: 'create' | 'edit'
  initial: DiaryFormInitialValues
  submitting?: boolean
  locked?: boolean
  uncertain?: boolean
  versionConflict?: boolean
}>()
const emit = defineEmits<{
  submit: [submission: DiaryFormSubmission]
  cancel: []
  uploading: [busy: boolean]
  reviewedVersion: []
}>()
const preview = usePreviewStore()
const form = reactive({tags:"", ...props.initial, mediaIds: [...props.initial.mediaIds] })
const showStage = ref(false)
const fresh = props.inline && props.mode === 'create'
const pageDate = computed(() => parseDateKey(form.recordDate))
const restored = readDraft(props.draftKey)
if (restored) Object.assign(form, restored)
const baseline = ref(props.initial)
const removeIllustration = ref(!!restored?.removeIllustration)
const illustration = computed(() => removeIllustration.value ? null : baseline.value.illustrationId ?? null)
const photoCount = computed(() => form.mediaIds.length + Number(!!illustration.value))
const photoPicker = ref<InstanceType<typeof AttachmentPicker>>()
const bodyLength = computed(() => Array.from(form.content.replace(/\s/g,'')).length)
const dayName = computed(() => pageDate.value.toLocaleDateString('zh-CN', {weekday:'long'}))
const stageOpen = ref(false)
const tagsOpen = ref(false)
const tagsInput = ref<HTMLInputElement>()
watch(tagsOpen, value => { if (value) tagsInput.value?.focus() }, { flush:'post' })
const expectedVersion = ref(restored ? restored.expectedVersion ?? null : props.initial.version ?? null)
const needsVersionReview = computed(() => props.mode === 'edit'
  && (props.versionConflict || expectedVersion.value === null || expectedVersion.value !== baseline.value.version))

function reviewVersion(latest: Diary) {
  baseline.value = { ...latest, stageId: latest.stageId ?? '' }
  expectedVersion.value = latest.version
  emit('reviewedVersion')
}
const draftNote = ref('')
import {draftState} from '@/local/session'
import {uploadMedia} from '@/shared/api/mediaUpload'
import {photoValidationError} from '@/shared/utils/media'
import { stages } from '@/local/catalog'
const stageName = computed(() => form.stageId ? stages().find(stage=>stage.id===form.stageId)?.name : '')
import { History } from 'lucide-vue-next'
import DiaryHistory from './DiaryHistory.vue'
const historyOpen = ref(false)
function useVersion(title: string, content: string) {
  if (props.locked || props.submitting) return
  form.title = title
  form.content = content
  historyOpen.value = false
}
async function dropped(event:Event) {
  if (uploading.value || props.submitting || props.locked) return
  uploading.value=true
  emit('uploading',true)
  validation.value=''
  try {
    for(const file of (event as CustomEvent<File[]>).detail){
      if(form.mediaIds.length>=50) throw Error('每篇最多 50 张照片，剩余照片请另写一篇。')
      const message=photoValidationError(file)
      if(message)throw Error(message)
      const photo=await uploadMedia(file)
      if(!form.mediaIds.includes(photo.id))form.mediaIds.push(photo.id)
    }
  }catch(error){validation.value=(error as Error).message}
  finally{uploading.value=false;emit('uploading',false)}
}
onMounted(()=>window.addEventListener('journal-attach',dropped))
onBeforeUnmount(()=>window.removeEventListener('journal-attach',dropped))
const titleInput = ref<HTMLTextAreaElement>()
const bodyInput = ref<HTMLTextAreaElement>()
// 旧浏览器无法按正文自动撑高时，仅在文字或排版宽度改变时重新量高。
let observer: ResizeObserver | undefined
function fitPaper() {
  if (CSS.supports('field-sizing', 'content')) return
  for (const field of [titleInput.value, bodyInput.value]) {
    if (!field) continue
    field.style.height = 'auto'
    field.style.height = field.scrollHeight + 'px'
  }
}
onMounted(() => {
  if (!bodyInput.value || CSS.supports('field-sizing', 'content')) return
  let width = 0
  observer = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === width) return
    width = entry.contentRect.width
    fitPaper()
  })
  observer.observe(bodyInput.value)
})
watch(() => [form.title, form.content], fitPaper, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
onMounted(() => { bodyInput.value?.focus({preventScroll:true}) })
const suggestedTitle = computed(() => Array.from(form.content.trim().split(/[。！？\n]/u)[0] || form.content.trim()).slice(0,32).join(''))
const uploading = ref(false)
const validation = ref('')

watch(() => [form.tags, form.title, form.content, form.recordDate, form.weatherCode, form.stageId, form.mediaIds.join(','), removeIllustration.value, expectedVersion.value, needsVersionReview.value], () => {
  if (props.locked || props.submitting) return
  const original = baseline.value
  const changed = form.tags !== (original.tags||"") || needsVersionReview.value || form.title !== original.title || form.content !== original.content
    || (form.weatherCode ?? null) !== (original.weatherCode ?? null)
    || form.recordDate !== original.recordDate || form.stageId !== original.stageId
    || (!!original.illustrationId && removeIllustration.value)
    || form.mediaIds.join(',') !== original.mediaIds.join(',')
  if (changed) {
    const saved = keepDraft(props.draftKey, { ...form, removeIllustration: removeIllustration.value, expectedVersion: expectedVersion.value })
    draftNote.value = saved ? (restored && form.content === restored.content ? '已恢复本机草稿' : '草稿已在本机保留') : '草稿仅在当前页面，请保存后离开'
  } else {
    forgetDraft(props.draftKey)
    draftNote.value = ''
  }
  preview.setDraft(changed ? {
    kind: 'diary', mode: props.mode, id: form.id, date: form.recordDate,
    originDate: props.mode === 'edit' ? original.recordDate : undefined,
    title: form.title, content: form.content, mediaIds: [...form.mediaIds],
  } : null)
}, { immediate: true })

function submitDiary() {
  if (props.locked || props.submitting || uploading.value || needsVersionReview.value) return
  validation.value = ''
  const title = form.title.trim() || suggestedTitle.value || '照片'
  if ((!form.content.trim() && !form.mediaIds.length && !form.title.trim()) || !validDateKey(form.recordDate)) {
    validation.value = '请写些文字或添加照片，并选择有效日期。'
    return
  }
  const request = {
    tags: form.tags,
    title, content: form.content, recordDate: form.recordDate,
    weatherCode: form.weatherCode ?? null,
    stageId: form.stageId || null, mediaIds: [...form.mediaIds],
  }
  if (props.mode === 'create') {
    emit('submit', { mode: 'create', request })
  } else if (expectedVersion.value !== null) {
    emit('submit', {
      mode: 'edit',
      request: {
        ...request, expectedVersion: expectedVersion.value,
        ...(baseline.value.illustrationId && removeIllustration.value ? { removeIllustration: true } : {}),
      },
    })
  }
}
const { scrolling, onScroll } = useScrollActivity()
</script>

<template>
  <form :class="['diary-form', { 'book-paper': !inline, inline, spread }]" @submit.prevent="submitDiary">
    <div class="manuscript-content library-scroll" :class="{ scrolling }" @scroll.passive="onScroll">
    <DiaryVersionReview v-if="needsVersionReview && initial.id" :id="initial.id" :draft-stage-id="form.stageId"
      :disabled="submitting || locked || uploading" @reviewed="reviewVersion" />
    <fieldset :disabled="submitting || locked">
      <div v-if="fresh" class="writing-date">
      <DateField v-model="form.recordDate" label="记录日期" inline :disabled="submitting || locked">
        <strong>{{ form.recordDate.slice(-2) }}</strong>
        <span>{{ pageDate.getFullYear() }} 年 {{ pageDate.getMonth()+1 }} 月<small>{{ pageDate.toLocaleDateString('zh-CN',{weekday:'long'}) }}</small></span>
      </DateField>
      </div>
      <div class="diary-heading">
        <RecordKind v-if="inline" type="diary" />
        <DateField v-else v-model="form.recordDate" label="记录日期" inline :disabled="submitting || locked">
          <span class="journal-date">{{ pageDate.getFullYear() }} 年 {{pageDate.getMonth()+1}} 月 {{pageDate.getDate()}} 日</span>
          <span class="day-name">{{dayName}}</span>
        </DateField>
        <WeatherPicker v-model="form.weatherCode" />
        <DateField v-if="inline && !fresh" v-model="form.recordDate" label="记录日期" inline :disabled="submitting || locked" />
        <RecordPreviewLink v-else-if="!inline" :history="mode==='edit' && !!form.id" @history="historyOpen=true" :edit="{
            level: 'day', type: 'diary', date: form.recordDate, originDate: baseline.id ? baseline.recordDate : undefined,
            id: baseline.id, createdAt: baseline.createdAt, title: form.title.trim() || suggestedTitle, content: form.content,
            originalWeather: baseline.weatherCode, originalCover: baseline.mediaIds[0],
            coverMediaId: form.mediaIds[0], illustrationId: illustration, weatherCode: form.weatherCode, dirty: preview.hasDraft, uncertain: props.uncertain,
          }" />
      </div>
      <textarea v-if="inline" ref="titleInput" v-model="form.title" class="writing-title" aria-label="日记标题"
        rows="1" maxlength="200" :placeholder="fresh ? '标题（选填）' : '填写日记标题'" @keydown.enter="!$event.isComposing && $event.preventDefault()" />
      <div v-else class="manuscript-title">
        <input v-model="form.title" class="writing-title" aria-label="日记标题" maxlength="200"
          :placeholder="mode === 'edit' ? '填写日记标题' : '给今天起个标题（选填）'">
      </div>
      <textarea ref="bodyInput" v-model="form.content" aria-label="正文" maxlength="100000" :rows="inline ? 1 : 6"
        placeholder="写下今天想记住的事…" />
      <div v-if="inline" class="local-meta">
        <input v-model="form.tags" maxlength="200" aria-label="标签" placeholder="＋ 标签（选填）" />
        <button v-if="mode==='edit' && form.id" class="quiet-button history-link" type="button" aria-haspopup="dialog" @click="historyOpen=true">
          <History :size="16" aria-hidden="true" />历史文字
        </button>
      </div>
    </fieldset>
    <DiaryHistory v-if="historyOpen && form.id" :id="form.id" :title="form.title" :content="form.content"
      :changed="form.title !== baseline.title || form.content !== baseline.content"
      @apply="useVersion" @close="historyOpen=false" />
    <div class="diary-extras" :class="{'empty-photos':fresh && !photoCount}">
      <div class="photo-field" v-show="inline || photoCount || removeIllustration || uploading || photoPicker?.error">
        <AttachmentPicker ref="photoPicker" v-model="form.mediaIds" replaceable :album="inline" :illustration="trialIllustrationUrl(illustration, inline ? 'medium' : 'small')"
          :disabled="submitting || locked" @remove-illustration="removeIllustration = true"
          @uploading="busy => { uploading = busy; emit('uploading', busy) }" />
        <button v-if="baseline.illustrationId && removeIllustration" type="button" class="quiet-button"
          :disabled="uploading || submitting || locked" @click="removeIllustration = false">恢复示例插图</button>
      </div>
    </div>
    <p v-if="inline && draftNote && !locked" class="kept-note" role="status">{{draftState==='error'?'草稿写入失败，请先复制正文，再检查磁盘空间和写入权限。':draftState==='pending'||draftState==='saving'?'正在保存草稿…':draftNote}}</p>
    <p v-if="validation" class="validation" role="alert">{{ validation }}</p>
    </div>
    <div class="form-actions">
      <div v-if="!inline" class="writing-tools">
        <button class="photo-tool" type="button" title="添加照片" :disabled="locked || submitting || uploading || photoCount>=50" @click="photoPicker?.choosePhoto()">
          <Images :size="17" aria-hidden="true" />照片<span v-if="photoCount">{{ photoCount }}</span>
        </button>
        <AppPopover v-model="tagsOpen" class="tag-tool" title="标签" :width="292">
          <template #trigger><Tag :size="16" aria-hidden="true" /><span>{{form.tags?.trim() || '标签'}}</span></template>
          <input ref="tagsInput" v-model="form.tags" :disabled="locked || submitting" aria-label="标签" maxlength="200" placeholder="添加标签" @keydown.enter.prevent="!$event.isComposing && (tagsOpen=false)" />
        </AppPopover>
        <AppPopover v-model="stageOpen" title="人生阶段" class="stage-tool" :width="292">
          <template #trigger><Milestone :size="17" aria-hidden="true" /><span>{{stageName || '人生阶段'}}</span></template>
          <LifeStageSelect v-model="form.stageId" :disabled="locked || submitting" @select="stageOpen=false" />
        </AppPopover>
      </div>
      <button v-else-if="fresh && !showStage && !form.stageId" class="stage-toggle quiet-button" type="button" @click="showStage = true">＋ 人生阶段</button>
      <LifeStageSelect v-else v-model="form.stageId" class="stage-field" empty-label="未关联" :disabled="submitting || locked" />
      <span v-if="!inline" class="writing-status">
        <span v-if="draftNote && !locked" role="status" :class="{critical:draftState==='error' || draftNote.includes('仅在')}">{{draftState==='error'?'未能保存草稿，请复制正文':draftState==='pending'||draftState==='saving'?'正在暂存…':draftNote}}</span>
        <span v-else>{{bodyLength}} 字</span>
      </span>
      <button type="button" class="quiet-button" :disabled="submitting || uploading" @click="emit('cancel')">取消</button>
      <button type="submit" class="primary-link" :disabled="submitting || locked || uploading || needsVersionReview">{{ submitting ? '正在保存…' : !inline && mode==='edit' ? '保存修改' : '保存日记' }}</button>
    </div>
  </form>
</template>

<style scoped>
.manuscript-content { display:contents; }
.local-meta {display:flex;align-items:center;justify-content:space-between;font-size:13px;color:var(--muted);gap:8px}
.history-link {display:inline-flex;align-items:center;gap:6px;color:var(--accent-deep);min-height:36px;padding:5px 12px}
.local-meta input {flex:1;min-width:0;padding:6px 0}

.diary-form {
  padding:clamp(20px,3.5vh,36px) clamp(26px,5vw,76px);
  border:1px solid var(--line); border-radius:var(--radius-card);
  background:var(--paper-background);
  box-shadow:var(--paper-shadow), var(--shadow-card);
}
fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
.diary-heading { display:flex; align-items:center; gap:16px; flex-wrap:wrap; }
input::placeholder,textarea::placeholder { color:var(--muted);opacity:.8 }
input, textarea { max-width:100%; border:0; padding:0; background:none; color:var(--ink); }
.inline :deep(.add-photo button) { white-space:nowrap; padding-inline:10px; }
.writing-title { width:100%; padding:10px 0 16px; border-bottom:1px solid var(--line); font:600 clamp(23px,2.4vw,30px)/1.45 var(--font-serif); }
.writing-title:focus { border-color:var(--accent); outline:0; }
textarea { display:block; width:100%; min-height:clamp(155px,25dvh,360px); margin:16px 0; resize:none; field-sizing:content; overflow-y:hidden; scroll-margin-block:96px; font:var(--type-reading); caret-color:var(--accent); }
textarea:focus { outline:0; box-shadow:none; }
textarea:focus-visible { outline:1px solid var(--line); outline-offset:6px; }
.diary-extras { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; align-items:start; }
.stage-field { width:min(228px,100%); margin-right:auto; display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
.stage-field :deep(label) { font:var(--type-meta); white-space:nowrap; }
.stage-field :deep(.el-select) { margin:0; flex:1; min-width:116px; }
.photo-field { min-width:0; }
.form-actions .quiet-button { border-color:transparent; background:none; }
.kept-note { margin-top: 10px; color: var(--muted); font-size: 12px; }
.form-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; align-items:center; }
.validation { margin-top: 10px; color: var(--danger); }
@media (max-width:620px) {
  .diary-form { padding:16px; border-radius:18px; }
  .stage-field { width:100%; }
  textarea { min-height:24dvh; }
}
.form-actions { position:sticky; bottom:0; margin:10px 0 0; border-top:1px solid var(--line); padding:14px 0 8px; z-index:1; background:color-mix(in srgb,var(--surface) 92%,transparent); backdrop-filter:blur(10px); }

.inline { display:flex; flex-direction:column; flex:1; }
.inline .diary-heading { gap:12px; min-height:44px; }
.inline .diary-heading :deep(.pick) { min-height:40px; border:0; padding:0; }
.inline .diary-heading :deep(.date-trigger) { margin-left:auto; padding:0; min-height:40px; font:var(--type-meta); }
.inline textarea { min-height:1lh; margin:0; overflow-wrap:anywhere; text-wrap:pretty; }
.inline textarea.writing-title { padding:0; border:0; margin:6px 0 18px; font:600 clamp(22px,2.15vw,30px)/1.48 var(--font-serif); }
.inline .form-actions { background:var(--leaf-color,var(--surface)); position:sticky; bottom:0; backdrop-filter:none; margin-top:auto; padding-bottom:0; }
.inline .diary-extras { margin:16px auto; width:100%; max-width:620px; --reading-photo-height:40dvh; }
@media(min-width:900px) {
  .inline textarea.writing-title { margin-bottom:12px; }
  .inline.spread { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:var(--gutter); grid-template-rows:auto auto auto auto 1fr auto; }
  .spread > *, .spread > .manuscript-content > * { grid-column:1; min-width:0; }
  .spread .form-actions { grid-row:6; }
  .spread .diary-extras { grid-column:2; grid-row:1 / 7; margin:10px 0 5px; align-self:start; --reading-photo-height:clamp(126px,26dvh,245px); }
  .spread :deep(.attached-item:only-child) { --reading-photo-height:clamp(144px,calc(100cqh - 208px),390px); }
  @container (height < 490px) {
    .inline textarea.writing-title { font-size:24px; margin-block:2px 8px; }
  }
}
@media(max-width:899px) {
  .inline .form-actions { padding-block:8px max(8px,env(safe-area-inset-bottom)); }
  .inline .diary-extras { --reading-photo-height:clamp(130px,31dvh,300px); }
}
@media(min-width:681px) and (min-height:460px) {
  :is(.paired,.single) .inline:not(.spread) .diary-extras { margin-block:6px; --reading-photo-height:clamp(108px,calc(100cqh - 370px),240px); }
  /* 单图在文字和操作栏之间伸缩，多图仍按原顺序铺开。 */
  :is(.paired,.single) .inline:not(.spread) .diary-extras:has(.attached-item:only-child) { display:flex; flex-direction:column; flex:1; align-items:stretch; max-width:840px; }
  :is(.paired,.single) .inline:not(.spread) .photo-field, :is(.paired,.single) .inline:not(.spread) :deep(.album:has(.attached-item:only-child)) {
    display:flex; flex-direction:column; flex:1; align-items:stretch; width:100%; flex-wrap:nowrap; gap:4px;
  }
  :is(.paired,.single) .inline:not(.spread) :deep(.album:has(.attached-item:only-child)) {
    flex-direction:row; min-height:106px; gap:10px;
    /* 在较宽的页面给上传按钮留出对称空间，编辑时配图仍居中。 */
    padding-inline-start:clamp(0px,100% - 340px,106px);
  }
  :is(.paired,.single) .inline:not(.spread) :deep(.album .attached-grid:has(.attached-item:only-child)) {
    flex:1; min-width:0; container-type:size; justify-items:center; align-content:center;
  }
  :is(.paired,.single) .inline:not(.spread) :deep(.attached-item:only-child) { --reading-photo-height:clamp(92px,calc(100cqh - 12px),400px); width:fit-content; max-width:100%; }
  :is(.paired,.single) .inline:not(.spread) :deep(.album:has(.attached-item:only-child) .add-photo) { flex:0 0 96px; align-self:center; justify-content:end; }
  :is(.paired,.single) .inline:not(.spread) :deep(.album:has(.attached-item:only-child) .attachment-hint) { display:none; }
  :is(.paired,.single) .inline:not(.spread) .form-actions { padding-top:5px; }
  :is(.paired,.single) .inline:not(.spread) :deep(.album:has(.attachment-error)) { flex-wrap:wrap; }
}
/* 矮窗口优先给正文、照片入口和保存行同时留位。长文继续自然增高。 */
@media(max-height:716px) {
  .diary-form:not(.inline) { padding-block:12px; }
  .diary-form:not(.inline) .writing-title { padding:5px 0 9px; }
  .diary-form:not(.inline) textarea { margin-block:10px; min-height:clamp(70px,calc(var(--page-height) - 450px),150px); }
  .diary-form:not(.inline) .form-actions { margin-top:5px; padding-block:7px 2px; }
}
.inline .writing-date :deep(.date-trigger){display:flex;gap:14px;align-items:center;color:var(--ink);padding:0;margin-bottom:8px}
.writing-date strong{color:var(--ink);font:600 clamp(46px,5vw,72px)/1 var(--font-serif)}
.writing-date span{color:var(--ink);text-align:left;font:600 16px/1.6 var(--font-serif)}
.writing-date small{display:block;color:var(--warm);font:var(--type-meta)}
.writing-date :deep(svg){color:var(--muted)}
.stage-toggle{margin-right:auto;color:var(--muted)}
.inline:has(.writing-date) .kept-note{padding-block:10px}
.inline:has(.writing-date) :deep(.album .attachment-hint){display:none}
.inline:has(.writing-date) textarea[aria-label=正文]{min-height:clamp(110px,22vh,360px);margin-bottom:14px}
.inline:has(.writing-date) textarea:focus-visible{outline:none}
.inline:has(.writing-date) .form-actions{padding-block:12px 18px;background:var(--sheet)}
.inline .local-meta input:focus-visible{outline:0;box-shadow:inset 0 -1px var(--accent)}
.inline:has(.writing-date) .local-meta input{font-size:14px}
.inline .empty-photos{align-self:center}
.empty-photos :deep(.add-photo){flex-direction:column;justify-content:center;gap:5px;min-height:120px}
.empty-photos :deep(.add-photo button){font-size:16px;padding:12px 24px}
.empty-photos :deep(.attachment-hint){display:none}
.empty-photos :deep(.add-photo)::after{content:'也可拖到这一页';color:var(--muted);font:var(--type-meta)}
@media(min-width:900px){.inline.spread:has(.writing-date) .kept-note{grid-row:5;align-self:end}}
@media(max-width:899px){
  .inline:has(.writing-date) textarea[aria-label=正文]{min-height:clamp(65px,13vh,150px);margin-bottom:7px}
  .inline:has(.writing-date) .empty-photos{margin-block:6px;max-width:none}
  .inline:has(.writing-date) .empty-photos :deep(.add-photo){flex-direction:row;justify-content:flex-start;gap:14px;min-height:42px}
  .inline:has(.writing-date) .empty-photos :deep(.add-photo button){font:var(--type-meta);padding:6px 12px}
  .inline:has(.writing-date) .form-actions{padding-block:7px 10px}
  .inline:has(.writing-date) .kept-note{padding-block:4px}
  .writing-date strong{font-size:42px}
  .inline:has(.writing-date) .diary-heading{min-height:32px}
  .inline:has(.writing-date) textarea.writing-title{margin:0 0 6px}
}
@media(max-height:600px) and (max-width:899px){
  .inline:has(.writing-date) textarea[aria-label=正文]{min-height:52px}
  .inline .writing-date :deep(.date-trigger){margin-bottom:0}
}
.diary-form:not(.inline) .form-actions { background:var(--sheet); padding-inline:4px; }
.diary-form:not(.inline) .diary-heading { gap:10px; }
.manuscript-title { position:relative; }
.manuscript-title::after { content:'✧'; position:absolute; right:7%; bottom:0; transform:translateY(50%); padding-inline:7px; color:var(--warm); background:var(--sheet); font:16px/1 var(--font-serif); pointer-events:none; }


/* 记录库共用一张书页，附件在正文后，常用工具固定在页脚。 */
.diary-form:not(.inline) .diary-heading { min-height:42px; gap:14px }
.diary-form:not(.inline) .diary-heading :deep(.date-trigger) { min-height:36px; gap:9px }
.journal-date { font:600 17px/1.5 var(--font-serif); font-variant-numeric:tabular-nums }
.day-name { color:var(--muted); font:var(--type-meta) }
.diary-form:not(.inline) :deep(.pick) { min-height:33px; padding:4px 10px; font-size:13px; }
.diary-form:not(.inline) .writing-title { font-size:clamp(23px,2.1vw,30px); padding-block:10px 14px }
.diary-form:not(.inline) .writing-title::placeholder { font-size:.85em; font-weight:500 }
.diary-form:not(.inline) textarea { min-height:clamp(108px,18vh,225px); line-height:1.95; margin:15px 0; outline:none; }
.diary-form:not(.inline):has(.attached-item) textarea { min-height:3lh }
.diary-form:not(.inline) .diary-extras :deep(.strip) { gap:0; }
.diary-form:not(.inline) .diary-extras :deep(.add-photo) { display:none }
.diary-form:not(.inline) .diary-extras :deep(.attached-grid) { gap:14px; max-width:100%; padding:3px; overflow-x:auto; flex-wrap:nowrap; scrollbar-width:thin }
.diary-form:not(.inline) .diary-extras :deep(.attached-item) { width:clamp(80px,12vh,115px); flex:none; }
.diary-form:not(.inline) .diary-extras :deep(.replace-photo) { min-height:26px; font-size:12px }
.writing-tools,.writing-tools :deep(.popover-trigger),.photo-tool { display:flex; align-items:center; gap:6px; }
.writing-tools { margin-right:auto; min-width:0; }
.writing-tools :deep(.popover-anchor) { min-width:0; }
.writing-tools :deep(.popover-trigger),.photo-tool { min-height:37px; max-width:100%; padding:6px 9px; background:none; border:none; border-radius:10px; color:var(--ink-2); font:var(--type-meta); white-space:nowrap }
.writing-tools :deep(.popover-trigger span) { max-width:7em; text-overflow:ellipsis; overflow:hidden }
.writing-tools :deep(.popover-trigger svg),.photo-tool svg { flex:none; color:var(--accent-deep) }
.writing-tools :deep(.popover-trigger:is(:hover,[aria-expanded=true])),.photo-tool:hover { background:var(--accent-soft); color:var(--accent-deep) }
.tag-tool input { width:100%; border:1px solid var(--line-strong); border-radius:10px; background:var(--bg-soft); padding:10px; font:15px/1.4 var(--font-sans) }
.stage-tool :deep(.stage-select label) { position:absolute; clip-path:inset(50%); }
.writing-status { color:var(--muted); font:400 12px/1.45 var(--font-sans); margin-right:5px; }
.writing-status .critical { color:var(--danger) }
@container (width < 680px) {
 .writing-tools { gap:1px }
 .writing-tools :deep(.popover-trigger),.photo-tool { padding-inline:6px }
 .writing-tools :deep(.popover-trigger span) { max-width:4.3em }
 .writing-status:not(:has(.critical)) { display:none }
}
@container (width < 510px) {
 .writing-tools :deep(.popover-trigger span) { position:absolute; clip-path:inset(50%); }
 .day-name {display:none}
}
@media(max-height:620px) {
 .diary-form:not(.inline) .writing-title { padding-block:4px 8px }
 .diary-form:not(.inline) textarea { margin-block:10px; min-height:90px }
 .diary-form:not(.inline):has(.attached-item) textarea { min-height:2lh }
 .diary-form:not(.inline) .diary-extras :deep(.attached-item) { width:68px }
}
</style>
