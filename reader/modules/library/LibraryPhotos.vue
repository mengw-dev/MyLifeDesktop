<script setup lang="ts">
import { computed, ref } from 'vue'
import PhotoViewer from '@/modules/yearbook/components/PhotoViewer.vue'
import AppImage from '@/shared/components/AppImage.vue'
import { mediaThumbnailUrl, mediaUrl, trialIllustrationUrl } from '@/shared/utils/media'

const props = defineProps<{
  illustrationId?: string | null
  mediaIds: string[]
  title?: string | null
  date: string
}>()
const illustration = computed(() => trialIllustrationUrl(props.illustrationId))
const count = computed(() => props.mediaIds.length + (illustration.value ? 1 : 0))
const photo = ref<{ src: string; id?: string }>()
const photos = computed(() => {
  const rows: { src:string; id?:string }[] = props.mediaIds.map(id => ({id,src:mediaUrl(id)}))
  if (illustration.value) rows.unshift({src:illustration.value})
  return rows
})
</script>

<template>
  <div class="reading-photos" :class="{ single: count === 1, quartet: count === 4 }">
    <button v-if="illustration" type="button" aria-label="查看日记插图原图" @click="photo = { src: illustration }">
      <AppImage :src="illustration" :alt="(title || '日记') + '插图'" natural loading="eager" />
    </button>
    <button v-for="id in mediaIds" :key="id" type="button" @click="photo = { id, src: mediaUrl(id) }">
      <img :src="count === 1 ? mediaUrl(id) : mediaThumbnailUrl(id, 'medium')" alt="查看记录原图" loading="lazy">
    </button>
    <PhotoViewer v-if="photo" :photos="photos" :start="photo.src" :date="date" :caption="title || ''" @close="photo = undefined" />
  </div>
</template>

<style scoped>
.reading-photos {
  --reading-photo-height: min(42dvh, 360px);
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
  gap: 12px;
  margin-top: var(--photo-gap, 18px);
}
.single { --reading-photo-height: min(56dvh, 560px); }
button {
  display: grid;
  place-items: center;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
}
button :deep(img) {
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: var(--reading-photo-height);
  object-fit: contain;
  border-radius: 13px;
  box-shadow: var(--shadow-panel), 0 8px 20px rgb(30 18 12 / 9%);
}
button :deep(.app-image) { overflow: visible; }
button :deep(.app-image:has(.image-fallback)) { width: min(100%, 320px); }

@media (min-width: 721px) and (min-height:460px) {
  /* 正文和页脚先按实际高度排版，照片平分余量。每行有下限，空间不够时整页自然滚动。 */
  .reading-photos {
    flex: 1 0 auto;
    grid-auto-rows: minmax(clamp(112px, 14dvh, 144px), 1fr);
  }
  .single {
    grid-auto-rows: minmax(clamp(184px, 31dvh, 320px), 1fr);
    max-height: min(56dvh, 560px);
  }
  .quartet { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .quartet > button:nth-child(odd) { justify-items: end; }
  .quartet > button:nth-child(even) { justify-items: start; }
  button, button :deep(.app-image) {
    --reading-photo-height: 100%;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    width: 100%;
    height: 100%;
    contain: size;
  }
  .quartet button :deep(.app-image.natural) { justify-items: inherit; }
}
</style>
