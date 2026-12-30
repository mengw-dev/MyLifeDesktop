<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import {
  ArrowLeft, CalendarDays, ChevronRight, CircleHelp, Flag, History, ScanLine, SlidersHorizontal,
} from 'lucide-vue-next'
import type { LifeStage } from '@/shared/types/entities'
import LifeStageSelect from '@/modules/life-stage/components/LifeStageSelect.vue'
import SceneMotionSwitch from './scenery/SceneMotionSwitch.vue'
import AppPopover from '@/shared/components/AppPopover.vue'
import CalendarMonth from '@/shared/components/CalendarMonth.vue'
import { todayKey, validDateKey } from '@/shared/utils/date'
import { ENTRY_TYPES } from '../types/timeline'

const props = defineProps<{
  visible: boolean
  types?: string
  stageId?: string
  recorded?: Set<string>
  matching?: Set<string>
  currentDate: string
  busy: boolean
  error: string
  eventYear?: number
}>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  filter: [types?: string]
  stage: [stage?: LifeStage]
  locate: [date: string]
  overview: []
  recent: []
  events: []
}>()
type Section = 'options' | 'calendar' | 'help'
const section = ref<Section>('options')
const title = computed(() => ({ options: '浏览选项', calendar: '定位日期', help: '浏览帮助' })[section.value])
const month = ref('')
const typed = ref('')
const calendar = ref<InstanceType<typeof CalendarMonth>>()
const targetDate = computed(() => typed.value.trim().replace(/[./]/g,'-')
  .replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'))
const valid = computed(() => validDateKey(targetDate.value))
function browseMonth(next: string) {
  month.value = next
  typed.value = ''
}
function previewDate(event: Event) {
  typed.value = (event.target as HTMLInputElement).value
  if (valid.value) {
    month.value = targetDate.value.slice(0,7)
    calendar.value?.showDays()
  }
}
const calendarButton = ref<HTMLButtonElement>()
const helpButton = ref<HTMLButtonElement>()
const backButton = ref<HTMLButtonElement>()

watch(() => props.visible, () => { section.value = 'options' })

async function showSection(next: Section) {
  const previous = section.value
  if (next === 'calendar') browseMonth(props.currentDate.slice(0, 7))
  section.value = next
  await nextTick()
  const target = next !== 'options' ? backButton : previous === 'help' ? helpButton : calendarButton
  target.value?.focus()
}
function handleEscape(event: KeyboardEvent) {
  if (section.value === 'options' || event.defaultPrevented) return
  event.preventDefault()
  event.stopPropagation()
  showSection('options')
}
</script>

<template>
  <AppPopover class="browse" :model-value="visible" :title="title"
    @keydown.esc="handleEscape" @update:model-value="emit('update:visible', $event)">
    <template #trigger>浏览选项<span v-if="types || stageId"> · 已筛选</span></template>
    <template #heading>
      <h2>
        <SlidersHorizontal v-if="section === 'options'" :size="17" aria-hidden="true" />
        <button v-else ref="backButton" type="button" aria-label="返回浏览选项" @click="showSection('options')">
          <ArrowLeft :size="18" aria-hidden="true" />
        </button>
        {{ title }}
      </h2>
    </template>
    <div v-if="section === 'calendar'" class="picker">
      <CalendarMonth ref="calendar" :month="month" :from="valid ? targetDate : currentDate" :recorded="recorded" :matching="matching"
        @change="browseMonth" @select="emit('locate', $event)" />
      <div class="picker-actions">
        <input :value="typed" inputmode="numeric" maxlength="10" aria-label="输入定位日期" placeholder="日期，如 20240518"
          :aria-invalid="!!typed && !valid" @input="previewDate"
          @keydown.enter.prevent="!$event.isComposing && valid && emit('locate',targetDate)" />
        <button type="button" class="go-date primary-link" :disabled="!valid" @click="emit('locate',targetDate)">定位</button>
        <button type="button" class="quiet-button" @click="emit('locate', todayKey())">今天</button>
      </div>
      <p v-if="typed && !valid" class="date-issue" role="status">请输入有效日期，例如 20240518。</p>
    </div>
    <slot v-else-if="section === 'help'" name="help" />
    <div v-else class="journey-options">
      <div class="group">
        <div class="row">
          <span>内容类型</span>
          <div class="segments" role="group" aria-label="内容类型">
            <button type="button" :aria-pressed="!types" @click="emit('filter', undefined)">全部</button>
            <button v-for="type in ENTRY_TYPES" :key="type" type="button" :aria-pressed="types === type"
              @click="emit('filter', type)">{{ type === 'diary' ? '日记' : '事件' }}</button>
          </div>
        </div>
        <LifeStageSelect v-if="visible" class="row" :model-value="stageId ?? ''" empty-label="全部阶段"
          @select="emit('stage', $event)" />
      </div>
      <div class="group">
        <button ref="calendarButton" type="button" class="pick-date row" :disabled="busy" @click="showSection('calendar')">
          <span>定位日期</span>
          <span class="date-value"><CalendarDays :size="16" aria-hidden="true" />
            <time :datetime="currentDate">{{ currentDate.replaceAll('-', ' / ') }}</time>
            <ChevronRight :size="16" aria-hidden="true" />
          </span>
        </button>
        <div class="destinations">
          <button type="button" :disabled="busy" @click="emit('overview')"><ScanLine :size="16" />全览长卷</button>
          <button type="button" :disabled="busy" @click="emit('recent')"><History :size="16" />回到最近记录</button>
          <button v-if="eventYear" class="events" type="button" @click="emit('events')"><Flag :size="16" />{{ eventYear }} 年事件</button>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
        <p v-if="busy" role="status">正在定位你的记录…</p>
      </div>
      <div class="group display">
        <div class="row"><span>阅读模式</span><slot /></div>
        <div class="secondary">
          <SceneMotionSwitch />
          <button ref="helpButton" class="help" type="button" @click="showSection('help')">
            <CircleHelp :size="16" aria-hidden="true" />浏览帮助<ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </AppPopover>
</template>

<style scoped>
.browse :deep(.popover-panel) { padding: 14px 19px 10px; border-radius: 18px; }
.browse :deep(.popover-panel > header) { margin: 0 -5px 2px 0; }
h2, h2 button, .date-value, .destinations button, .help, .picker-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
h2 { margin: 0; font: 650 16px/1.5 var(--font-sans); }
h2 > svg, .date-value svg, .destinations svg { color: var(--accent-deep); }
h2 button, .pick-date, .destinations button, .help, .segments button {
  color: inherit;
  border: 0;
  background: transparent;
  padding: 0;
  border-radius: 9px;
  font: inherit;
}
h2 button { justify-content: center; width: 32px; height: 32px; margin-left: -6px; }
.journey-options { color: var(--ink-2); font: 500 14px/1.5 var(--font-sans); }
.group { display: grid; gap: 10px; padding: 14px 0; border-bottom: 1px solid var(--line); }
.row {
  width: 100%;
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  text-align: left;
}
.row :deep(.el-select) { margin-top: 0; min-width: 0; }
.row :deep(.el-select__wrapper), .date-value {
  border-radius: 10px;
  min-height: 40px;
  background: color-mix(in srgb, var(--bg) 70%, var(--surface));
  box-shadow: inset 0 0 0 1px var(--line);
}
.row :deep(.el-select__wrapper:hover), .row :deep(.el-select__wrapper.is-focused),
.pick-date:enabled:hover .date-value { box-shadow: inset 0 0 0 1px var(--accent); }
.segments, .display :deep(.reading-mode) {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  border: 1px solid var(--line);
  border-radius: 11px;
  padding: 3px;
  background: color-mix(in srgb, var(--bg) 70%, var(--surface));
}
.segments button, .display :deep(.reading-mode button) {
  min-height: 32px;
  border: none;
  color: var(--ink-2);
  font: 500 13px/1.5 var(--font-sans);
  border-radius: 8px;
}
.segments button:hover, .display :deep(.reading-mode button:hover),
h2 button:hover, .help:hover, .destinations button:enabled:hover { color: var(--accent-deep); background: var(--accent-soft); }
.segments button[aria-pressed=true], .display :deep(.reading-mode button[aria-pressed=true]) {
  color: var(--on-accent);
  background: var(--accent);
  font-weight: 650;
}
.date-value { padding: 0 12px; color: var(--ink); font-variant-numeric: tabular-nums; }
.date-value svg:last-child, .help svg:last-child { margin-left: auto; }
.destinations { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.destinations button {
  min-height: 38px;
  justify-content: center;
  border: 1px solid var(--line);
  font-size: 13px;
}
.destinations .events { grid-column: 1 / -1; }
.display { gap: 4px; padding-bottom: 0; border: 0; }
.secondary :deep(.scene-motion) { min-height:51px; padding-bottom:7px; border-bottom:1px solid var(--line); border-radius:0; }
.display :deep(.scene-motion) { font-weight: 500; }
.help { width: calc(100% + 12px); margin: 6px -6px 0; padding: 0 6px; min-height: 36px; font-size: 13px; }
button:disabled { opacity: .6; cursor: not-allowed; }
.picker-actions, p { color: var(--muted); font-size: 13px; margin: 0; }
p[role=alert] { color: var(--danger); }
.picker-actions { justify-content: space-between; border-top: 1px solid var(--line); margin: 12px 0 2px; padding-top: 12px; }
.picker { padding-top: 10px; }
.picker-actions input { flex:1; min-width:0; width:0; height:38px; background:var(--bg-soft); padding:0 10px; color:var(--ink); border-radius:10px; font:var(--type-meta); font-variant-numeric:tabular-nums; border:1px solid var(--line) }
.picker-actions input:focus { border-color:var(--accent); outline:none }
.picker-actions input[aria-invalid=true] { border-color:var(--danger) }
.picker-actions input::placeholder { color:var(--muted) }
.picker-actions button { font-size:13px; min-height:38px; padding:5px 14px; border-radius:10px }
.date-issue { margin-top:5px; color:var(--danger); font:var(--type-meta) }
@media (max-height: 620px) {
  .group { padding-block: 8px; gap: 6px; }
  .display { gap: 0; }
  .secondary { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  .secondary :deep(.scene-motion) { width:auto; border:0; padding:0; min-height:42px; }
  .help { width:auto; margin:0 -5px 0 0; }
  .destinations:has(.events) { grid-template-columns: 1fr 1.2fr 1fr; gap:5px; }
  .destinations .events { grid-column:auto; }
  .destinations:has(.events) svg { display:none; }
  .destinations button { font-size:12px; }
  .picker :deep(.days button) { min-height:27px; font-size:13px }
  .picker :deep(.days) { gap:1px 0 }
  .picker :deep(.days span) { padding:2px 0 4px }
  .picker :deep(.days .day-dot) { bottom:1px; width:4px; height:4px }
  .picker :deep(.date-legend) { margin-top:5px }
  .picker :deep(.month-head) { margin-bottom:2px }
  .picker :deep(.month-head button),.picker :deep(.month-head input) { min-height:32px; height:32px }
  .picker :deep(.months button) { min-height:37px }
  .picker-actions input,.picker-actions button { height:34px; min-height:34px }
  .picker-actions { margin-top:6px; padding-top:6px; }
  .picker { padding-top:2px; }
}
@media (pointer: coarse) {
  .segments button, .display :deep(.reading-mode button), .date-value, .destinations button, .help { min-height: 44px; }
}
</style>
