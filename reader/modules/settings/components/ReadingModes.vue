<script setup lang="ts">
import ReadingMode from '@/modules/yearbook/components/ReadingMode.vue'
import { sections, useReadingModes } from '@/modules/yearbook/readingModes'

const reading = useReadingModes()
const visibleSections = { journey: sections.journey, library: sections.library }
</script>

<template>
  <section class="modes" aria-label="阅读模式">
    <div>
      <h3>阅读模式</h3>
      <label><input type="checkbox" :checked="reading.unified" @change="reading.sync(!reading.unified)"> 年鉴与记录同步</label>
    </div>
    <p>{{ reading.unified ? '年鉴、记录与搜索同步切换。' : '开启同步后，记录与搜索将沿用年鉴的阅读模式。' }}</p>
    <p>简洁模式直读正文，书页模式按日期编排，保留页码和装帧。</p>
    <div v-if="reading.unified">
      年鉴与记录
      <ReadingMode :model-value="reading.modes.journey" @update:model-value="reading.change('journey', $event)" />
    </div>
    <template v-else>
      <div v-for="(title, key) in visibleSections" :key="key">
        {{ title }}
        <ReadingMode :label="title" :model-value="reading.modes[key]" @update:model-value="reading.change(key, $event)" />
      </div>
    </template>
    <div class="animations">
      <label><input type="checkbox" :checked="reading.animate" @change="reading.setAnimation(!reading.animate)"> 年鉴开合动画</label>
      <label><input type="checkbox" :checked="reading.animateTurns" @change="reading.setTurnAnimation(!reading.animateTurns)"> 翻页动画</label>
    </div>
    <p>关闭翻页动画后，目录和正文直接切换。简洁模式或开启「减少动效」时自动停用动画。</p>
    <p v-if="reading.storageFailed" role="status">阅读偏好未保存，请检查年鉴目录是否可写。</p>
  </section>
</template>

<style scoped>
.modes { padding-block:2px 8px; border-bottom:1px solid var(--line); }
.modes > div { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px; }
h3 { margin:0; font-size:16px; }
p { color:var(--muted); font-size:13px; margin:4px 0 8px; line-height:1.6; }
.animations { border-top:1px solid var(--line); padding-top:12px; margin-top:12px; }
.modes :deep(.reading-mode button[aria-pressed=true]) { background:var(--accent); color:var(--on-accent); border-color:transparent; }
label { cursor:pointer; font-size:14px; }
input { accent-color:var(--accent-deep); vertical-align:middle; }
</style>
