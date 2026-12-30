<script setup lang="ts">
import { computed } from 'vue';
import { photoCaption } from '../photoCaption';
import AppImage from '@/shared/components/AppImage.vue';
import { mediaThumbnailUrl } from '@/shared/utils/media';
import type { MediaFile } from '@/shared/types/entities';

const props = defineProps<{ media: MediaFile }>();

const date = computed(() => props.media.takenDate || props.media.owners?.[0]?.date);
const title = computed(() => photoCaption(props.media));
const emit = defineEmits<{
  (e: 'select', media: MediaFile): void;
}>();
</script>

<template>
  <button type="button" class="media-card" @click="emit('select', props.media)">
    <AppImage
      class="print"
      ratio="var(--photo-ratio,1.58)"
      :src="mediaThumbnailUrl(media.id, 'medium')"
      alt=""
    />
    <div class="media-meta">
      <time v-if="date" :datetime="date" :title="media.takenDate ? '拍摄日期' : '记录日期'">{{
        date.replaceAll('-', '.')
      }}</time>
      <span v-else-if="media.templatePhoto" class="media-date">模板配图</span>
      <span class="media-name" :title="title">{{ title }}</span>
    </div>
  </button>
</template>

<style scoped>
.media-card {
  container-type: inline-size;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  align-self: start;
  text-align: left;
  cursor: pointer;
  border-radius: 6px;
}
.print {
  width: 100%;
  max-height: var(--print-height, none);
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--surface-raised);
  box-shadow:
    0 2px 3px #2716260a,
    0 6px 14px #27162612;
}
.print :deep(img) {
  border-radius: 3px;
}
.media-meta {
  display: var(--photo-caption, flex);
  align-items: baseline;
  gap: var(--photo-gap, 9px);
  padding: 10px 3px 3px;
}
.media-meta time,
.media-date {
  color: var(--warm);
  font: 500 12px/1.4 var(--font-serif);
  font-variant-numeric: tabular-nums;
  flex: none;
}
.media-name {
  color: var(--ink);
  font: 550 15px/1.55 var(--font-serif);
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.media-card:is(:hover, :focus-visible) .media-name {
  color: var(--accent-deep);
}
.media-card:is(:hover, :focus-visible) .print {
  box-shadow: 0 7px 20px #27162626;
  border-color: var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not(.reduce-motion) .print {
    transition:
      transform 0.22s ease,
      box-shadow 0.22s ease;
  }
  :root:not(.reduce-motion) .media-card:is(:hover, :focus-visible) .print {
    transform: translateY(-3px);
  }
}
@container (max-width:230px) {
  .media-meta {
    display: grid;
    gap: 3px;
    padding-top: 6px;
  }
}
</style>
