<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';
import LakeBranches from './LakeBranches.vue';
import twilight from '../../assets/lake-journal-dusk.webp';
const props = defineProps({
  dayImage: String,
  nightImage: String,
  night: Boolean,
  still: Boolean,
  guide: Boolean,
});
const emit = defineEmits(['change','dismiss'])
const scene=ref()
const switching=ref(false)
let observer
function position() {
  const el=scene.value, image=painting.value
  if (!el || !image) return
  const w=el.clientWidth,h=el.clientHeight
  const W=image.offsetWidth,H=image.offsetHeight
  // 两种天体在窄屏和超宽屏上都留在可点击的天空内。
  const left=Math.min(0,Math.max((w-W)/2,56-W*.17725))
  const top=Math.min(0,Math.max((h-H)/2,50-H*.24))
  image.style.left=left+'px'
  image.style.top=top+'px'
  const x=left+W*(props.night ? .17725 : .22725)
  const y=top+H*(props.night ? .24 : .25)+W*.01725
  el.style.setProperty('--orb-x',x+'px')
  el.style.setProperty('--orb-y',y+'px')
  const card=el.nextElementSibling
  const space=card?.offsetLeft || w/3
  el.style.setProperty('--tip-width',Math.min(234,Math.max(150,space-26))+'px')
  el.style.setProperty('--tip-x',Math.max(12,Math.min(x-100,space-246))+'px')
  el.style.setProperty('--target',Math.max(58,Math.min(106,W*.056))+'px')
}
function toggle(){
  if(switching.value)return
  emit('change',props.night?'light':'dark')
}
onMounted(()=>{
  observer=new ResizeObserver(position)
  observer.observe(scene.value)
  observer.observe(painting.value)
  if(scene.value.nextElementSibling)observer.observe(scene.value.nextElementSibling)
  position()
})
onUnmounted(()=>observer?.disconnect())
// 每一步跨半天。正常切换从东侧升起、西侧落下，中途反向则沿原轨迹退回。
const painting = ref();
let phase = Number(props.night),
  frame;
function paint(time) {
  const el = painting.value;
  if (!el) return;
  const angle = time * Math.PI;
  const darkness = (1 - Math.cos(angle)) / 2;
  const mix = (t) => {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  };
  // 登录纸张与湖光使用同一个昼夜进度，反向切换时从当前颜色接续。
  const form = el.closest('.lockscreen');
  form?.style.setProperty('--twilight', darkness * 100 + '%');
  form?.style.setProperty('--night-ink', darkness >= .63 ? '100%' : '0%');
  form?.style.setProperty('--button-text', darkness >= .31 ? '100%' : '0%');
  el.style.setProperty('--dusk', mix(darkness * 2));
  el.style.setProperty('--night', mix(darkness * 2 - 1));
  for (const [body, sign] of [
    ['sun', 1],
    ['moon', -1],
  ]) {
    const altitude = Math.cos(angle) * sign;
    const x = Math.sin(angle) * sign * 8;
    const y = (1 - altitude) * 9.2;
    el.style.setProperty('--' + body + '-path', 'translate(' + x + 'cqw,' + y + 'cqw)');
    el.style.setProperty('--' + body + '-glow', mix((altitude + 0.05) * 4));
  }
}
watch([() => props.night, () => props.still], () => {
  cancelAnimationFrame(frame);
  switching.value=true;
  position();
  const from = phase;
  const destination =
    Math.floor(from) % 2 === Number(props.night) ? Math.floor(from) : Math.floor(from) + 1;
  const duration = props.still ? 0 : 2600 * Math.abs(destination - from);
  const start = performance.now();
  function step(now) {
    const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
    phase = from + t * (destination - from);
    paint(phase);
    if (t < 1) frame = requestAnimationFrame(step);
    else switching.value=false;
  }
  step(start);
});
onUnmounted(() => cancelAnimationFrame(frame));
// 光斑沿岸灯的倒影散开，留出右下角人物和栈桥的位置。
const reflections = [8, 12, 16, 29, 33, 68, 86, 92].flatMap((x, k) =>
  Array.from({ length: 6 }, (_, i) => ({
    left: x + Math.sin(i * 43 + k) * (0.45 + i * 0.27) + '%',
    top: 48 + i * (0.89 + (k % 3) * 0.15) + i * i * 0.16 + Math.sin(k + i) * 0.65 + '%',
    width: 6 + i * 2 + (k % 4) * 2 + 'px',
    animationDelay: -((k * 4 + i * 2.75) % 6) + 's',
    animationDuration: 3.6 + ((k + i) % 4) * 0.63 + 's',
  })).filter((p) => x < 65 || parseFloat(p.top) < 53),
);
</script>
<template>
  <div class="lake" ref="scene" :class="{ night, still, switching, guiding:guide }">
    <div class="painting" ref="painting" aria-hidden="true">
      <img :src="dayImage" alt="" draggable="false" />
      <img class="twilight" :src="twilight" alt="" draggable="false" />
      <img class="after-dark" :src="nightImage" alt="" draggable="false" />
      <LakeBranches v-if="!still" :sources="[dayImage,twilight,nightImage]" />
      <div class="lake-sky">
        <span class="sun" />
        <span class="moon" />
        <div v-if="!still" class="stars">
          <b
            v-for="n in 30"
            :key="n"
            :style="{
              left: ((n * 53.71 + Math.sin(n) * 17 + 20) % 56) + '%',
              top: ((n * 11.36 + Math.cos(n) * 6 + 10) % 27) + 3 + '%',
              animationDelay: -n * 1.77 + 's',
              animationDuration: 4 + (n % 6) + 's',
              scale: 0.45 + (n % 5) * 0.14,
            }"
          />
        </div>
      </div>
      <template v-if="!still">
        <i v-for="(p, i) in reflections" :key="i" :style="p" />
        <b
          v-for="n in 14"
          :key="'light' + n"
          class="mote"
          :style="{
            left: ((n * 37) % 97) + '%',
            top: ((n * 23) % 46) + 24 + '%',
            animationDelay: -n * 1.77 + 's',
            animationDuration: 9 + (n % 6) + 's',
          }"
        />
      </template>
    </div>
    <button class="orb-toggle" type="button" :aria-label="night?'切换到白天':'切换到夜晚'"
      :aria-disabled="switching" @click="toggle" @keydown.esc="emit('dismiss')">
      <span v-if="!guide">{{night?'切换到白天':'切换到夜晚'}}</span>
    </button>
    <aside v-if="guide" class="orb-guide" aria-label="昼夜切换提示">
      <strong>轻点日月，切换昼夜</strong>
      <p>登录页与年鉴的明暗会同步变化。</p>
      <button type="button" @click="emit('dismiss')">我知道了</button>
    </aside>
  </div>
</template>
<style scoped>
.lake {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  background-position: center;
  background-size: cover;
}
/* 山脊遮罩、日月和水面共用原画坐标。宽窗口向天空多取景。 */
.lake {
  container-type: size;
}
.painting {
  position: absolute;
  left: 0;
  top: 0;
  width: max(100cqw, 124.96cqh);
  aspect-ratio: 1402/1122;

  container-type: inline-size;
}
.painting img,
.lake-sky {
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
}
.painting {
  --dusk: 0;
  --night: 0;
  --sun-glow: 1;
  --moon-glow: 0;
}
.night .painting {
  --dusk: 1;
  --night: 1;
  --sun-glow: 0;
  --moon-glow: 1;
}
.twilight {
  opacity: var(--dusk);
  mask-image: linear-gradient(black 0 6%, transparent 7% 13%, black 21%);
}
.after-dark,
.stars {
  opacity: var(--night);
}
.lake-sky {
  clip-path: polygon(
    0 0,
    100% 0,
    100% 27%,
    54% 30%,
    43% 32%,
    33% 34%,
    29% 34.4%,
    25% 35%,
    21% 34%,
    17% 33%,
    13% 32.4%,
    9% 33.3%,
    6% 32%,
    0 33%
  );
}
.lake-sky span {
  position: absolute;
  width: 3.45cqw;
  aspect-ratio: 1;
  border-radius: 50%;
  pointer-events: none;
}
.sun {
  top: 25%;
  left: 21%;
  background: radial-gradient(#fffef3 40%, #fff9ce 76%, #ffda78);
  box-shadow:
    0 0 1.4cqw 0.45cqw #ffe9a9,
    0 0 4cqw 1.8cqw #ffca7080;
}
.moon {
  top: 24%;
  left: 16%;
  filter: drop-shadow(0 0 .45cqw #c4ddffcc) drop-shadow(0 0 1.8cqw #abbdffb3);
}
.moon::before {
  content:'';
  position:absolute;
  inset:0;
  border-radius:50%;
  background:linear-gradient(150deg, #d5e8ff, #fffef9);
  mask-image:radial-gradient(circle at 72% 30%, transparent 46%, black 47.5%);
}
.sun {
  transform: var(--sun-path, none);
  opacity: var(--sun-glow);
}
.moon {
  transform: var(--moon-path, none);
  opacity: var(--moon-glow);
}
.lake.still * {
  transition: none !important;
}
.lake::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, #1c1a3910, transparent 56%, #1c19321f);
}
.lake i,
.lake b {
  position: absolute;
  border-radius: 50%;
  background: #fffceb;
  box-shadow: 0 0 5px 1px #ffedbe;
  opacity: 0;
}
.lake i {
  height: 1.4px;
  animation: ripple ease-in-out infinite;
}
.lake i {
  background: color-mix(in srgb, #ffd89a calc(var(--night) * 100%), #fffceb);
}
.lake b {
  width: 3px;
  height: 3px;
  animation: float ease-in-out infinite;
}
.lake .lake-sky b {
  width: 2px;
  height: 2px;
  animation-name: twinkle;
}
@keyframes ripple {
  0% {
    transform: translateX(-7px) scaleX(0.3);
  }
  48% {
    opacity: 0.82;
  }
  100% {
    transform: translateX(8px) scaleX(1.4);
  }
}
@keyframes float {
  45% {
    opacity: 0.85;
  }
  to {
    transform: translate(45px, -62px);
  }
}
@keyframes twinkle {
  50% {
    opacity: 0.9;
    transform: scale(1.25);
  }
}
@media (prefers-reduced-motion: reduce) {
  .lake i,
  .lake b {
    display: none;
  }
  .lake * {
    transition: none;
  }
}

.lake .orb-toggle{
  pointer-events:auto;position:absolute;left:var(--orb-x);top:var(--orb-y);
  width:var(--target);height:var(--target);transform:translate(-50%,-50%);
  border:none;border-radius:50%;background:transparent;padding:0;cursor:pointer;
  box-shadow:none;display:grid;place-items:center;z-index:2;
}
.lake .orb-toggle:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
.orb-toggle span{position:absolute;top:105%;white-space:nowrap;color:var(--ink);background:var(--paper);
  font:500 13px/1.5 var(--font-sans,sans-serif);border-radius:20px;box-shadow:0 3px 12px #211a3526;
  padding:5px 13px;opacity:0;transition:opacity .18s;pointer-events:none}
.lake:not(.switching) .orb-toggle:is(:hover,:focus-visible) span {opacity:1}
.lake.switching .orb-toggle{cursor:default}
.sun::after,.moon::after{content:'';position:absolute;inset:-65%;border-radius:50%;
  background:radial-gradient(circle,#fffccd91 0%,#ffdb7726 46%,transparent 69%);
  animation:breath 7.2s ease-in-out infinite;transition:scale .45s}
.moon::after{background:radial-gradient(circle,#e3ebff59 0%,#cbe3ff2b 42%,transparent 69%)}
.lake:not(.switching):has(.orb-toggle:is(:hover,:focus-visible)) .lake-sky span::after{scale:1.45}
.lake.guiding .lake-sky span::after{animation:beckon 1.9s ease-in-out 3,breath 7.2s 5.7s ease-in-out infinite}
.lake.switching .lake-sky span::after{animation:flare .56s ease-out}
@keyframes breath{0%,100%{opacity:.36;transform:scale(.88)}50%{opacity:.88;transform:scale(1.12)}}
@keyframes beckon{50%{transform:scale(1.52);opacity:1}}
@keyframes flare{40%{transform:scale(2);opacity:1}100%{transform:scale(1);opacity:.6}}
.lake.still .lake-sky span::after{animation:none;transition:none}
.orb-guide{pointer-events:auto;position:absolute;top:calc(var(--orb-y) + var(--target) * .5 + 12px);
  left:var(--tip-x);width:var(--tip-width);border-radius:16px;z-index:2;
  padding:14px 16px 10px;box-shadow:0 9px 36px #241c3a27;backdrop-filter:blur(16px);
  background:color-mix(in srgb,var(--paper) 90%,transparent);color:var(--ink);border:1px solid var(--line)}
.orb-guide strong{font:600 17px/1.6 var(--font-serif,serif)}
.orb-guide p{font-size:13px;line-height:1.65;margin:5px 0 3px;color:var(--dim)}
.orb-guide button{display:block;margin-left:auto;padding:6px 0 6px 8px;font-size:13px;color:var(--ink);background:none;border:0;font-weight:600}
@container (max-width:900px){.orb-guide{padding:11px 12px 7px}.orb-guide strong{font-size:15px}}
</style>
