<script setup lang="ts">
import { Flag } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { confirmChange } from '@/shared/composables/confirmChange';
import { ElDialog } from 'element-plus';
import '@/styles/dialog.css';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/shared/api/http';
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard';
import { useResource } from '@/shared/composables/useResource';
import ResourceState from '@/shared/components/ResourceState.vue';
import { recordDraftKey, forgetRecordDraft } from '@/shared/composables/useRecordDraft';
import type { EventFormSubmission } from '@/modules/event/types/event-form';
import EventForm from '@/modules/event/components/EventForm.vue';
import { useEventCreation } from '@/modules/event/useEventCreation';
import { eventApi } from '@/modules/event/api/event.api';
import { ENTRY_LABELS, type EntryType } from '../types/timeline';

const props = defineProps<{
  page?: boolean;
  inline?: boolean;
  type: Exclude<EntryType, 'diary'>;
  date?: string;
  dayLabel?: string;
  recordId?: string;
  stageId?: string;
}>();
const emit = defineEmits<{
  ready: [];
  close: [];
  saved: [entry: { id: string; date: string; type: EntryType }];
  recheck: [];
}>();
const auth = useAuthStore();
const id = props.recordId;
const mode = id ? 'edit' : 'create';
const title = (id ? '编辑' : '添加') + ENTRY_LABELS[props.type];
const recordKey = recordDraftKey(String(auth.user?.id), props.type, id, props.date ?? '');
const eventCreation = props.type === 'event' && !id ? useEventCreation(recordKey) : null;
const pendingCreation = computed(() => {
  if (id) return null;
  return eventCreation?.pending.value;
});
const retryStored = computed(() => eventCreation?.stored.value ?? false);
const retryNotice = '保存结果待确认，可以重试上次保存。';
const {
  data: initial,
  loading,
  error: loadError,
  retry,
} = useResource(async () => {
  const common = { title: '', stageId: props.stageId ?? '' };
  const row = id
    ? await eventApi.get(id)
    : { ...common, eventDate: props.date ?? '', description: '', diaryId: '', mediaIds: [] };
  return {
    type: 'event' as const,
    value: {
      ...row,
      stageId: row.stageId ?? '',
      description: row.description ?? '',
      diaryId: row.diaryId ?? '',
    },
  };
});
watch(loading, (busy) => {
  if (props.inline && !busy) emit('ready');
});
const saving = ref(false);
const uploading = ref(false);
const uncertain = ref(Boolean(pendingCreation.value));
const error = ref(pendingCreation.value ? retryNotice : '');
const versionConflict = ref(false);
const dirty = ref(false);
useUnsavedGuard(() => dirty.value || saving.value || uploading.value);

async function closeRecordEditor() {
  if (saving.value || uploading.value) return;
  // 未读到详情时表单还未恢复，不能把暂时没有 dirty 当作放弃已有草稿。
  if (initial.value && dirty.value && !uncertain.value) {
    try {
      await confirmChange('放弃这次未保存的修改？', props.page ? '返回记录' : '返回当天', {
        confirmButtonText: '放弃修改',
        cancelButtonText: '继续写',
      });
    } catch {
      return;
    }
    forgetRecordDraft(recordKey);
  }
  if (uncertain.value) emit('recheck');
  dirty.value = false;
  emit('close');
}

async function saveRecord(date: string, write: () => Promise<{ id: string } | null>) {
  if (saving.value || uploading.value || uncertain.value) return;
  saving.value = true;
  error.value = '';
  const generation = auth.generation;
  try {
    const saved = await write();
    if (auth.generation !== generation) return;
    forgetRecordDraft(recordKey);
    const savedId = id ?? saved?.id;
    dirty.value = false;
    saving.value = false;
    if (savedId) emit('saved', { id: savedId, date, type: props.type });
  } catch (cause) {
    if (cause instanceof ApiError && cause.code === 40905) {
      versionConflict.value = true;
      return;
    }
    uncertain.value =
      Boolean(pendingCreation.value) || (cause instanceof ApiError && cause.writeUncertain);
    if (pendingCreation.value) error.value = retryNotice;
    else if (uncertain.value) error.value = '保存结果待确认，请返回核对记录。';
    else error.value = cause instanceof Error ? cause.message : '保存失败，内容已保留，可以重试。';
  } finally {
    saving.value = false;
  }
}
function saveEvent(submission: EventFormSubmission) {
  if (submission.mode === 'edit' && id) {
    void saveRecord(submission.request.eventDate, () => eventApi.update(id, submission.request));
  } else if (submission.mode === 'create' && eventCreation) {
    void saveRecord(submission.request.eventDate, () => eventCreation.create(submission.request));
  }
}
function retryCreation() {
  if (!uncertain.value || saving.value || id || !pendingCreation.value) return;
  const event = eventCreation?.pending.value;
  uncertain.value = false;
  if (event && eventCreation) {
    void saveRecord(event.request.eventDate, () => eventCreation.create(event.request));
    return;
  }
}
</script>

<template>
  <component
    :is="inline || page ? 'section' : ElDialog"
    v-bind="
      page
        ? {
            class: 'event-page scroll-page',
            'aria-label': title,
          }
        : inline
          ? {
              class: 'inline-editor event-editor',
              'data-opening': loading || undefined,
              'aria-label': title,
            }
          : {
              modelValue: true,
              class: 'app-scroll-dialog day-record-dialog',
              appendToBody: true,
              alignCenter: true,
              width: 'min(828px, calc(100vw - 32px))',
              title,
              beforeClose: closeRecordEditor,
              closeOnClickModal: false,
            }
    "
  >
    <template v-if="!inline && !page" #header="{ titleId }">
      <h2 :id="titleId" class="el-dialog__title">
        <span class="dialog-symbol" aria-hidden="true"><Flag /></span>{{ title }}
      </h2>
    </template>
    <div v-if="page" class="editor-nav">
      <button
        type="button"
        class="quiet-button"
        :disabled="saving || uploading"
        @click="closeRecordEditor"
      >
        ← 返回记录
      </button>
      <slot name="tools" />
    </div>
    <button
      v-if="inline && (loadError || loading)"
      type="button"
      class="quiet-button"
      @click="closeRecordEditor"
    >
      返回当天
    </button>
    <p v-if="error" class="editor-error" role="alert">{{ error }}</p>
    <template v-if="uncertain && pendingCreation">
      <p v-if="!retryStored">本页可重试，关闭前请先核对保存结果。</p>
      <button type="button" class="quiet-button" @click="retryCreation">重试上次保存</button>
    </template>
    <ResourceState :loading="loading" :error="loadError" label="正在读取记录…" @retry="retry">
      <div v-if="initial" class="event-body">
        <EventForm
          :page="page"
          :inline="inline"
          :draft-key="recordKey"
          :version-conflict="versionConflict"
          @reviewed="versionConflict = false"
          :initial="initial.value"
          :mode="mode"
          :submitting="saving"
          :locked="uncertain"
          @uploading="uploading = $event"
          @dirty="dirty = $event"
          @cancel="closeRecordEditor"
          @submit="saveEvent"
        />
      </div>
    </ResourceState>
  </component>
</template>

<style scoped>
.event-page {
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
  padding-top: 0;
}
.editor-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  min-height: var(--editor-tools, 56px);
  padding-bottom: 10px;
}
.editor-nav .quiet-button {
  padding-inline: 0;
  border: 0;
  background: none;
  color: var(--accent-deep);
}
.event-editor {
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 18px 0 30px;
}
.event-editor[data-opening] {
  position: absolute;
  visibility: hidden;
}
.event-editor .event-body {
  display: flex;
  flex-direction: column;
  flex: 1;
}
@media (min-width: 900px) {
  .event-editor {
    padding-block: 10px 12px;
  }
}
</style>
