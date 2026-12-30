<script setup lang="ts">
import { useSeasonPicture } from './useSeasonPicture'
import { useTheme } from '@/shared/composables/useTheme'

const props = defineProps<{ title: string; hint: string; month?: number; spread?: boolean }>()
const { isDark } = useTheme()
const picture = useSeasonPicture(()=>props.month || 4)
</script>

<template>
  <section class="blank-page" :class="{ facing: spread }">
    <div class="inscription">
      <svg viewBox="0 0 160 50" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
        <path d="M8 30h40m64 0h40" opacity=".45"/>
        <path d="m52 30 3-2 3 2-3 2zm50 0 3-2 3 2-3 2z" fill="currentColor" stroke="none"/>
        <path d="M68 37Q69 8 101 5Q95 17 89 20L94 19Q87 33 70 34" fill="currentColor" fill-opacity=".1" stroke-width="1.6"/>
        <path d="M63 44Q74 25 91 13M74 41h20" stroke-width="1.6"/>
      </svg>
      <h2>{{ title }}</h2>
      <p>{{ hint }}</p>
      <div v-if="$slots.default" class="invitation"><slot /></div>
    </div>
    <div v-if="spread" class="frontispiece" aria-hidden="true">
      <div class="window">
        <img :src="picture" alt="" draggable="false">
        <i :class="{ moon:isDark }"></i>
        <svg viewBox="0 0 112 20" fill="none" stroke="currentColor">
          <path d="M1 10h41m28 0h41" opacity=".55"/>
          <path d="M56 1Q57 9 64 10Q57 11 56 19Q55 11 48 10Q55 9 56 1Z" fill="currentColor"/>
        </svg>
      </div>
    </div>
  </section>
</template>

<style scoped>
.blank-page { display:grid; align-items:stretch; min-width:0; height:100%; }
.inscription,.frontispiece { display:flex; flex-direction:column; justify-content:center; align-items:center; }
.inscription { padding:20px; text-align:center; overflow-wrap:anywhere; }
.inscription svg { width:clamp(112px,12vw,160px); color:var(--warm); margin-bottom:16px; }
h2 { margin:0; font:600 clamp(23px,2.3vw,34px)/1.5 var(--font-serif); letter-spacing:.07em; text-wrap:balance; }
p { margin:10px 0 0; font:400 clamp(14px,1.2vw,17px)/1.9 var(--font-serif); color:var(--ink-2); text-wrap:balance; }
.invitation { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:26px; }
.invitation :deep(.primary-link) { padding-inline:22px; }
.frontispiece { display:none; }
@media(min-width:900px) {
  .facing { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .frontispiece { display:flex; container-type:size; }
  .window { position:relative; width:min(65cqw,70cqh,350px); aspect-ratio: .94; margin-bottom:5cqh; color:var(--warm); }
  .window img, .window::after { position:absolute; inset:0; width:100%; height:100%; border-radius:50% 50% 3px 3px / 47% 47% 3px 3px; object-fit:cover; object-position:36% center; }
  .window::after { content:''; outline:1px solid currentColor; outline-offset:6px; opacity:.56; box-shadow:inset 0 0 22px #46356522; }
  .window i { position:absolute; width:9%; aspect-ratio:1; border-radius:50%; left:37%; top:21%; background:#fff5dc; box-shadow:0 0 20px 6px #ffd59980; }
  .window .moon { background:#eff6ff; mask-image:radial-gradient(circle at 72% 30%,transparent 46%,black 48%); }
  .window svg { position:absolute; width:30%; top:calc(100% + 17px); left:35%; }
}
@media(max-height:620px) {
  .inscription { padding:10px; }
  .inscription svg { margin-bottom:6px; width:92px; }
  .invitation { margin-top:14px; }
}
@container blank-leaf (max-height:225px) {
  .inscription { padding:4px 10px; }
  .inscription svg { margin-bottom:4px; width:85px; }
  .invitation { margin-top:10px; }
  p { margin-top:4px; }
}
@container blank-leaf (max-height:170px) {
  .inscription svg { display:none; }
}
</style>
