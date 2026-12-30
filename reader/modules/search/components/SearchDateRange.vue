<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Calendar, Close } from '@element-plus/icons-vue';
import { ArrowLeftRight } from 'lucide-vue-next';
import CalendarMonth from '@/shared/components/CalendarMonth.vue';
import { todayKey, validDateKey, parseDateKey, toDateKey } from '@/shared/utils/date';

type Side = 'from' | 'to';
const from = defineModel<string>('from', { required: true });
const to = defineModel<string>('to', { required: true });
const sides = ['from', 'to'] as const;
const labels = { from: '开始日期', to: '结束日期' };
const values = { from, to };
const active = ref<Side>('from');
const calendar = ref<InstanceType<typeof CalendarMonth>>();
const initial = [from.value, to.value].find(validDateKey) || todayKey();
const month = ref(initial.slice(0, 7));
const invalid = computed(() =>
  sides.some((side) => values[side].value && !validDateKey(values[side].value)),
);
const reversed = computed(() => !invalid.value && from.value && to.value && from.value > to.value);

function focusMonth(date: string) {
  month.value = date.slice(0, 7);
  calendar.value?.showDays();
}
function begin(side: Side) {
  active.value = side;
  const date = values[side].value;
  if (validDateKey(date)) focusMonth(date);
}
function typeDate(side: Side, event: Event) {
  const value = (event.target as HTMLInputElement).value
    .trim()
    .replace(/[./]/g, '-')
    .replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  values[side].value = value;
  active.value = side;
  if (validDateKey(value)) focusMonth(value);
}
function pick(date: string) {
  values[active.value].value = date;
  focusMonth(date);
  active.value = active.value === 'from' || (!!from.value && date < from.value) ? 'to' : 'from';
}
function swap() {
  const old = from.value;
  from.value = to.value;
  to.value = old;
  active.value = 'from';
  focusMonth(to.value);
}
function preset(year: boolean) {
  const today = todayKey(),
    start = parseDateKey(today);
  start.setDate(start.getDate() - 29);
  from.value = year ? today.slice(0, 4) + '-01-01' : toDateKey(start);
  to.value = year ? today.slice(0, 4) + '-12-31' : today;
  active.value = 'from';
  focusMonth(today);
}
watch([from, to], () => {
  if (!from.value && !to.value) {
    active.value = 'from';
    focusMonth(todayKey());
  }
});
</script>
<template>
  <div class="search-dates">
    <section class="scope-fields">
      <div class="presets">
        <strong>日期范围</strong>
        <button type="button" @click="preset(false)">近30天</button>
        <button type="button" @click="preset(true)">本年</button>
      </div>
      <div class="dates">
        <div v-for="side in sides" :key="side">
          <label :for="'search-' + side">{{ labels[side] }}</label>
          <div class="field" :class="{ active: active === side }">
            <input
              :id="'search-' + side"
              :value="values[side].value"
              maxlength="10"
              inputmode="numeric"
              autocomplete="off"
              :aria-invalid="!!(reversed || (values[side].value && !validDateKey(values[side].value)))"
              placeholder="年-月-日"
              @input="typeDate(side, $event)"
              @focus="begin(side)"
              @click="begin(side)"
              @keydown.down.prevent="begin(side)"
            />
            <button
              v-if="values[side].value"
              type="button"
              :aria-label="'清除' + labels[side]"
              @click="
                values[side].value = '';
                begin(side);
              "
            >
              <Close />
            </button>
            <button
              v-else
              type="button"
              class="calendar-toggle"
              :aria-label="'选择' + labels[side]"
              @click="begin(side)"
            >
              <Calendar />
            </button>
          </div>
        </div>
      </div>
      <p v-if="reversed" class="warning" role="status">
        结束日期早于开始日期<button type="button" @click="swap">
          <ArrowLeftRight :size="14" />交换日期
        </button>
      </p>
      <p v-else-if="invalid" class="warning" role="status">
        请填写有效日期，如 2024-08-31 或 20240831。
      </p>
      <slot />
    </section>
    <section class="inline-calendar">
      <div class="hint">
        <span aria-live="polite">正在选择{{ labels[active] }}</span
        ><button type="button" @click="pick(todayKey())">今天</button>
      </div>
      <CalendarMonth
        ref="calendar"
        :month="month"
        :from="validDateKey(from) ? from : ''"
        :to="validDateKey(to) ? to : ''"
        @change="month = $event"
        @select="pick"
      />
    </section>
  </div>
</template>
<style scoped>
.search-dates {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(18px, 2.5vw, 28px);
  padding: 4px;
  color: var(--ink-2);
  font: 400 14px/1.5 var(--font-sans);
}
.scope-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 18px;
}
.dates {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
label {
  display: block;
  font-weight: 500;
  margin-bottom: 6px;
}
.field {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-left: 9px;
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  background: var(--bg-soft);
}
.field:focus-within,
.field.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
}
input,
button {
  font: inherit;
  border: 0;
  padding: 0;
  color: var(--accent-deep);
  background: none;
}
input {
  min-width: 0;
  flex: 1;
  height: 40px;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
input:focus-visible {
  outline: none;
}
input::placeholder {
  color: var(--muted);
}
button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 32px;
  min-height: 32px;
  border-radius: 9px;
}
button:hover {
  background: var(--accent-soft);
}
.field button {
  color: var(--muted);
  margin-right: 2px;
}
.field svg {
  width: 16px;
  height: 16px;
}
.hint,
.presets,
.warning {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hint span,
.presets strong {
  margin-right: auto;
}
.hint {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 4px;
}
.hint button,
.warning button {
  padding-inline: 7px;
}
.presets button {
  padding-inline: 12px;
  border: 1px solid var(--line);
}
.warning {
  color: var(--danger);
  margin: 0;
  font-size: 13px;
  justify-content: space-between;
  flex-wrap: wrap;
}
.warning button {
  background: var(--accent-soft);
}
.inline-calendar {
  padding-left: 18px;
  border-left: 1px solid var(--line);
}
.inline-calendar :deep(.days) {
  grid-template-rows: auto repeat(6, 35px);
}
.inline-calendar :deep(.days button) {
  min-height: 35px;
}
@media (max-height: 670px) {
  .scope-fields {
    gap: 13px;
  }
  .inline-calendar :deep(.days) {
    grid-template-rows: auto repeat(6, 30px);
  }
  .inline-calendar :deep(.days button) {
    min-height: 30px;
  }
  .inline-calendar :deep(.days span) {
    padding-block: 3px 4px;
  }
  .inline-calendar :deep(.month-head) {
    margin-bottom: 2px;
  }
  .inline-calendar :deep(.months button) {
    min-height: 36px;
  }
  .hint {
    margin: 0;
  }
}
@media (max-width: 740px) {
  .dates {
    gap: 9px;
  }
  .field input {
    font-size: 14px;
  }
  .field {
    padding-left: 6px;
  }
  .field button {
    min-width: 26px;
  }
}
@media (max-width: 650px) {
  .search-dates {
    grid-template-columns: minmax(0, 1fr);
  }
  .inline-calendar {
    border-left: 0;
    padding: 0;
  }
}
</style>
