<script setup lang="ts">
import { Images, Ellipsis, History, Trash2, Undo2 } from 'lucide-vue-next';
import { displayTimestamp } from '@/shared/utils/date';
import AppPopover from '@/shared/components/AppPopover.vue';
import RecordKind from '@/shared/components/RecordKind.vue';
import { onMounted, ref } from 'vue';
import { confirmChange } from '@/shared/composables/confirmChange';
import { ElMessage } from 'element-plus';
import { ApiError } from '@/shared/api/http';
import AppPagination from '@/shared/components/AppPagination.vue';
import CollectionEmpty from '@/shared/components/CollectionEmpty.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import { useAuthStore } from '@/stores/auth';
import CatalogToolHeader from '@/shared/components/CatalogToolHeader.vue';
import { useLatestPage } from '@/shared/composables/useLatestPage';
import { useTimelineStore } from '@/modules/timeline/stores/timeline';
import { deletedRecordApi, type DeletedRecord } from '../api/deleted-record.api';

const labels = { diary: '日记', study: '学习记录', event: '重要事件', note: '知识笔记' };
function recordTitle(row: DeletedRecord) {
  return row.title?.trim() || row.fallbackTitle || '无标题' + labels[row.recordType];
}
const auth = useAuthStore();
const timeline = useTimelineStore();
const { records, total, loading, failed, loadPage } = useLatestPage<DeletedRecord>();
const page = ref(1);
const pageSize = ref(20);
const busy = ref(false);
async function load() {
  await loadPage(() => deletedRecordApi.list(page.value, pageSize.value));
  const lastPage = Math.max(1, Math.ceil(total.value / pageSize.value));
  if (!failed.value && page.value > lastPage) {
    page.value = lastPage;
    await loadPage(() => deletedRecordApi.list(page.value, pageSize.value));
  }
}
function changePage(next: { page: number; pageSize: number }) {
  page.value = next.page;
  pageSize.value = next.pageSize;
  void load();
}
async function act(record: DeletedRecord, restore: boolean) {
  if (busy.value) return;
  busy.value = true;
  try {
    if (restore) {
      const result = await deletedRecordApi.restore(record.id);
      timeline.invalidateTimelineData();
      const changes = [];
      if (result?.missingMediaCount) changes.push(`有 ${result.missingMediaCount} 张照片已不存在`);
      if (result?.categoryChanged) changes.push('原分类已不存在，笔记已移至「已恢复笔记」');
      if (changes.length) ElMessage.warning('记录已恢复，' + changes.join('；'));
      else ElMessage.success('记录已恢复');
    } else {
      try {
        await confirmChange(
          '将永久删除 ' + record.date + ' 的「' + recordTitle(record) + '」。删除后无法恢复。',
          '彻底删除记录',
          {
            confirmButtonClass: 'danger-confirm',
            confirmButtonText: '彻底删除',
            cancelButtonText: '取消',
            type: 'warning',
          },
        );
      } catch {
        return;
      }
      await deletedRecordApi.remove(record.id);
      ElMessage.success('已彻底删除');
    }
    await load();
  } catch (cause) {
    // 可能已过期，或另一个标签页已处理这条记录。
    if (cause instanceof ApiError && cause.status === 404) await load();
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  if (!auth.user?.trial) void load();
});
</script>

<template>
  <section class="trash-page scroll-page">
    <CatalogToolHeader title="最近删除" :count="total ? total + ' 条记录' : undefined">
      <p v-if="records.length" class="retention">
        <History :size="16" aria-hidden="true" />删除后保留 30 天，到期自动清理
      </p>
    </CatalogToolHeader>
    <CollectionEmpty
      v-if="auth.user?.trial"
      illustration="clock"
      title="体验模式不保留已删除的记录"
      description="在体验模式下删除的记录无法恢复。"
    />
    <AppLoading v-else-if="loading && !records.length" text="正在读取最近删除的记录…" />
    <div v-else-if="failed" role="alert">
      暂时无法读取记录。<button class="quiet-button" @click="load">重试</button>
    </div>
    <CollectionEmpty
      v-else-if="!records.length"
      illustration="clock"
      title="最近没有删除的记录"
      description="删除的记录会在这里保留 30 天，到期自动清理。"
    />
    <ul :inert="loading" :aria-busy="loading" v-else class="trash-list scroll-content">
      <li v-for="row in records" :key="row.id">
        <div class="record-copy">
          <div class="record-meta">
            <span v-if="row.recordType === 'note'" class="kind">知识笔记</span>
            <RecordKind v-else :type="row.recordType" />
            <time :datetime="row.date">{{ row.date }}</time>
            <span v-if="row.photoCount" class="photo-count"
              ><Images :size="14" aria-hidden="true" />{{ row.photoCount }} 张</span
            >
          </div>
          <h2 :title="recordTitle(row)">{{ recordTitle(row) }}</h2>
          <p class="lifetime">
            <time :datetime="row.deletedAt">{{ displayTimestamp(row.deletedAt) }} 删除</time>
            <time :datetime="row.expiresAt">{{ displayTimestamp(row.expiresAt) }} 到期</time>
          </p>
        </div>
        <div class="actions">
          <button class="quiet-button restore" type="button" :disabled="busy" @click="act(row, true)">
            <Undo2 :size="16" aria-hidden="true" />恢复
          </button>
          <AppPopover title="记录操作" :width="160" compact>
            <template #trigger><Ellipsis :size="17" aria-hidden="true" />更多</template>
            <template #default="{ close }">
              <button
                class="danger"
                type="button"
                :disabled="busy"
                @click="
                  close();
                  act(row, false);
                "
              >
                <Trash2 :size="16" aria-hidden="true" />彻底删除
              </button>
            </template>
          </AppPopover>
        </div>
      </li>
    </ul>
    <AppPagination
      :inert="loading"
      :page="page"
      :page-size="pageSize"
      :total="total"
      @change="changePage"
    />
  </section>
</template>

<style scoped>
.retention,
.record-meta,
.lifetime {
  margin: 0;
  color: var(--muted);
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}
.retention,
.record-meta,
.lifetime,
.photo-count,
.actions,
.actions button,
.actions :deep(.popover-trigger) {
  display: flex;
  align-items: center;
  gap: 7px;
}
.trash-list {
  list-style: none;
  margin: 0;
  padding: 0 clamp(16px, 3vw, 30px);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--sheet);
  box-shadow: var(--shadow-card);
}
.trash-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 0;
}
.trash-list li + li {
  border-top: 1px solid var(--line);
}
.record-copy {
  min-width: 0;
}
.record-meta {
  gap: 13px;
}
.record-meta time {
  color: var(--ink-2);
}
.photo-count {
  gap: 5px;
}
.trash-list h2 {
  margin: 5px 0;
  color: var(--ink);
  font: 600 19px/1.5 var(--font-serif);
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.lifetime {
  flex-wrap: wrap;
  gap: 2px 16px;
  font-size: 13px;
}
.actions {
  flex: none;
  gap: 12px;
}
.actions .restore,
.actions :deep(.popover-trigger) {
  min-height: 38px;
  padding: 6px 15px;
  border-radius: 11px;
  font: 500 14px/1.5 var(--font-sans);
}
.actions .restore {
  color: var(--accent-deep);
  border: 1px solid var(--line);
  background: var(--accent-soft);
}
.actions :deep(.popover-trigger) {
  color: var(--ink-2);
  background: transparent;
  border: 1px solid var(--line);
}
.actions :deep(.popover-trigger:is(:hover, [aria-expanded='true'])),
.actions .restore:enabled:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.danger {
  width: 100%;
  padding: 0 12px;
  min-height: 40px;
  border: none;
  background: transparent;
  font: 500 14px/1.6 var(--font-sans);
  color: var(--danger);
  border-radius: 8px;
}
.danger:enabled:hover {
  background: color-mix(in srgb, var(--danger) 10%, transparent);
}
@media (max-width: 800px) {
  .trash-list li {
    gap: 10px;
    padding-block: 14px;
  }
  .actions {
    gap: 6px;
  }
  .actions .restore,
  .actions :deep(.popover-trigger) {
    padding-inline: 10px;
  }
  .lifetime {
    font-size: 12px;
    gap: 2px 10px;
  }
}
</style>
