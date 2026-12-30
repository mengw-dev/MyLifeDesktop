<script setup lang="ts">
import { ArrowLeft, ArrowRight, Minus, Plus, MoveHorizontal, ZoomIn, BookOpen } from 'lucide-vue-next'
import type { useJourneyCamera } from '../composables/useJourneyCamera'
defineProps<{ camera: ReturnType<typeof useJourneyCamera> }>()
</script>
<template>
  <div class="journey-help">
    <section>
      <MoveHorizontal aria-hidden="true" />
      <h3>移动长卷</h3>
      <kbd aria-label="左方向键"><ArrowLeft /></kbd><kbd aria-label="右方向键"><ArrowRight /></kbd>
      <p>按住鼠标左键左右拖动，或选中长卷后按方向键。</p>
    </section>
    <section>
      <ZoomIn aria-hidden="true" />
      <h3>切换年、月、日</h3>
      <kbd aria-label="加号"><Plus /></kbd><kbd aria-label="减号"><Minus /></kbd>
      <p>滚动鼠标滚轮或按加减键缩放。点年份或月份也能逐层展开。</p>
    </section>
    <section>
      <BookOpen aria-hidden="true" />
      <h3>阅读当天记录</h3>
      <p>点日期或标题打开正文。点星点或照片，可把这一天移到长卷中央。</p>
    </section>
    <div role="group" aria-label="辅助导航">
      <button type="button" @click="camera.panByPixels(-300)"><ArrowLeft />向前</button>
      <button type="button" @click="camera.panByPixels(300)"><ArrowRight />向后</button>
      <button type="button" @click="camera.zoomByFactor(1.8)"><Plus />放大</button>
      <button type="button" @click="camera.zoomByFactor(1/1.8)"><Minus />缩小</button>
    </div>
  </div>
</template>
<style scoped>
section { display:grid; grid-template-columns:26px 1fr auto auto; gap:4px 6px; align-items:center; padding:13px 0; border-bottom:1px solid var(--line) }
h3 { margin:0; font:600 15px/1.5 var(--font-sans) }
p { grid-column:2/-1; margin:0; color:var(--ink-2); font:400 13px/1.75 var(--font-sans); text-wrap:pretty }
svg { width:17px; height:17px; color:var(--accent-deep) }
section > svg { justify-self:center; color:var(--warm) }
kbd { display:grid; place-items:center; width:25px; height:22px; border-radius:6px; border:1px solid var(--line); background:var(--bg); box-shadow:0 1px var(--line) }
kbd svg { width:14px; height:14px }
[role=group] { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; padding:14px 0 6px }
button { display:flex; align-items:center; justify-content:center; gap:4px; padding:0; min-height:38px; border-radius:9px; border:1px solid var(--line); background:none; color:var(--ink-2); font:500 13px var(--font-sans) }
button:hover { color:var(--accent-deep); background:var(--accent-soft) }
@media (max-height:620px) {
  section { padding:7px 0; gap:2px 5px }
  p { line-height:1.58 }
  h3 { font-size:14px }
  [role=group] { padding:9px 0 3px }
}
</style>
