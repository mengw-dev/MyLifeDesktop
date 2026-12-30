<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { nextTick, ref, useId, watch } from 'vue'
const props = withDefaults(defineProps<{ title: string; width?: number; compact?: boolean }>(), { width:360 })
const open = defineModel<boolean>({ default:false })
const root = ref<HTMLElement>(), trigger = ref<HTMLButtonElement>(), panel = ref<HTMLElement>()
const id = useId(), left = ref(16), top = ref(70), maxHeight = ref(0)
function positionPanel() {
  if (!open.value || !trigger.value) return
  const rect = trigger.value.getBoundingClientRect(), width = Math.min(props.width, innerWidth - 32)
  left.value = Math.max(16, Math.min(innerWidth - width - 16, rect.right - width))
  // 长面板留在空间较大的一侧，短窗由面板自身滚动，避免遮住入口与标题栏。
  const height = panel.value ? panel.value.scrollHeight + 2 : 320
  const below = innerHeight - rect.bottom - 26
  const above = rect.top - 26
  const placeBelow = below >= height || below >= above
  maxHeight.value = Math.max(0, placeBelow ? below : above)
  top.value = placeBelow ? rect.bottom + 10 : Math.max(16, rect.top - height - 10)
}
function closePopover(restore = true) { open.value = false; if (restore) trigger.value?.focus({preventScroll:true}) }
function handleOutsidePointerDown(e: PointerEvent) { if (open.value && !root.value?.contains(e.target as Node)) closePopover(false) }
function handleEscapeKey(e: KeyboardEvent) { if (open.value && !e.defaultPrevented && e.key === 'Escape') { e.preventDefault(); closePopover() } }
watch(open, async (value, _previous, onCleanup) => {
  if (value) {
    let current = true
    const observer = new ResizeObserver(positionPanel)
    onCleanup(() => {
      current = false
      observer.disconnect()
      document.removeEventListener('pointerdown', handleOutsidePointerDown)
      document.removeEventListener('keydown', handleEscapeKey)
      window.removeEventListener('resize', positionPanel)
      window.removeEventListener('scroll', positionPanel, true)
    })
    await nextTick()
    if (!current || !open.value || !panel.value) return
    document.addEventListener('pointerdown', handleOutsidePointerDown)
    document.addEventListener('keydown', handleEscapeKey)
    window.addEventListener('resize', positionPanel)
    window.addEventListener('scroll', positionPanel, true)
    positionPanel()
    observer.observe(panel.value)
    if (!panel.value.contains(document.activeElement)) {
      const target = props.compact ? panel.value.querySelector<HTMLElement>('button:enabled, a[href]') : null
      const focusTarget = target ?? panel.value
      focusTarget.focus({preventScroll:true})
    }
  }
  else if (root.value?.contains(document.activeElement)) { await nextTick(); trigger.value?.focus({preventScroll:true}) }
}, { immediate: true })
</script>
<template>
  <div ref="root" class="popover-anchor">
    <button ref="trigger" type="button" class="popover-trigger" :aria-expanded="open" :aria-controls="open ? id : undefined" @click="open = !open"><slot name="trigger">{{ title }}</slot></button>
    <section v-if="open" :id="id" ref="panel" class="popover-panel" :class="{ compact }" role="region" :aria-label="title" tabindex="-1" data-no-camera
      @toggle.capture="positionPanel"
      :style="{left:left+'px',top:top+'px',width:`min(${width}px, calc(100vw - 32px))`,maxHeight:maxHeight ? maxHeight+'px' : undefined}">
      <header v-if="!compact"><slot name="heading"><h2>{{ title }}</h2></slot><button type="button" class="popover-close" :aria-label="'关闭'+title" @click="closePopover()"><X :size="18" aria-hidden="true" /></button></header>
      <slot :close="closePopover" />
    </section>
  </div>
</template>
<style scoped>
.popover-trigger { min-height:38px; border:1px solid var(--line-strong); border-radius:8px; padding:6px 12px; color:var(--ink-2); background:var(--bg); font:inherit; white-space:nowrap; }.popover-trigger[aria-expanded=true] { background:var(--accent-soft); }
.popover-panel { position:fixed; z-index:80; overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; padding:16px; border:1px solid var(--line); border-radius:14px; background:var(--surface); box-shadow:var(--shadow-pop); color:var(--ink); text-align:left; transform-origin: top right; }
:root:not(.reduce-motion) .popover-panel { animation: ml-panel-in 0.22s var(--ease-out) both; }
header { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; gap:12px; }h2 { margin:0; font:600 16px/1.5 var(--font-sans); }.popover-close { display:grid; place-items:center; flex:none; border:0; background:none; color:var(--muted); width:32px; height:32px; border-radius:9px; }.popover-close:hover { color:var(--ink); background:var(--accent-soft); }
.popover-panel.compact { padding:6px; border-radius:12px; }
</style>
