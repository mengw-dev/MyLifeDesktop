<script setup lang="ts">
import { useScrollActivity } from '@/modules/library/useScrollActivity';
import RecordPreviewLink from '@/modules/timeline/components/RecordPreviewLink.vue';
import RecordKind from '@/shared/components/RecordKind.vue';
import DateField from '@/shared/components/DateField.vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import TimelinePreview from '@/modules/timeline/components/TimelinePreview.vue';
import { Eye } from 'lucide-vue-next';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { parseDateKey, validDateKey } from '@/shared/utils/date';
import LifeStageSelect from '@/modules/life-stage/components/LifeStageSelect.vue';
import RelatedRecordSelect from '@/modules/library/RelatedRecordSelect.vue';
import AttachmentPicker from '@/shared/components/AttachmentPicker.vue';
import type { EventFormInitialValues, EventFormSubmission } from '../types/event-form';

import { eventApi } from '../api/event.api';
import RecordVersionReview from '@/shared/components/RecordVersionReview.vue';
import { draftWarning, useRecordDraft } from '@/shared/composables/useRecordDraft';

const props = defineProps<{
  page?: boolean;
  inline?: boolean;
  versionConflict?: boolean;
  draftKey: string;
  mode: 'create' | 'edit';
  initial: EventFormInitialValues | null;
  submitting?: boolean;
  locked?: boolean;
}>();
const emit = defineEmits<{
  reviewed: [];
  dirty: [value: boolean];
  submit: [submission: EventFormSubmission];
  cancel: [];
  uploading: [busy: boolean];
}>();
const form = reactive({
  title: props.initial?.title ?? '',
  description: props.initial?.description ?? '',
  eventDate: props.initial?.eventDate ?? '',
  mediaIds: [...(props.initial?.mediaIds ?? [])],
  stageId: props.initial?.stageId ?? '',
  diaryId: props.initial?.diaryId ?? '',
});
const readVersion = ref(props.initial?.version ?? null);
const expectedVersion = ref(readVersion.value);
const draftNotice = useRecordDraft(props.draftKey, form, expectedVersion);
watch(
  () => !!draftNotice.value,
  (value) => emit('dirty', value),
  { immediate: true, flush: 'sync' },
);
const needsReview = computed(
  () =>
    props.mode === 'edit' &&
    (props.versionConflict ||
      expectedVersion.value === null ||
      expectedVersion.value !== readVersion.value),
);

async function loadReview(id: string) {
  const row = await eventApi.get(id);
  return {
    version: row.version,
    fields: {
      标题: row.title,
      日期: row.eventDate,
      描述: row.description,
      日记编号: row.diaryId,
      阶段编号: row.stageId,
      照片编号: row.mediaIds.join('、'),
    },
  };
}

function reviewVersion(version: number) {
  readVersion.value = version;
  expectedVersion.value = version;
  emit('reviewed');
}
const sheet = computed(() => !props.inline && !props.page);
const preview = ref(false);
const eventDay = computed(() => parseDateKey(form.eventDate));
const error = ref('');
const uploading = ref(false);
const titleInput = ref<HTMLInputElement | HTMLTextAreaElement>();
onMounted(() => {
  titleInput.value?.focus({ preventScroll: true });
});

function submitEvent(event?: Event) {
  if (event instanceof KeyboardEvent && event.isComposing) return;
  if (needsReview.value || props.submitting || props.locked || uploading.value) return;
  error.value = '';
  if (!form.title.trim() || !validDateKey(form.eventDate)) {
    error.value = '请填写事件标题和有效日期。';
    return;
  }
  const request = {
    title: form.title.trim(),
    description: form.description.trim() || null,
    eventDate: form.eventDate,
    mediaIds: [...form.mediaIds],
    stageId: form.stageId || null,
    diaryId: form.diaryId || null,
  };
  if (props.mode === 'create') emit('submit', { mode: 'create', request });
  else if (expectedVersion.value !== null) {
    emit('submit', { mode: 'edit', request: { ...request, expectedVersion: expectedVersion.value } });
  }
}
const { scrolling, onScroll } = useScrollActivity();
</script>

<template>
  <form
    class="editor-fields event-form"
    :class="{ 'on-paper': inline, manuscript: page, 'event-sheet': sheet }"
    @submit.prevent="submitEvent"
    @keydown.ctrl.s.prevent.stop="submitEvent"
    @keydown.ctrl.enter.prevent.stop="submitEvent"
  >
    <div class="manuscript-content library-scroll" :class="{ scrolling }" @scroll.passive="onScroll">
      <RecordVersionReview
        v-if="needsReview && initial?.id"
        :id="initial.id"
        :load="loadReview"
        @reviewed="reviewVersion"
      />
      <fieldset :disabled="submitting || locked">
        <div class="event-meta">
          <RecordKind v-if="inline" type="event" />
          <span v-if="sheet">事件日期</span>
          <DateField
            v-model="form.eventDate"
            label="事件日期"
            inline
            required
            :disabled="submitting || locked"
          >
            <template v-if="page" #default>
              <strong class="event-day">{{ form.eventDate.slice(-2) }}</strong>
              <span class="event-month">{{eventDay.getFullYear()}} 年 {{eventDay.getMonth()+1}} 月
                <small>{{eventDay.toLocaleDateString('zh-CN',{weekday:'long'})}}</small>
              </span>
            </template>
          </DateField>
          <RecordKind v-if="page" type="event" />
          <RecordPreviewLink
            v-if="page"
            :edit="{
              level: 'day',
              type: 'event',
              date: form.eventDate,
              originDate: initial?.id ? initial.eventDate : undefined,
              id: initial?.id,
              createdAt: initial?.createdAt,
              title: form.title,
              content: form.description,
              coverMediaId: form.mediaIds[0],
              dirty: !!draftNotice,
            }"
          />
        </div>
        <textarea
          v-if="inline"
          ref="titleInput"
          v-model="form.title"
          rows="1"
          class="writing-title"
          aria-label="事件标题"
          maxlength="200"
          required
          placeholder="一件值得记住的事"
          @keydown.enter="!$event.isComposing && $event.preventDefault()"
        />
        <div v-else class="manuscript-title">
          <input
            ref="titleInput"
            v-model="form.title"
            class="writing-title"
            aria-label="事件标题"
            maxlength="200"
            required
            placeholder="一件值得记住的事"
          />
        </div>
        <textarea
          v-model="form.description"
          class="event-description"
          aria-label="事件描述"
          maxlength="100000"
          rows="1"
          placeholder="补充一些细节…"
        />
        <div class="event-extras">
          <div class="event-photos">
            <AttachmentPicker
              :replaceable="!inline"
              :ratio="page ? '3 / 2' : '1 / 1'"
              v-model="form.mediaIds"
              :disabled="submitting || locked"
              @uploading="
                (busy) => {
                  uploading = busy;
                  emit('uploading', busy);
                }
              "
            />
          </div>
          <component :is="inline ? 'details' : 'div'" class="event-links">
            <summary v-if="inline" class="disclosure-row">人生阶段 · 关联日记</summary>
            <LifeStageSelect v-model="form.stageId" :disabled="submitting || locked" />
            <RelatedRecordSelect
              :event-date="form.eventDate"
              v-model="form.diaryId"
              kind="diary"
              :disabled="submitting || locked"
            />
          </component>
          <AppDialog
            v-if="sheet && preview"
            visible
            :icon="Eye"
            title="长卷预览"
            width="540px"
            @close="preview = false"
          >
            <TimelinePreview
              floating
              :edit="{
                level: 'day',
                type: 'event',
                date: form.eventDate,
                originDate: initial?.id ? initial.eventDate : undefined,
                id: initial?.id,
                createdAt: initial?.createdAt,
                title: form.title,
                content: form.description,
                coverMediaId: form.mediaIds[0],
                dirty: !!draftNotice,
              }"
            />
          </AppDialog>
        </div>
      </fieldset>
      <p v-if="draftNotice && (inline || draftNotice === draftWarning)" role="status">
        {{ draftNotice }}
      </p>
      <p v-if="error" class="editor-error" role="alert">{{ error }}</p>
    </div>
    <div class="editor-actions">
      <button
        v-if="sheet"
        class="proof quiet-button"
        type="button"
        :disabled="!validDateKey(form.eventDate)"
        @click="preview = true"
      >
        <Eye :size="16" aria-hidden="true" />长卷预览
      </button>
      <small v-if="!inline && draftNotice && draftNotice !== draftWarning" role="status">{{
        draftNotice
      }}</small>
      <button
        type="button"
        class="quiet-button"
        :disabled="submitting || uploading"
        @click="$emit('cancel')"
      >
        {{ locked ? '返回核对' : '取消' }}
      </button>
      <button
        type="submit"
        class="primary-link"
        :disabled="needsReview || submitting || locked || uploading"
      >
        {{
          locked ? '结果待确认' : submitting ? '正在保存…' : mode === 'create' ? '新增事件' : '保存事件'
        }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.manuscript-content {
  display: contents;
}
.event-form fieldset {
  display: block;
}
.event-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  min-height: 44px;
}
.event-meta :deep(.date-trigger) {
  min-height: 40px;
  padding: 0;
  font: var(--type-meta);
}
.event-form fieldset :is(.writing-title, .event-description) {
  display: block;
  padding: 0;
  border: 0;
  background: transparent;
  resize: none;
  border-radius: 0;
  field-sizing: content;
  width: 100%;
  min-height: 1lh;
  overflow-wrap: anywhere;
  text-wrap: pretty;
  scroll-margin-block: 72px;
}
.event-form fieldset .writing-title {
  margin: 6px 0 12px;
  font: 600 clamp(22px, 2.15vw, 30px) / 1.48 var(--font-serif);
}
.event-form fieldset .event-description {
  font: var(--type-reading);
}
.event-form:not(.on-paper) fieldset .writing-title {
  border-bottom: 1px solid var(--line);
  padding-bottom: 10px;
}
.event-form:not(.on-paper) fieldset .event-description {
  min-height: clamp(74px, 16vh, 190px);
}
.event-form fieldset :is(.writing-title, .event-description):focus {
  outline: none;
  box-shadow: inset 0 -1px var(--accent);
}
.event-form fieldset :is(.writing-title, .event-description)::placeholder {
  color: var(--muted);
  opacity: 0.85;
}
.event-photos {
  margin: 12px 0 6px;
}

.event-form details {
  border-top: 1px solid var(--line);
}
.on-paper {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.on-paper .editor-actions {
  margin-top: auto;
  border-top: 1px solid var(--line);
  background: var(--leaf-color, var(--sheet));
}
.on-paper .event-photos {
  --reading-photo-height: clamp(100px, 24vh, 240px);
}
@container (height < 490px) {
  .on-paper fieldset .writing-title {
    font-size: 24px;
    margin-block: 2px 8px;
  }
}
@media (min-width: 900px) {
  .yearbook-spread .single .event-form.on-paper fieldset {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 var(--gutter);
    grid-template-rows: auto auto 1fr;
    align-items: start;
  }
  .yearbook-spread .single .event-form.on-paper .event-extras {
    grid-area: 1 / 2 / 4 / 3;
  }
  .yearbook-spread .single .event-form.on-paper .editor-actions {
    width: calc(50% - var(--gutter) / 2);
  }
}
@media (max-width: 899px) {
  .on-paper fieldset .writing-title {
    margin-bottom: 18px;
  }
}

.manuscript {
  padding: clamp(20px, 3.5vh, 36px) clamp(26px, 5vw, 76px);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--paper-background);
  box-shadow: var(--paper-shadow), var(--shadow-card);
}
.manuscript .event-meta {
  justify-content: flex-start;
  gap: 10px;
}
.manuscript .manuscript-title {
  position: relative;
}
.manuscript .manuscript-title::after {
  content: '✧';
  position: absolute;
  right: 7%;
  bottom: 0;
  transform: translateY(50%);
  padding-inline: 7px;
  color: var(--warm);
  background: var(--sheet);
  font: 16px/1 var(--font-serif);
  pointer-events: none;
}
.event-form.manuscript fieldset .writing-title {
  margin: 0;
  padding: 10px 0 16px;
  font: 600 clamp(23px, 2.4vw, 30px) / 1.45 var(--font-serif);
}
.event-form.manuscript fieldset .event-description {
  min-height: 4lh;
  margin: 16px 0;
  overflow: hidden;
}
.manuscript .editor-actions {
  background: var(--sheet);
  align-items: center;
  padding: 14px 4px 8px;
  border-top: 1px solid var(--line);
  margin-top: 10px;
}
.manuscript .quiet-button {
  border-color: transparent;
  background: none;
}
@media (max-height: 700px) {
  .event-form.manuscript fieldset .event-description {
    min-height: 3lh;
  }
}

/* 日页弹窗将书写与归档分栏，长正文和照片各自滚动。 */
.event-sheet fieldset {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(214px, 31%, 264px);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  gap: 0 clamp(16px, 2vw, 26px);
}
.event-sheet .event-meta {
  justify-content: flex-start;
  gap: 14px;
  color: var(--muted);
  font: var(--type-meta);
}
.event-sheet .event-meta :deep(.date-trigger) {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
.event-sheet .event-extras {
  display: contents;
}
.event-sheet .event-links {
  grid-area: 1 / 2 / 5 / 3;
  display: flex;
  flex-direction: column;
  gap: 21px;
  padding: 18px 15px;
  border-radius: 16px;
  background: var(--bg-soft);
  border: 1px solid var(--line);
  min-width: 0;
}
.event-sheet .event-links :deep(.el-select__wrapper) {
  min-height: 42px;
  border-radius: 10px;
  background: var(--surface);
  font-size: 14px;
}
.event-sheet .event-links :deep(.related-record) {
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
}
.event-sheet .event-links :deep(.related-record > span) {
  font-weight: 600;
}
.event-sheet .event-links :deep(.el-select) {
  min-width: 0;
}
.event-sheet fieldset .writing-title {
  font-size: clamp(21px, 2.1vw, 25px);
  margin: 4px 0 12px;
}
.event-form.event-sheet fieldset .event-description {
  height: clamp(92px, 18vh, 180px);
  field-sizing: fixed;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  font: 400 16px/1.85 var(--font-sans);
}
.event-sheet .event-photos {
  margin: 14px 0 0;
  min-width: 0;
}
.event-sheet :deep(.strip) {
  flex-wrap: nowrap;
  gap: 12px;
  align-items: center;
}
.event-sheet :deep(.strip:has(.attachment-error)) {
  flex-wrap: wrap;
}
.event-sheet :deep(.strip .attached-grid) {
  min-width: 0;
  overflow-x: auto;
  flex-wrap: nowrap;
  scrollbar-width: thin;
  padding: 2px;
}
.event-sheet :deep(.strip .attached-item) {
  width: 68px;
  flex: none;
}
.event-sheet :deep(.replace-photo) {
  padding: 0;
  font-size: 13px;
  white-space: nowrap;
}
.event-sheet :deep(.strip .add-photo) {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
}
.event-sheet :deep(.strip:has(.attached-grid) .attachment-hint) {
  display: none;
}
.event-sheet .editor-actions small {
  margin-right: 4px;
  font: var(--type-meta);
  color: var(--muted);
}
.event-sheet .editor-actions {
  padding: 15px 4px 4px;
  margin-top: 18px;
  background: var(--sheet);
}
.event-sheet .proof {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding-inline: 6px;
  margin-right: auto;
  border-color: transparent;
  background: none;
  color: var(--accent-deep);
}
.event-sheet .proof:hover {
  background: var(--accent-soft);
}
.event-sheet .editor-actions .primary-link {
  min-width: 108px;
}
.event-sheet .editor-actions .quiet-button:not(.proof) {
  min-width: 72px;
}
@media (max-height: 620px) {
  .event-sheet .event-links {
    padding: 14px 12px;
    gap: 16px;
  }
  .event-sheet .editor-actions {
    margin-top: 12px;
    padding-top: 10px;
  }
  .event-sheet .event-photos {
    margin-top: 8px;
  }
  .event-sheet :deep(.strip .attached-item) {
    width: 62px;
  }
  .event-sheet fieldset .writing-title {
    margin-block: 0 8px;
  }
  .event-form.event-sheet fieldset:has(.attached-grid) .event-description {
    height: 74px;
  }
}
@media (max-width: 810px) {
  .event-sheet :deep(.attachment-hint) {
    display: none;
  }
}
@media (max-width: 615px) {
  .event-sheet fieldset {
    display: block;
  }
  .event-sheet .event-links {
    margin-top: 14px;
    gap: 12px;
  }
}

/* 事件以日期牌和标题起笔，关联资料在同一行。 */
.manuscript .event-meta { gap:15px; margin-bottom:9px }
.manuscript .event-meta :deep(.date-trigger) { padding:6px 12px; gap:10px; border-radius:12px; border:1px solid var(--line); background:var(--bg-soft); color:var(--ink) }
.manuscript .event-meta :deep(.date-trigger:hover) { border-color:var(--accent) }
.event-day { font:600 30px/1.25 var(--font-numeral); color:var(--warm) }
.event-month { font:500 13px/1.5 var(--font-sans); text-align:left }
.event-month small { display:block; font:400 12px/1.5 var(--font-sans); color:var(--muted) }
.manuscript .event-meta :deep(.kind) { font-size:14px; gap:6px; }
.event-form.manuscript fieldset .event-description { min-height:3lh; margin:13px 0; box-shadow:none; line-height:1.9 }
.manuscript .event-extras { display:grid; gap:20px; min-width:0; margin:8px 0 4px }
.manuscript .event-photos { margin:0; min-width:0; }
.manuscript .event-photos :deep(.strip) { display:flex; gap:10px; flex-wrap:nowrap; align-items:center; }
.manuscript .event-photos :deep(.strip:has(.attachment-error)) { flex-wrap:wrap }
.manuscript .event-photos :deep(.attached-grid) { flex-wrap:nowrap; overflow-x:auto; min-width:0; scrollbar-width:thin; padding:3px; }
.manuscript .event-photos :deep(.attached-item) { width:clamp(104px,18vh,156px); flex:none; }
.manuscript .event-photos :deep(.add-photo) { flex:none; display:flex; gap:12px; align-items:center; }
.manuscript .event-photos :deep(.add-photo button) { display:flex; align-items:center; gap:8px; border:1px dashed var(--line-strong); border-radius:11px; padding:8px 14px; color:var(--accent-deep); background:var(--bg-soft) }
.manuscript .event-photos :deep(.add-photo button:hover) { border-color:var(--accent); background:var(--accent-soft) }
.manuscript .event-photos :deep(.attached-grid + input + .add-photo .attachment-hint) { display:none }
.manuscript .event-links { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,3fr); gap:18px; padding-top:18px; border-top:1px solid var(--line); align-items:start; }
.manuscript .event-links :deep(.related-record) { min-width:0; grid-template-columns:minmax(0,1fr); }
.manuscript .event-links :deep(.related-record > span),.manuscript .event-links :deep(label) { font:500 14px/1.5 var(--font-sans); color:var(--ink-2) }
.manuscript .event-links :deep(.el-select__wrapper) { min-height:42px; border-radius:11px; background:var(--bg-soft); }
.manuscript .event-links :deep(.el-select__wrapper:has(.chosen-record)) { min-height:57px }
.manuscript .editor-actions small { margin-right:auto; color:var(--muted); font:var(--type-meta) }
.manuscript .editor-actions button[type=submit] { min-width:104px }
@media (max-height:650px) {
 .manuscript .event-meta { margin-bottom:3px }
 .manuscript .event-meta :deep(.date-trigger) { padding:3px 10px }
 .event-day { font-size:24px }
 .event-form.manuscript fieldset .writing-title { padding:4px 0 8px; font-size:23px }
 .event-form.manuscript fieldset .event-description { margin:9px 0; min-height:2lh }
 .manuscript .event-extras { gap:10px }
 .manuscript .event-links { padding-top:10px }
 .manuscript .event-photos :deep(.attached-item) { width:88px }
}
@container (width < 430px) {
 .manuscript .event-links { grid-template-columns:minmax(0,1fr) }
 .manuscript .event-photos :deep(.attachment-hint) { display:none }
}
</style>
