<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Image as ImageIcon, Maximize2, BookOpen, CalendarDays } from 'lucide-vue-next';
import { alias, catalog, photoUrl } from '@/local/catalog';
import PhotoViewer from '@/modules/yearbook/components/PhotoViewer.vue';
import { closeFinder } from '../finder';
import type { SearchItem } from '../api/search.api';

const props = defineProps<{ item: SearchItem; label: string; query: string }>();
const entry = computed(() =>
  props.item.type === 'media' ? null : catalog().entries.get(props.item.id),
);
const media = computed(() => (props.item.type === 'media' ? catalog().media.get(props.item.id) : null));
const images = computed(() => {
  const ids: string[] =
    entry.value?.photos.map((photo: { id: string }) => alias(photo.id)) ??
    (props.item.coverMediaId ? [props.item.coverMediaId] : []);
  return ids.map((id) => ({ id, src: photoUrl(id, false) })).filter((photo) => photo.src);
});
const matchingCaptions = computed(() => {
  const term = props.query.trim().toLowerCase();
  return term
    ? images.value.filter((image) =>
        catalog().media.get(image.id)?.description?.toLowerCase().includes(term),
      )
    : [];
});
const first = computed(() => matchingCaptions.value[0] || images.value[0]);
const viewing = ref(false);
const icon = computed(() =>
  props.item.type === 'media' ? ImageIcon : props.item.type === 'event' ? CalendarDays : BookOpen,
);
// 从原图背面跳转到关联日记时，只在导航完成后收起搜索。
const route = useRoute();
watch(
  () => route.fullPath,
  () => closeFinder(),
);
</script>

<template>
  <div class="preview-layout" :class="{ illustrated: images.length, photograph: media }">
    <div class="reading" data-search-text>
      <header>
        <component :is="icon" :size="16" aria-hidden="true" />{{ label }}<time>{{ item.date }}</time>
      </header>
      <h3>{{ item.title || '无标题' }}</h3>
      <template v-if="entry">
        <p v-if="entry.text">{{ entry.text }}</p>
        <p v-if="entry.understanding">{{ entry.understanding }}</p>
        <p v-if="entry.questions">{{ entry.questions }}</p>
        <small v-if="entry.tags || entry.weather">{{
          [entry.weather, entry.tags].filter(Boolean).join(' · ')
        }}</small>
        <section v-if="matchingCaptions.length">
          <strong>照片题记</strong>
          <p v-for="photo in matchingCaptions" :key="photo.id">
            {{ catalog().media.get(photo.id)?.description }}
          </p>
        </section>
        <section v-for="note in entry.later" :key="note.id">
          <strong>后来</strong><time>{{ note.date }}</time>
          <p>{{ note.text }}</p>
        </section>
      </template>
      <template v-else-if="media">
        <small v-if="media.originalName !== item.title">{{ media.originalName }}</small>
        <section v-if="media.owners.length">
          <strong>收录于</strong>
          <p v-for="owner in media.owners" :key="owner.id">
            {{ owner.date }}　{{ owner.title || '无标题' }}
          </p>
        </section>
      </template>
      <p v-else>{{ item.snippet }}</p>
    </div>
    <button
      v-if="images.length"
      class="print"
      type="button"
      aria-label="查看原图"
      @click="viewing = true"
    >
      <img :src="first.src" :alt="item.title || '照片'" />
      <span
        ><Maximize2 :size="14" aria-hidden="true" />查看原图{{
          images.length > 1 ? ' · ' + images.length + ' 张' : ''
        }}</span
      >
    </button>
    <PhotoViewer
      v-if="viewing && images.length"
      :photos="images"
      :start="first.src"
      :caption="item.title || ''"
      :date="item.date"
      @close="viewing = false"
    />
  </div>
</template>

<style scoped>
.preview-layout {
  padding: clamp(16px, 3cqw, 26px);
  color: var(--ink);
  user-select: text;
}
.illustrated {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 40%;
  align-items: start;
  gap: 18px;
}
.photograph {
  grid-template-columns: 38% minmax(0, 1fr);
}
.reading {
  overflow-wrap: anywhere;
}
header {
  display: flex;
  align-items: center;
  gap: 7px;
  font: var(--type-meta);
  color: var(--accent-deep);
}
time {
  margin-left: 6px;
  font: var(--type-meta);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
h3 {
  font: 600 clamp(18px, 3cqw, 24px) / 1.5 var(--font-serif);
  margin: 10px 0 8px;
  text-wrap: pretty;
}
p {
  margin: 0 0 8px;
  font: var(--type-reading);
  color: var(--ink-2);
  white-space: pre-wrap;
}
small {
  display: block;
  font: var(--type-meta);
  color: var(--muted);
}
section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
section strong {
  color: var(--warm);
  font: 600 16px var(--font-serif);
}
section p {
  margin: 6px 0 0;
}
.photograph section p {
  font: var(--type-meta);
}
.print {
  position: sticky;
  top: clamp(16px, 3cqw, 26px);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: calc(100cqh - 2 * clamp(16px, 3cqw, 26px));
  min-height: 96px;
  border: 0;
  padding: 0;
  background: color-mix(in srgb, var(--bg) 60%, var(--surface));
  border-radius: 12px;
  overflow: hidden;
  cursor: zoom-in;
}
.print img {
  max-width: 100%;
  max-height: 100%;
  border-radius: 9px;
  object-fit: contain;
}
.print span {
  position: absolute;
  bottom: 8px;
  right: 8px;
  display: flex;
  gap: 6px;
  align-items: center;
  border-radius: 20px;
  padding: 5px 10px;
  font: var(--type-meta);
  background: #211b2fba;
  color: white;
}
.print:hover span {
  background: var(--accent);
  color: var(--on-accent);
}
@container (max-height:240px) {
  .preview-layout {
    padding: 12px;
    gap: 12px;
  }
  .print {
    top: 12px;
    height: calc(100cqh - 24px);
  }
  h3 {
    font-size: 18px;
    margin-block: 5px;
  }
  section {
    margin-top: 10px;
    padding-top: 8px;
  }
}
</style>
