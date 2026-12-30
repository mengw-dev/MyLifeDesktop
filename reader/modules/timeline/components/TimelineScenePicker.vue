<script setup lang="ts">
import { useId } from 'vue'
import {
  journeyReduced, sceneMotionActive,
  seasonalLake, setSeasonalLake, setTimelineScene, setWeatherMotion, showWeatherMotion, timelineScene, timelineScenes,
} from '../composables/useJourneyPreferences'
import SceneMotionSwitch from './scenery/SceneMotionSwitch.vue'
import JourneyScenery from './JourneyScenery.vue'

const group = useId()
</script>

<template>
  <fieldset class="scene-picker" aria-label="长卷风景">
    <label v-for="scene in timelineScenes" :key="scene.value">
      <input type="radio" :name="group" :checked="timelineScene === scene.value"
        @change="setTimelineScene(scene.value)">
      <span class="sample">
        <JourneyScenery :scene="scene.value" level="year" :animated="sceneMotionActive && timelineScene === scene.value" />
        <span class="sample-route" aria-hidden="true" />
      </span>
      <span class="scene-caption">
        <span><strong>{{ scene.label }} <span class="print-mode" :class="{ printable: scene.printable }">{{ scene.printable ? '风景入纸' : '' }}</span></strong><small>{{ scene.description }}</small></span>
        <i aria-hidden="true" />
      </span>
    </label>
  </fieldset>
  <div class="motion-row">
    <SceneMotionSwitch />
    <button v-if="timelineScene==='lake'" type="button" role="switch" class="weather-toggle" :aria-checked="seasonalLake" @click="setSeasonalLake(!seasonalLake)">湖畔换季<i/></button>
    <button type="button" role="switch" class="weather-toggle" :aria-checked="showWeatherMotion && !journeyReduced" :disabled="journeyReduced" @click="setWeatherMotion(!showWeatherMotion)">照片显示当天天气<i/></button>
  </div>
</template>

<style scoped>
.scene-picker { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin:0; padding:0; border:0; min-width:0; }
.scene-picker label { position:relative; cursor:pointer; display:grid; overflow:hidden; border:1px solid var(--line); border-radius:16px; background:var(--sheet); transition:border-color .2s var(--ease),transform .2s var(--ease),box-shadow .2s var(--ease); }
.scene-picker label:hover { border-color:var(--line-strong); transform:translateY(-2px); box-shadow:var(--shadow-panel); }
.scene-picker label:has(:checked) { border-color:var(--accent); box-shadow:0 0 0 2px var(--accent-soft); }
label:has(:focus-visible) { outline:2px solid var(--accent); outline-offset:3px; }
.sample { display:block; position:relative; isolation:isolate; height:clamp(64px,calc(var(--page-height) / 2 - 217px),164px); overflow:hidden; background:var(--bg); }
.sample-route { position:absolute; width:120%; height:70%; left:-10%; top:8%; border-bottom:1.5px solid color-mix(in srgb,var(--accent) 65%,var(--line-strong)); border-radius:50%; transform:rotate(-5deg); box-shadow:0 4px 10px var(--accent-soft); }
.sample-route::before,.sample-route::after { content:''; position:absolute; bottom:-4px; width:7px; height:7px; border:2px solid var(--surface); border-radius:50%; background:var(--accent); box-shadow:0 0 0 1px var(--accent); }
.sample-route::before { left:29%; }.sample-route::after { right:25%; }
.scene-caption { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:48px; padding:9px 12px; color:var(--ink-2); }
.scene-caption > span { display:grid; gap:2px; }
.print-mode { font:500 11px/1.5 var(--font-sans); color:var(--muted); margin-left:4px; white-space:nowrap; }
.print-mode.printable { color:var(--warm); }
.scene-caption strong { color:var(--ink); font:600 13px/1.4 var(--font-sans); }
.scene-caption small { color:var(--muted); font:400 10px/1.4 var(--font-sans); }
input:checked ~ .scene-caption { color:var(--accent-deep); background:var(--accent-soft); }
input:checked ~ .scene-caption i { flex:0 0 auto; width:7px; height:12px; margin-right:3px; border:solid currentColor; border-width:0 2px 2px 0; transform:translateY(-2px) rotate(45deg); }
.scene-picker input { position:absolute; inset:0; z-index:2; width:100%; height:100%; opacity:0; margin:0; cursor:pointer; }

.motion-row { display:flex; justify-content:center; align-items:center; gap:clamp(20px,5vw,70px); margin-top:14px; border-top:1px solid var(--line); padding-top:8px }
.motion-row > button { flex:none; width:auto; display:flex; gap:12px; align-items:center; min-height:40px; font:500 14px var(--font-sans); color:var(--ink); background:none; border:0; padding:0 }
.weather-toggle i { width:34px;height:20px;display:block;border-radius:20px;background:var(--muted);padding:3px }
.weather-toggle i:before{content:'';display:block;background:var(--surface);width:14px;height:14px;border-radius:50%;transition:transform .15s}
.weather-toggle[aria-checked=true] i{background:var(--accent)}
.weather-toggle[aria-checked=true] i:before{transform:translateX(14px)}
.weather-toggle:disabled{opacity:.5}
.scene-caption small{font-size:12px}
@media(max-height:640px){
 .sample{height:clamp(60px,calc(var(--page-height) / 2 - 165px),126px)}
 .scene-caption{padding:6px 12px;min-height:36px}
 .scene-caption small{display:none}
 .motion-row{margin-top:9px;padding-top:4px}
}
@media(max-width:790px){.motion-row{gap:16px}.motion-row > button{font-size:13px;gap:6px}}
@media(prefers-reduced-motion:reduce){label,.weather-toggle i:before{transition:none}}
</style>
