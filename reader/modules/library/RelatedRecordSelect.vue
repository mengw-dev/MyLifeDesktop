<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { diaryApi } from '@/modules/diary/api/diary.api';
import { knowledgeApi, type KnowledgeNoteOption } from '@/modules/knowledge/api/knowledge.api';
import { useResource } from '@/shared/composables/useResource';
import { timestampDate } from '@/shared/utils/date';
import { useAuthStore } from '@/stores/auth';
import type { Diary } from '@/shared/types/entities';

const props = defineProps<{
  kind: 'note' | 'diary';
  eventDate?: string;
  disabled?: boolean;
  hideLabel?: boolean;
}>();
const model = defineModel<string>({ required: true });
const auth = useAuthStore();
const label = computed(() => (props.kind === 'note' ? '关联知识笔记' : '关联日记'));
const keyword = ref('');
const initialId = model.value;
const page = ref(1);

function toOption(record: Diary | KnowledgeNoteOption) {
  const date = 'recordDate' in record ? record.recordDate : timestampDate(record.createdAt);
  const name =
    record.title ||
    ('content' in record && record.content?.trim().split('\n')[0]?.slice(0, 60)) ||
    '无标题';
  return { id: record.id, date, name, title: date + ' · ' + name };
}

function searchRecords(value: string) {
  const term = value.trim();
  if (term === keyword.value) return;
  keyword.value = term;
  page.value = 1;
}

const { data, error, loading, retry } = useResource(async () => {
  void auth.generation;
  const query = { page: page.value, pageSize: 20, keyword: keyword.value || undefined };
  const result = await (props.kind === 'note'
    ? knowledgeApi.listOptions(query)
    : diaryApi.list({ ...query, ownedOnly: true }));
  return { records: result.records.map(toOption), pages: result.pages };
});
const initial = useResource(async () => {
  void auth.generation;
  if (!initialId) return undefined;
  const record =
    props.kind === 'note'
      ? (await knowledgeApi.listOptions({ id: initialId, page: 1, pageSize: 1 })).records[0]
      : await diaryApi.get(initialId);
  return record ? toOption(record) : undefined;
});
const sameDay = useResource(async () => {
  void auth.generation;
  const date = props.eventDate;
  if (props.kind !== 'diary' || !date) return [];
  return (
    await diaryApi.list({ from: date, to: date, ownedOnly: true, page: 1, pageSize: 5 })
  ).records.map(toOption);
});
const selected = ref<ReturnType<typeof toOption>>();
const options = computed(() => {
  const suggested = !keyword.value && page.value === 1 ? (sameDay.data.value ?? []) : [];
  const records = [
    ...suggested,
    ...(data.value?.records ?? []).filter((item) => !suggested.some((hit) => hit.id === item.id)),
  ];
  const previous = selected.value ?? initial.data.value;
  if (!model.value || records.some((record) => record.id === model.value)) return records;
  return [
    previous?.id === model.value
      ? previous
      : { id: model.value, title: '原关联记录', name: '原关联记录', date: '' },
    ...records,
  ];
});
function turnPage(delta: number) {
  if (loading.value || props.disabled || !data.value) return;
  const next = page.value + delta;
  if (next > 0 && next <= Math.max(data.value.pages, page.value)) page.value = next;
}

function handlePageKey(event: KeyboardEvent) {
  if (
    !(event.target instanceof HTMLInputElement) ||
    event.target.getAttribute('aria-expanded') !== 'true'
  )
    return;
  if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
  if (Math.max(page.value, data.value?.pages ?? 0) < 2) return;
  event.preventDefault();
  event.stopPropagation();
  turnPage(event.key === 'PageUp' ? -1 : 1);
}

watch(model, (id) => {
  selected.value = options.value.find((record) => record.id === id && record.title !== '原关联记录');
});
</script>

<template>
  <div class="related-record" @keydown.capture="handlePageKey">
    <span v-if="!hideLabel">{{ label }}</span>
    <ElSelect
      v-model="model"
      :aria-label="label"
      :disabled="disabled"
      :loading="loading"
      :remote-method="searchRecords"
      :value-on-clear="() => ''"
      clearable
      filterable
      remote
      :show-arrow="false"
      popper-class="related-menu"
      :placeholder="kind === 'diary' ? '搜索日期、标题或正文' : '输入标题或正文关键词'"
      no-data-text="暂无可关联的记录"
      no-match-text="没有匹配的记录"
    >
      <template #label="{ label: text }">
        <span class="chosen-record" :title="String(text)">{{ text }}</span>
      </template>
      <ElOption v-for="record in options" :key="record.id" :value="record.id" :label="record.title">
        <span class="record-choice" :title="record.title">
          <time :class="{ today: eventDate && record.date === eventDate }">{{
            eventDate && record.date === eventDate ? '事件当天' : record.date
          }}</time>
          <span>{{ record.name }}</span>
        </span>
      </ElOption>
      <template #footer v-if="data && (data.pages > 1 || page > 1)">
        <div class="related-pages" @mousedown.prevent>
          <button
            type="button"
            class="quiet-button"
            :disabled="page <= 1 || disabled"
            @click="turnPage(-1)"
          >
            上一页
          </button>
          <span aria-live="polite">{{ page }} / {{ Math.max(page, data.pages) }}</span>
          <button
            type="button"
            class="quiet-button"
            :disabled="page >= data.pages || disabled"
            @click="turnPage(1)"
          >
            下一页
          </button>
        </div>
      </template>
    </ElSelect>
    <button v-if="error" type="button" class="quiet-button" :disabled="disabled" @click="retry">
      重试加载记录
    </button>
    <button
      v-if="initial.error.value && model === initialId && !selected"
      type="button"
      class="quiet-button"
      :disabled="disabled"
      @click="initial.retry"
    >
      重试读取原关联记录
    </button>
  </div>
</template>

<style scoped>
.related-record {
  display: grid;
  gap: 6px;
  font-size: 14px;
  color: var(--ink-2);
}
.related-pages {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font: var(--type-meta);
}
.record-choice {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  width: 100%;
  gap: 9px;
  align-items: center;
}
.record-choice time {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.record-choice .today {
  color: var(--warm);
  font-weight: 600;
}
.record-choice span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
:global(.related-menu .el-select-dropdown__item) {
  line-height: 42px;
  height: 42px;
  border-radius: 9px;
}
:global(.related-menu .el-select-dropdown__list) {
  width: min(364px, 82vw);
  min-width: 100%;
}
:global(.related-menu .el-select-dropdown__wrap) {
  max-height: min(304px, 36vh);
}
:global(.related-menu .el-select-dropdown__footer) {
  padding: 8px 12px;
}
.related-pages .quiet-button {
  min-height: 34px;
  font-size: 13px;
}
.related-record :deep(.el-select__wrapper:has(.chosen-record)) {
  min-height: 58px;
}
.related-record :deep(.el-select__placeholder:has(.chosen-record)) {
  white-space: normal;
}
.chosen-record {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  white-space: normal;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
</style>
