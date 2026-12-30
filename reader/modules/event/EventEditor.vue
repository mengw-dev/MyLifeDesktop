<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import DayRecordDialog from '@/modules/timeline/components/DayRecordDialog.vue'
import { useTimelineStore } from '@/modules/timeline/stores/timeline'

import { todayKey } from '@/shared/utils/date'

const route = useRoute()
const creating = route.name === 'library-event-new'
const date = creating ? todayKey() : undefined
const router = useRouter()
const timeline = useTimelineStore()

function cancel() {
  const previous = window.history.state?.back
  if (typeof previous === 'string' && router.resolve(previous).name === 'library') router.back()
  else void router.replace({ name: 'library', query: route.query })
}

function saved(entry: { id: string; date: string }) {
  timeline.invalidateTimelineData()
  ElMessage.success('已保存')
  void router.replace({ name: 'library', query: {
    ...route.query, item: 'event-' + entry.id, focusDate: entry.date, cursor: undefined,
  } })
}
</script>

<template>
  <DayRecordDialog page type="event" :record-id="creating ? undefined : String(route.params.id)" :date="date"
    @close="cancel" @saved="saved" @recheck="timeline.invalidateTimelineData()">
    <template #tools><slot name="tools" /></template>
  </DayRecordDialog>
</template>
