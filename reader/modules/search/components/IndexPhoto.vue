<script setup lang="ts">
import { computed, ref } from 'vue';
import { Image as PhotoIcon, Maximize2, ChevronRight, Images } from 'lucide-vue-next';
import { yearbookApi, type Bookmark } from '@/modules/yearbook/api/yearbook.api';
import { mediaApi } from '@/modules/media/api/media.api';
import PhotoViewer from '@/modules/yearbook/components/PhotoViewer.vue';
import RecordKind from '@/shared/components/RecordKind.vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import { mediaUrl } from '@/shared/utils/media';
import { useResource } from '@/shared/composables/useResource';
import type { SearchItem } from '../api/search.api';

const props = defineProps<{ item: SearchItem; pageOf: (date: string) => number }>();
defineEmits<{ close: []; read: [entry: Bookmark]; album: [] }>();
const { data, loading, error, retry } = useResource(() => yearbookApi.photoEntries(props.item.id));
const file = useResource(() => mediaApi.detail(props.item.id));
const source = computed(() => mediaUrl(props.item.id));
const full = ref(false);
const failed = ref(false);
const attempt = ref(0);
const date = computed(() => file.data.value?.takenDate || props.item.date);
const title = computed(() => {
  const media = file.data.value;
  if (media?.description?.trim()) return media.description.trim();
  const name = media?.originalName || props.item.title || '';
  const clean = name.replace(/\.(?:jpe?g|png|webp)$/i, '');
  return (
    (clean.startsWith(date.value + ' ') ? clean.slice(date.value.length).trim() : clean) || '未命名照片'
  );
});
</script>
<template>
  <AppDialog visible :icon="PhotoIcon" title="照片" width="936px" @close="$emit('close')">
    <div class="photo-index">
      <button
        v-if="!failed"
        type="button"
        class="photo-frame"
        aria-label="查看照片原图"
        @click="full = true"
      >
        <img :key="attempt" :src="source" :alt="title" @error="failed = true" />
        <Maximize2 :size="17" aria-hidden="true" />
      </button>
      <button
        v-else
        type="button"
        class="quiet-button"
        @click="
          failed = false;
          attempt++;
        "
      >
        照片未能打开，重新读取
      </button>
      <section class="photo-info">
        <div class="photo-text">
          <div class="date">
            {{ file.data.value?.takenDate ? '拍摄日期' : '索引日期' }} <time>{{ date }}</time>
          </div>
          <h3>{{ title }}</h3>
          <details v-if="file.data.value">
            <summary>文件信息</summary>
            <p>{{ file.data.value.originalName }}</p>
            <small v-if="file.data.value.sizeBytes"
              >{{ Math.ceil(file.data.value.sizeBytes / 1024) }} KB</small
            >
          </details>
          <button v-else-if="file.error.value" type="button" class="quiet-button" @click="file.retry">
            重新读取文件信息
          </button>
          <div class="links">
            <strong
              >关联书页<span v-if="data?.length"> · {{ data.length }}</span></strong
            >
            <span v-if="loading" role="status">正在查找关联书页…</span>
            <button v-else-if="error" type="button" class="quiet-button" @click="retry">
              重新查找关联书页
            </button>
            <p v-else-if="!data?.length">这张照片还没有关联日记或事件。</p>
            <button
              v-for="entry in data"
              :key="entry.type + entry.id"
              type="button"
              class="linked-entry"
              @click="$emit('read', entry)"
            >
              <span class="byline"
                ><RecordKind :type="entry.type" icon-only />{{ entry.date }}
                <span v-if="pageOf(entry.date)">第 {{ pageOf(entry.date) }} 页</span></span
              >
              <span>{{
                entry.title && entry.title !== title
                  ? entry.title
                  : entry.type === 'diary'
                    ? '阅读这篇日记'
                    : '查看这件事'
              }}</span>
              <ChevronRight :size="17" aria-hidden="true" />
            </button>
          </div>
        </div>
        <button type="button" class="quiet-button album-link" @click="$emit('album')">
          <Images :size="16" aria-hidden="true" />在相册中查看
        </button>
      </section>
    </div>
    <PhotoViewer
      v-if="full"
      :photos="[{ id: item.id, src: source }]"
      :start="source"
      :date="date"
      :caption="title"
      @close="full = false"
    />
  </AppDialog>
</template>
<style scoped>
.photo-index {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(235px, 31%, 292px);
  gap: clamp(16px, 2vw, 24px);
  height: clamp(275px, min(58vh, 51vw), 452px);
  padding: 3px;
}
.photo-frame {
  display: grid;
  place-items: center;
  position: relative;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  background: var(--bg-soft);
  padding: 0;
  cursor: zoom-in;
  min-height: 0;
}
.photo-frame img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.photo-frame svg {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 8px;
  box-sizing: content-box;
  color: white;
  background: #1e162ab5;
  border-radius: 10px;
}
.photo-frame:hover svg {
  background: #1e162ae0;
}
.photo-info {
  display: flex;
  flex-direction: column;
  gap: 15px;
  min-height: 0;
  min-width: 0;
}
.photo-text {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  padding: 2px 6px 4px 2px;
  overflow-wrap: anywhere;
  color: var(--muted);
  font: 400 13px/1.65 var(--font-sans);
}
.date,
.byline,
.album-link {
  display: flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}
.date time {
  color: var(--warm);
  font-size: 14px;
}
h3 {
  color: var(--ink);
  margin: 8px 0 4px;
  font: 600 clamp(20px, 1.9vw, 25px) / 1.5 var(--font-serif);
  white-space: pre-wrap;
  user-select: text;
}
summary {
  width: fit-content;
  cursor: pointer;
  padding: 4px 0;
}
details p,
.links p {
  margin: 0;
  user-select: text;
}
.links {
  display: grid;
  gap: 9px;
  border-top: 1px solid var(--line);
  margin-top: 16px;
  padding-top: 16px;
}
.links strong {
  color: var(--ink-2);
  font-size: 14px;
}
.linked-entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 8px;
  align-items: center;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
  font: 500 15px/1.5 var(--font-sans);
  background: var(--bg-soft);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px;
}
.linked-entry:hover {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.linked-entry > svg {
  grid-area: 1 / 2 / 3 / 3;
  color: var(--accent-deep);
}
.byline {
  font: 400 12px/1.5 var(--font-sans);
  color: var(--muted);
  flex-wrap: wrap;
}
.album-link {
  justify-content: center;
  min-height: 40px;
}
@media (max-height: 620px) {
  .links {
    padding-top: 8px;
    margin-top: 7px;
    gap: 5px;
  }
  .linked-entry {
    padding: 9px;
  }
  h3 {
    margin: 4px 0;
  }
  .photo-info {
    gap: 10px;
  }
}
@media (max-width: 620px) {
  .photo-index {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }
  .photo-frame {
    height: 36vh;
  }
}
</style>
