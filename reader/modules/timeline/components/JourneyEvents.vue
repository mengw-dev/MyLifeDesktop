<script setup lang="ts">
import { Flag } from '@element-plus/icons-vue';
import { ref, watch } from 'vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import ResourceState from '@/shared/components/ResourceState.vue';
import EntrySummary from './EntrySummary.vue';
import TimelinePager from './TimelinePager.vue';
import { useTimeline } from '../composables/useTimeline';
const props = defineProps<{ year: number; visible: boolean }>();
defineEmits<{ close: [] }>();
const page = ref(1),
  timeline = useTimeline();
watch(
  () => props.year,
  () => {
    page.value = 1;
  },
);
const { data, loading, error, retry } = timeline.load(() => timeline.year(props.year, page.value));
</script>
<template>
  <AppDialog
    width="626px"
    :icon="Flag"
    :visible="visible"
    :title="year + ' 年的重要时刻'"
    @close="$emit('close')"
  >
    <template #header-actions>
      <span v-if="data?.eventPagination.total" class="event-count"
        >{{ data.eventPagination.total }} 件</span
      >
    </template>
    <ResourceState :loading="loading" :error="error" @retry="retry">
      <template v-if="data">
        <p v-if="!data.eventPagination.total" class="event-empty">这一年还没有匹配的重要事件。</p>
        <ol v-else class="event-list" :key="page" aria-label="按日期排列的重要事件">
          <li v-for="entry in data.events" :key="entry.id">
            <EntrySummary :entry="entry" show-date />
          </li>
        </ol>
      </template>
    </ResourceState>
    <template v-if="data && data.eventPagination.pages > 1" #footer>
      <TimelinePager :page="data.eventPagination" label="年度事件分页" @change="page = $event" />
    </template>
  </AppDialog>
</template>

<style scoped>
:global(.app-scroll-dialog .el-dialog__header:has(.event-count)) {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 10px;
}
.event-count {
  font: var(--type-meta);
  color: var(--muted);
}
.event-empty {
  margin: 24px 0;
  text-align: center;
  color: var(--muted);
}
.event-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.event-list li + li {
  border-top: 1px solid var(--line);
}
.timeline-pager {
  margin: 0;
}
</style>
