<script setup>
import { nextTick, onMounted, ref } from 'vue';
import { ArrowLeft, CalendarDays } from 'lucide-vue-next';
import CalendarMonth from '@/shared/components/CalendarMonth.vue';
import { localDate } from '../common';

const props = defineProps({ date: String });
defineEmits(['back', 'select']);
const month = ref(props.date.slice(0, 7));
const calendar = ref();
onMounted(() => nextTick(() => calendar.value?.querySelector('[aria-pressed=true]')?.focus()));
</script>

<template>
  <div ref="calendar" class="quick-calendar" aria-label="选择记录日期" role="group">
    <div class="quick-bar">
      <button type="button" aria-label="返回随手记" @click="$emit('back')">
        <ArrowLeft />记录日期
      </button>
      <button type="button" class="today" @click="$emit('select', localDate())">
        <CalendarDays />今天
      </button>
    </div>
    <CalendarMonth
      :month="month"
      :from="date"
      @change="month = $event"
      @select="$emit('select', $event)"
    />
  </div>
</template>

<style scoped>
.quick-calendar {
  --accent-soft: var(--wash);
  --accent-deep: var(--accent);
  --on-accent: var(--invert);
  --font-serif: var(--serif);
  --font-sans: 'Microsoft YaHei UI', sans-serif;
  --font-numeral: Georgia, serif;
  --muted: var(--dim);
  --warm: var(--gold);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-height: 0;
  height: 100%;
  overflow: auto;
}
.quick-calendar .today {
  color: var(--accent);
  font-size: 13px;
}
.quick-calendar :deep(.calendar-month) {
  width: min(100%, 550px);
  margin: 0 auto;
  padding-block: 6px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: 405px;
}
.quick-calendar :deep(.month-head) {
  margin-bottom: 0;
}
.quick-calendar :deep(.days button) {
  min-height: 0;
  padding: 0;
}
.quick-calendar :deep(.days span) {
  padding: 3px 0 4px;
  line-height: 16px;
}
.quick-calendar :deep(.months button) {
  min-height: 0;
  padding: 0;
}
.quick-calendar :deep(.month-name input) {
  padding: 0;
  min-height: 0;
  height: 30px;
  font: 600 17px var(--serif);
  color: var(--ink);
}
.quick-calendar :deep(.month-head button) {
  padding: 0;
  min-height: 32px;
  height: 32px;
}
.quick-calendar :deep(.days [aria-pressed='true']),
.quick-calendar :deep(.months [aria-pressed='true']) {
  color: var(--invert);
  background: var(--accent);
}
.quick-calendar :deep(.days) {
  grid-template-rows: auto;
  grid-auto-rows: minmax(0, 1fr);
}
.quick-calendar :deep(.months) {
  margin: 0;
  grid-template-rows: repeat(4, minmax(0, 1fr));
}
@media (max-height: 310px) {
  .quick-calendar :deep(.calendar-month) {
    padding: 2px 0;
    font-size: 13px;
  }
  .quick-calendar :deep(.month-head button),
  .quick-calendar :deep(.month-name input) {
    height: 27px;
    min-height: 0;
  }
  .quick-calendar :deep(.days) {
    row-gap: 0;
  }
  .quick-calendar :deep(.days span) {
    padding: 0;
    line-height: 17px;
  }

  .quick-calendar :deep(.months) {
    padding-block: 5px;
    gap: 4px;
  }
}
</style>
