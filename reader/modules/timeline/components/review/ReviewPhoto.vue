<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ src: string; alt: string; direction: number; previous: string }>();
const emit = defineEmits<{ displayed: [src: string] }>();
const base = ref(props.previous);
const current = ref('');
const failed = ref(false);
function finish(e: Event) {
  if (current.value !== props.src || !(e.target instanceof HTMLImageElement)) return;
  if (e.type === 'load' && e.target.getAnimations().length) return;
  base.value = current.value;
  emit('displayed', current.value);
}
watch(
  () => props.src,
  async (src, _, clean) => {
    let active = true;
    clean(() => {
      active = false;
    });
    failed.value = false;
    base.value = props.previous;
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
      if (active) current.value = src;
    } catch {
      if (active) failed.value = true;
    }
  },
  { immediate: true },
);
</script>
<template>
  <div class="review-cover" :style="{ '--drift': direction * 8 + 'px' }">
    <span v-if="failed" role="status">照片未能读取</span>
    <template v-else>
      <img v-if="base && base !== current" :src="base" alt="" aria-hidden="true" />
      <img
        v-if="current"
        :key="current"
        :class="{ incoming: base !== current }"
        :src="current"
        :alt="alt"
        @animationend.self="finish"
        @animationcancel.self="finish"
        @load="finish"
      />
    </template>
  </div>
</template>
<style scoped>
.review-cover {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  aspect-ratio: 4/3;
  width: 100%;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--bg-soft);
  display: grid;
  place-items: center;
  color: var(--muted);
}
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
@media (max-width: 640px) {
  .review-cover {
    aspect-ratio: 16/9;
  }
}
@media (prefers-reduced-motion: no-preference) {
  :root:not(.reduce-motion) .incoming {
    animation: replace-photo 0.3s ease-out both;
  }
}
@keyframes replace-photo {
  from {
    opacity: 0;
    transform: translateX(var(--drift)) scale(1.045);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
