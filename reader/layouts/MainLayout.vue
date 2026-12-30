<script setup lang="ts">
import ReadingLight from '@/shared/components/ReadingLight.vue'
import { computed, inject, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/shared/components/AppHeader.vue'

import { bookPassageKey } from '@/modules/yearbook/useBookPassage'

const passage = inject(bookPassageKey)!
const route = useRoute()
const immersive = computed(() => Number(route.meta.depth) >= 1 && Number(route.meta.depth) <= 3)
// 导航切换不淡出整个版心，保留书本自身的开合、翻页与缩放。
const instant = ref(false)
watch(()=>route.name,(to,from)=>{
  instant.value = [to,from].some(name=>name==='account-settings' || name==='search')
},{flush:'sync'})
const transition = ref('fade')
watch(() => Number(route.meta.depth ?? 1), (to, from) => {
  transition.value = to > from ? 'zoom-in' : to < from ? 'zoom-out' : 'fade'
})
</script>

<template>
  <div class="main-shell" :class="{ immersive, 'content-shell': route.meta.dayWorkspace || route.name === 'search' || route.name === 'account-settings' }">
  <ReadingLight v-if="!immersive" />
  <AppHeader />
  <main id="main-content" class="main-body">
    <RouterView v-slot="{ Component, route: current }">
      <Transition v-bind="passage" :name="transition" :css="passage.css !== false && !instant">
        <component :is="Component" :key="Number(current.meta.depth) <= 3 ? 'timeline-journey' : current.path" />
      </Transition>
    </RouterView>
  </main>
  </div>
</template>

<style scoped>
.main-shell { isolation: isolate; }
.main-shell:has(.search-page.yearbook-frame) {
  display:grid; height:var(--page-height); min-height:calc(var(--header-height) + 375px);
  grid-template-rows:auto minmax(0,1fr);
}
.main-body:has(.search-page.yearbook-frame) { display:flex; min-height:0; }
.main-body { min-height: calc(var(--page-height) - var(--header-height)); }
.main-shell.immersive, .main-shell:has(.day-page.yearbook-frame) { display:grid; grid-template-rows:auto minmax(0,1fr); min-height:var(--page-height); }
.main-shell:has(.day-page.yearbook-frame) { height:var(--page-height); min-height:calc(var(--header-height) + 335px); }
.immersive .main-body, .main-body:has(.day-page.yearbook-frame) { display:flex; min-height:0; }
@media (min-width:681px) and (min-height:460px) {
  .content-shell {
    display:grid;
    height:var(--page-height);
    grid-template-rows:auto minmax(0,1fr);
  }
  .content-shell .main-body {
    display:flex;
    min-height:0;
  }
}
/* 矮屏让时间线按剩余高度铺开；极矮窗口保留页面滚动，避免压扁纸页。 */
@media(max-height:615px) {
  .immersive .main-body { min-height:285px; }
}
</style>
