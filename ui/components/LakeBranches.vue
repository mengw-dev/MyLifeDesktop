<script setup>
// 三幅湖景构图一致。坐标以右上方 967 × 400 的树冠为准，关节放在细枝与主干的交点。
import { onMounted, ref } from 'vue';
const props = defineProps({ sources: Array });
const branches = [
  {
    bounds: [6, 0, 330, 160],
    joint: [321, 39],
    angle: 1.45,
    delay: -3.2,
    speed: 7.1,
    path: 'M15 48 L162 -10 H310 L327 41 L256 98 L173 142 L36 149 Z',
  },
  {
    bounds: [80, 40, 380, 242],
    joint: [442, 84],
    angle: 1.16,
    delay: -2.8,
    speed: 6.6,
    path: 'M91 191 L230 123 L255 68 L372 50 L424 65 L448 92 L431 133 L429 209 L342 251 L111 273 Z',
  },
  {
    bounds: [267, 154, 400, 246],
    joint: [590, 180],
    angle: 1.5,
    delay: -2.4,
    speed: 7.4,
    path: 'M277 311 L360 257 L396 214 L509 204 L583 164 L634 188 L655 263 L549 323 L493 385 L336 397 L292 357 Z',
  },
  {
    bounds: [592, 170, 297, 230],
    joint: [793, 197],
    angle: 1.85,
    delay: -2.1,
    speed: 6.9,
    path: 'M603 380 L621 300 L668 221 L735 218 L796 180 L850 222 L878 307 L736 353 L675 397 L609 397 Z',
  },
  {
    bounds: [837, 265, 130, 135],
    joint: [945, 307],
    angle: 2.3,
    delay: -1.6,
    speed: 6.4,
    path: 'M849 343 L892 289 L972 275 L981 356 L897 398 L861 383 Z',
  },
];

// 原画三种光线下的枝叶轮廓一致。只在首次挂载时计算一次共同的枝叶透明度。
// 在昼、暮两幅画上同时识别叶片，排除蓝天、晚霞和浅蓝山脊。
const root = ref();
const ready = ref(false);
const width = 967,
  height = 400;
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// 风摆只需要静态纹理。先解码透明图层，待整组就绪后再替换原画。
async function layer(canvas) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  if (!blob) throw Error('无法生成枝叶图层');
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.draggable = false;
    image.alt = '';
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function prepare(images) {
  const plates = images.map((img) => {
    const ctx = canvas(width, height).getContext('2d');
    ctx.drawImage(img, -435, 0);
    return ctx.getImageData(0, 0, width, height);
  });
  const [day, dusk] = plates;
  const alpha = new Float32Array(width * height);
  const edge = new Int32Array(width * height);
  const seen = new Uint8Array(width * height);
  let end = 0;
  for (let i = 0; i < alpha.length; i++) {
    const b = i * 4 + 2;
    const score = Math.min(158 - day.data[b], 152 - dusk.data[b]);
    alpha[i] = Math.min(1, Math.max(0, (score + 7) / 25));
    if (!alpha[i]) {
      seen[i] = 1;
      edge[end++] = i;
    }
  }
  // 与湖景的暮色渐变遮罩对齐，避免树冠下方的天空在切换时出现接缝。
  for (let y = 0; y < height; y++) {
    const t = y / 1122;
    const mix = Math.max(0, Math.min(1, Math.max((0.07 - t) / 0.01, (t - 0.13) / 0.08)));
    if (mix >= 1) continue;
    for (let i = y * width * 4; i < (y + 1) * width * 4; i++)
      dusk.data[i] = day.data[i] + mix * (dusk.data[i] - day.data[i]);
  }
  // 只填补树梢移开才露出的像素，从最近的真实背景向内逐层延伸。
  const backs = plates.map((p) => new ImageData(p.data.slice(), width, height));
  for (let j = 0; j < end; j++) {
    const i = edge[j];
    for (const k of [i - width, i + width, i - 1, i + 1]) {
      if (k < 0 || k >= alpha.length || seen[k] || Math.abs((k % width) - (i % width)) > 1) continue;
      seen[k] = 1;
      edge[end++] = k;
      for (const back of backs) for (let c = 0; c < 3; c++) back.data[k * 4 + c] = back.data[i * 4 + c];
    }
  }
  const groups = [];
  const bases = [];
  for (const {
    bounds: [x, y, w, h],
    joint,
    angle,
    delay,
    speed,
    path,
  } of branches) {
    const stencil = canvas(w, h).getContext('2d');
    stencil.translate(-x, -y);
    stencil.filter = 'blur(2px)';
    stencil.fill(new Path2D(path));
    const mask = stencil.getImageData(0, 0, w, h).data;
    const group = document.createElement('div');
    group.className = 'spray';
    Object.assign(group.style, {
      left: ((435 + x) / 1402) * 100 + '%',
      top: (y / 1122) * 100 + '%',
      width: (w / 1402) * 100 + '%',
      height: (h / 1122) * 100 + '%',
      transformOrigin: ((joint[0] - x) / w) * 100 + '% ' + ((joint[1] - y) / h) * 100 + '%',
      animationDelay: delay + 's',
      animationDuration: speed + 's',
    });
    group.style.setProperty('--angle', angle + 'deg');
    const leaves = plates.map((plate) => {
      const c = canvas(w, h),
        ctx = c.getContext('2d');
      const pixels = ctx.createImageData(w, h);
      for (let v = 0; v < h; v++)
        for (let u = 0; u < w; u++) {
          const i = (v + y) * width + x + u,
            a = 4 * i,
            b = 4 * (v * w + u);
          const opacity = (mask[b + 3] * alpha[i]) / 255;
          if (!opacity) continue;
          // 关节处逐渐减弱，使枝干与静止部分衔接。
          const weight = Math.min(1, Math.hypot(u + x - joint[0], v + y - joint[1]) / 38) * opacity;
          for (let n = 0; n < 3; n++) pixels.data[b + n] = plate.data[a + n];
          pixels.data[b + 3] = 255 * weight;
        }
      ctx.putImageData(pixels, 0, 0);
      return layer(c);
    });
    groups.push({ group, x, y, w, h, mask, joint, leaves });
  }
  for (const [s, plate] of plates.entries()) {
    const c = canvas(width, height),
      ctx = c.getContext('2d');
    const stationary = plate.data.slice();
    for (const { x, y, w, h, mask, joint } of groups) {
      for (let v = 0; v < h; v++)
        for (let u = 0; u < w; u++) {
          const i = (v + y) * width + x + u,
            a = 4 * i;
          const weight =
            ((mask[(v * w + u) * 4 + 3] * alpha[i]) / 255) *
            Math.min(1, Math.hypot(u + x - joint[0], v + y - joint[1]) / 38);
          if (!weight) continue;
          for (let n = 0; n < 3; n++)
            stationary[a + n] += weight * (backs[s].data[a + n] - stationary[a + n]);
        }
    }
    ctx.putImageData(new ImageData(stationary, width, height), 0, 0);
    bases.push(layer(c));
  }
  const [sky, ...sprays] = await Promise.all(
    [bases, ...groups.map((g) => g.leaves)].map((images) => Promise.all(images)),
  );
  if (!root.value) return;
  root.value.firstElementChild.append(...sky);
  groups.forEach(({ group }, i) => {
    group.append(...sprays[i]);
    root.value.append(group);
  });
}
onMounted(async () => {
  const images = props.sources.map((src) => {
    const img = new Image();
    img.src = src;
    return img;
  });
  try {
    await Promise.all(images.map((img) => img.decode()));
    if (root.value) {
      await prepare(images);
      // 整组底图和前景一起参加首次绘制，避免合成器缓存空画布。
      ready.value = true;
    }
  } catch {
    /* 无法解码时保留静态湖景。 */
  }
});
</script>
<template>
  <div ref="root" v-show="ready" class="lake-branches"><div class="canopy-base" /></div>
</template>
<style scoped>
.lake-branches {
  isolation: isolate;
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.canopy-base {
  position: absolute;
  top: 0;
  right: 0;
  width: 68.9729%;
  height: 35.6506%;
}
.lake-branches :deep(.spray) {
  position: absolute;
  animation: leaf-breeze ease-in-out infinite;
}
.lake-branches :deep(img) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.lake-branches :deep(img:nth-child(2)) {
  opacity: var(--dusk);
}
.lake-branches :deep(img:nth-child(3)) {
  opacity: var(--night);
}
@keyframes leaf-breeze {
  0%,
  100% {
    transform: rotate(calc(-0.46 * var(--angle)));
  }
  21% {
    transform: rotate(calc(0.45 * var(--angle)));
  }
  33% {
    transform: rotate(calc(0.18 * var(--angle)));
  }
  54% {
    transform: rotate(var(--angle));
  }
  78% {
    transform: rotate(calc(-0.58 * var(--angle)));
  }
  89% {
    transform: rotate(calc(-0.27 * var(--angle)));
  }
}
@media (prefers-reduced-motion: reduce) {
  .lake-branches {
    display: none;
  }
}
</style>
