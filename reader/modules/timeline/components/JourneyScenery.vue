<script setup lang="ts">
import { computed } from 'vue'
import type { TimelineScene } from '../composables/useJourneyPreferences'
import Starfield from './scenery/Starfield.vue'
import type { CameraPosition } from '../utils/journeyTime'
import StepsScene from './scenery/steps/StepsScene.vue'
import LakeBackdrop from './LakeBackdrop.vue'

const props = withDefaults(defineProps<{
  scene: TimelineScene
  level: 'year' | 'month' | 'day'
  month?: number
  position?: CameraPosition
  animated?: boolean
}>(), { animated: false })

const sceneryClass = computed(() => [`scene-${props.scene}`, `level-${props.level}`, { animated: props.animated }])
</script>

<template>
  <span class="journey-scenery" :class="sceneryClass" aria-hidden="true">
    <template v-if="scene === 'plain'">
      <span class="paper-orb orb-one" />
      <span class="paper-orb orb-two" />
      <span class="quiet-stars" />
    </template>
    <template v-else-if="scene === 'lake'">
      <LakeBackdrop :scene="scene" :animated="animated" :month="level === 'year' ? undefined : month" />
    </template>
    <StepsScene v-else-if="scene === 'steps'" :month="level === 'year' ? undefined : month"
      :position="position" :animated="animated" />
    <Starfield v-else-if="scene === 'stars'" class="vista" />
  </span>
</template>

<style scoped>
.journey-scenery {
  position: absolute;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.vista {
  container-type: size;
  isolation: isolate;
  overflow: hidden;
}
.vista::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(transparent 10%, var(--veil) 48%, transparent 72%, var(--veil) 82%, var(--veil));
  --veil: color-mix(in srgb, var(--surface) 54%, transparent);
}
:root:not(.dark) .vista::after { --veil: color-mix(in srgb, var(--surface) 72%, transparent); }
.level-month .vista { opacity: .83; }
.level-day .vista { opacity: .66; }
.paper-orb { position: absolute; border-radius: 50%; filter: blur(2px); opacity: .42; }
.orb-one { width: 46vw; height: 46vw; max-width: 620px; max-height: 620px; top: -44%; right: -8%; background: radial-gradient(circle, var(--ambient-1), transparent 68%); }
.orb-two { width: 38vw; height: 38vw; max-width: 520px; max-height: 520px; bottom: -48%; left: -8%; background: radial-gradient(circle, var(--ambient-2), transparent 70%); }
.animated .orb-one { animation: orb-drift-one 26s ease-in-out infinite alternate; }
.animated .orb-two { animation: orb-drift-two 31s ease-in-out infinite alternate; }
.quiet-stars { position: absolute; inset: 0; opacity: 0; background-image: radial-gradient(1px 1px at 12% 28%, #fff 60%, transparent), radial-gradient(1.4px 1.4px at 32% 72%, #fff 60%, transparent), radial-gradient(1px 1px at 55% 22%, #fff 60%, transparent), radial-gradient(1.3px 1.3px at 76% 66%, #fff 60%, transparent), radial-gradient(1px 1px at 90% 32%, #fff 60%, transparent); background-size: 310px 240px; }
:root.dark .quiet-stars { opacity: .4; }
.animated .quiet-stars { animation: scenery-twinkle 9s ease-in-out infinite alternate; }
/* 阅读密度越高，背景越淡。 */
.level-month :deep(.landscape) { opacity:.83; }
.level-day :deep(.landscape) { opacity:.62; }
@keyframes scenery-twinkle { from { opacity: .18; } to { opacity: .48; } }
@keyframes orb-drift-one { to { transform: translate(-6%, 8%) scale(1.06); } }
@keyframes orb-drift-two { to { transform: translate(7%, -6%) scale(.96); } }
@media (forced-colors: active) {
  .journey-scenery { display: none; }
}
</style>
