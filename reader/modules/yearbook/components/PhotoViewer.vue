<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, Minus, Plus } from 'lucide-vue-next';
import AppDialog from '@/shared/components/AppDialog.vue';
import PhotoFlip from './PhotoFlip.vue';

const props = defineProps<{
  photos: { src: string; id?: string }[];
  start: string;
  caption?: string;
  date?: string;
}>();
const emit = defineEmits<{ close: [] }>();
const index = ref(
  Math.max(
    0,
    props.photos.findIndex((item) => item.src === props.start),
  ),
);
const current = computed(() => props.photos[index.value]);
watch(
  () => props.photos.length,
  (count) => {
    if (!count) emit('close');
    else index.value = Math.min(index.value, count - 1);
  },
);
const viewport = ref<HTMLElement>();
const image = ref<HTMLImageElement>();
const zoom = ref(1);
const offset = ref({ x: 0, y: 0 });
const flipped = ref(false);
const failed = ref(false);
const loaded = ref(false);
const retry = ref(0);
let drag: { id: number; x: number; y: number } | undefined;

function reset() {
  zoom.value = 1;
  offset.value = { x: 0, y: 0 };
  drag = undefined;
}
watch(current, () => {
  reset();
  failed.value = loaded.value = flipped.value = false;
});
function step(delta: number) {
  if (props.photos[index.value + delta]) index.value += delta;
}

function clamp(value: number, extent: number) {
  const bound = Math.max(0, extent / 2);
  return Math.min(bound, Math.max(-bound, value));
}
function constrain(x: number, y: number) {
  const el = viewport.value,
    img = image.value;
  if (!el || !img?.naturalWidth) return;
  const fit = Math.min(el.clientWidth / img.naturalWidth, el.clientHeight / img.naturalHeight);
  offset.value = {
    x: clamp(x, img.naturalWidth * fit * zoom.value - el.clientWidth),
    y: clamp(y, img.naturalHeight * fit * zoom.value - el.clientHeight),
  };
}
function resizeTo(next: number, point?: MouseEvent) {
  if (!loaded.value || flipped.value) return;
  const bounds = viewport.value?.getBoundingClientRect();
  if (!bounds) return;
  const x = point ? point.clientX - bounds.left - bounds.width / 2 : 0;
  const y = point ? point.clientY - bounds.top - bounds.height / 2 : 0;
  const scale = Math.max(1, Math.min(next, 6));
  const ratio = scale / zoom.value;
  zoom.value = scale;
  constrain(x - (x - offset.value.x) * ratio, y - (y - offset.value.y) * ratio);
}
function startDrag(e: PointerEvent) {
  if (zoom.value === 1 || e.button !== 0 || !e.isPrimary) return;
  viewport.value?.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX - offset.value.x, y: e.clientY - offset.value.y };
}
function move(e: PointerEvent) {
  if (drag && drag.id === e.pointerId) constrain(e.clientX - drag.x, e.clientY - drag.y);
}
function key(e: KeyboardEvent) {
  if (!current.value || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented)
    return;
  if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === '+' || e.key === '=') resizeTo(zoom.value + 0.5);
  else if (e.key === '-') resizeTo(zoom.value - 0.5);
  else if (e.key === '0') reset();
  else return;
  e.preventDefault();
  e.stopPropagation();
}
onMounted(() => {
  window.addEventListener('keydown', key, true);
  window.addEventListener('resize', reset);
});
onUnmounted(() => {
  window.removeEventListener('keydown', key, true);
  window.removeEventListener('resize', reset);
});
</script>

<template>
  <AppDialog
    v-if="current"
    visible
    title="查看原图"
    :icon="ImageIcon"
    width="1040px"
    @close="emit('close')"
  >
    <template #header-actions>
      <span class="viewer-context" :title="caption">{{ date }} {{ caption }}</span>
    </template>
    <PhotoFlip
      v-model:flipped="flipped"
      class="viewer"
      :media-id="current.id"
      :date="date"
      :caption="caption"
      @navigate="emit('close')"
    >
      <div
        ref="viewport"
        class="image-viewport"
        :class="{ zoomed: zoom > 1 }"
        @wheel.prevent.stop="resizeTo(zoom - Math.sign($event.deltaY) * 0.25, $event)"
        @dblclick="resizeTo(zoom === 1 ? 2 : 1, $event)"
        @pointerdown="startDrag"
        @pointermove="move"
        @lostpointercapture="drag = undefined"
      >
        <button
          v-if="failed"
          type="button"
          class="quiet-button"
          @click="
            failed = false;
            retry++;
          "
        >
          重新加载原图
        </button>
        <img
          v-else
          :key="current.src + retry"
          :src="current.src"
          ref="image"
          alt="记录配图原图"
          draggable="false"
          :style="{ transform: 'translate(' + offset.x + 'px,' + offset.y + 'px) scale(' + zoom + ')' }"
          @load="loaded = true"
          @error="
            failed = true;
            loaded = false;
            reset();
          "
        />
      </div>
      <template #tools>
        <nav v-if="photos.length > 1" aria-label="切换配图" class="paging">
          <button
            type="button"
            aria-label="上一张"
            title="上一张（←）"
            :disabled="!index"
            @click="step(-1)"
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">{{ index + 1 }} / {{ photos.length }}</span>
          <button
            type="button"
            aria-label="下一张"
            title="下一张（→）"
            :disabled="index === photos.length - 1"
            @click="step(1)"
          >
            <ChevronRight />
          </button>
        </nav>
        <div v-if="!flipped" class="magnify" role="group" aria-label="图片缩放">
          <button type="button" aria-label="缩小" :disabled="zoom === 1" @click="resizeTo(zoom - 0.5)">
            <Minus />
          </button>
          <output aria-label="相对适应窗口的放大倍数">{{ zoom === 1 ? '适应' : zoom + '×' }}</output>
          <button
            type="button"
            aria-label="放大"
            :disabled="zoom === 6 || !loaded"
            @click="resizeTo(zoom + 0.5)"
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label="适应窗口"
            title="适应窗口（0）"
            :disabled="zoom === 1"
            @click="reset"
          >
            <Maximize2 />
          </button>
        </div>
      </template>
    </PhotoFlip>
  </AppDialog>
</template>

<style scoped>
:global(.app-scroll-dialog .el-dialog__header:has(.viewer-context)) {
  display: flex;
  gap: 18px;
  align-items: center;
  margin-bottom: 12px;
}
:global(.app-scroll-dialog .el-dialog__header:has(.viewer-context) .el-dialog__title) {
  flex: none;
}
.viewer-context {
  font: var(--type-meta);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--ink-2);
}
.image-viewport {
  display: grid;
  place-items: center;
  width: 100%;
  height: min(72dvh, calc(var(--page-height) - 218px));
  min-height: 190px;
  position: relative;
  overflow: hidden;
  background: var(--bg);
  border-radius: 14px;
  touch-action: none;
  cursor: zoom-in;
}
.image-viewport img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  pointer-events: none;
}
.image-viewport.zoomed {
  cursor: grab;
}
.image-viewport.zoomed:active {
  cursor: grabbing;
}
.viewer :deep(.photo-tools) {
  justify-content: space-between;
}
.viewer :deep(.flip-button:only-child) {
  margin-left: auto;
}
.paging,
.magnify {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--ink-2);
  font: 500 14px/1.5 var(--font-sans);
  font-variant-numeric: tabular-nums;
}
.magnify {
  background: var(--bg-soft);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 2px;
}
.paging button,
.magnify button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  background: none;
  color: inherit;
}
button:enabled:hover {
  background: var(--accent-soft);
  color: var(--accent-deep);
}
button:disabled {
  opacity: 0.4;
}
button svg {
  width: 18px;
}
output {
  min-width: 48px;
}
.paging span {
  min-width: 56px;
}
</style>
