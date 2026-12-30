<script setup lang="ts">
import { Check, CircleSlash2 } from 'lucide-vue-next';
import { Pouring } from '@element-plus/icons-vue';
import { ref } from 'vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import WeatherLabel from '@/shared/components/WeatherLabel.vue';
import { weatherLabels, type WeatherCode } from '@/shared/types/weather';

const code = defineModel<WeatherCode | null>();
const open = ref(false);
function select(value: WeatherCode | null) {
  code.value = value;
  open.value = false;
}
</script>

<template>
  <button
    type="button"
    class="pick"
    aria-haspopup="dialog"
    :aria-expanded="open"
    :aria-label="code ? '天气，' + weatherLabels[code] : '添加天气'"
    @click="open = true"
  >
    <WeatherLabel v-if="code" :key="code" :code="code" />
    <span v-else>＋ 天气</span>
  </button>
  <AppDialog :icon="Pouring" :visible="open" title="那时的天气" width="504px" @close="open = false">
    <div class="choices" role="group" aria-label="选择天气">
      <button
        v-for="(_, key) in weatherLabels"
        :key="key"
        type="button"
        :data-weather="key"
        :aria-pressed="key === code"
        @click="select(key)"
      >
        <WeatherLabel :code="key" still />
        <Check v-if="key === code" class="tick" :size="15" aria-hidden="true" />
      </button>
      <button type="button" :aria-pressed="!code" @click="select(null)">
        <CircleSlash2 :size="22" aria-hidden="true" />不记录
        <Check v-if="!code" class="tick" :size="15" aria-hidden="true" />
      </button>
    </div>
  </AppDialog>
</template>

<style scoped>
button {
  border: 0;
  background: none;
  min-height: 44px;
  border-radius: 10px;
  color: var(--muted);
  font: var(--type-meta);
}
.pick {
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 5px 12px;
}
.choices {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.choices button {
  position: relative;
  min-height: 86px;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  gap: 6px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--bg-soft);
  color: var(--ink-2);
  font: 500 14px/1.5 var(--font-sans);
}
.choices .weather {
  gap: 6px;
  flex-direction: column;
  font: inherit;
  color: inherit;
}
.choices :deep(.weather svg) {
  width: 25px;
  height: 25px;
  color: var(--weather-ink, var(--warm));
}
.choices button:is([data-weather='FOG'], [data-weather='OVERCAST'], [data-weather='WINDY']) {
  --weather-ink: var(--muted);
}
.choices button:is([data-weather$='RAIN'], [data-weather$='SNOW']) {
  --weather-ink: color-mix(in srgb, #509bd9 68%, var(--ink));
}
.choices button[data-weather='THUNDERSTORM'] {
  --weather-ink: var(--accent-deep);
}
.tick {
  position: absolute;
  top: 6px;
  right: 6px;
}
button.pick:hover,
.choices button:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.choices button[aria-pressed='true'] {
  color: var(--on-accent);
  background: var(--accent);
  border-color: transparent;
}
.choices button[aria-pressed='true'] :deep(.weather svg) {
  color: inherit;
}
.choices button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -3px;
}
.choices button[aria-pressed='true']:focus-visible {
  outline-color: var(--on-accent);
}
@media (max-height: 620px) {
  .choices button {
    min-height: 74px;
  }
}
</style>
