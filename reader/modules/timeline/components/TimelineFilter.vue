<script setup lang="ts">
import { Check, Layers } from 'lucide-vue-next'
import RecordKind from '@/shared/components/RecordKind.vue'
import { ENTRY_TYPES } from '../types/timeline'
defineProps<{ types?: string; menu?: boolean }>()
defineEmits<{ change: [types?: string] }>()
</script>

<template>
  <div class="timeline-filter" :class="{ menu }" role="group" aria-label="按记录类型筛选">
    <button type="button" :aria-pressed="!types" @click="$emit('change', undefined)"><Layers v-if="menu" :size="16" aria-hidden="true" />全部<Check v-if="menu && !types" class="check" :size="17" aria-hidden="true" /></button>
    <button v-for="type in ENTRY_TYPES" :key="type" type="button"
      :aria-pressed="types?.split(',').includes(type) ?? false"
      @click="$emit('change', type)"><RecordKind :type="type" /><Check v-if="menu && types === type" class="check" :size="17" aria-hidden="true" /></button>
  </div>
</template>

<style scoped>
.timeline-filter { display: flex; flex-wrap: wrap; gap: 4px 12px; }
button { min-height: 36px; border:0; border-bottom:2px solid transparent; background: transparent; color: var(--muted); padding:5px 2px; display:inline-flex; align-items:center; white-space: nowrap; }
button:hover { color: var(--ink); background: var(--bg-soft); }
button[aria-pressed="true"] { color: var(--accent-deep); border-color: var(--accent); font-weight: 600; }
.menu { display:grid; gap:4px; }
.menu button { border:none; gap:9px; padding:8px 10px; border-radius:9px; min-height:42px; font:550 14px var(--font-sans); color:var(--ink-2); }
.menu :deep(.kind) { font:inherit; gap:9px; }
.menu button[aria-pressed=true] { background:var(--accent); color:var(--on-accent); }
.menu button[aria-pressed=true] :deep(.kind) { color:inherit; }
.check { margin-left:auto; }
</style>
