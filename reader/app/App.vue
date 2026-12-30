<script setup lang="ts">
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { finder } from '@/modules/search/finder'
import { provide, defineAsyncComponent, ref, shallowRef } from 'vue'
import { bookPassageKey, useBookPassage } from '@/modules/yearbook/useBookPassage'
import { useRoute, useRouter } from 'vue-router'
import DateField from '@/shared/components/DateField.vue'
import { validDateKey } from '@/shared/utils/date'

const router = useRouter()
const route = useRoute()
const jump = ref<InstanceType<typeof DateField>>()
const recorded = shallowRef<Set<string>>()
function openDate(days: Set<string>) {
  recorded.value = days
  const current = route.params.date || route.query.center
  jump.value?.show(typeof current === 'string' && validDateKey(current) ? current : '')
}
defineExpose({ openDate })

const QuickFinder = defineAsyncComponent(() => import('@/modules/search/components/QuickFinder.vue'))
const { props } = useBookPassage()
provide(bookPassageKey, props)
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <RouterView />
    <DateField ref="jump" dialog-only required label="打开日期" model-value="" :recorded="recorded"
      @update:model-value="router.push({ name: 'timeline-day', params: { date: $event } })"
      @closed="recorded = undefined" />
    <QuickFinder v-if="finder" />
  </ElConfigProvider>
</template>
