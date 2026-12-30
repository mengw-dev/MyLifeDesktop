<script setup lang="ts">
import { RotateCw, ChevronRight, CalendarDays } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import type { MediaFile } from '@/shared/types/entities';
import { mediaApi } from '@/modules/media/api/media.api';
import { useResource } from '@/shared/composables/useResource';
import RecordKind from '@/shared/components/RecordKind.vue';
import { yearbookApi } from '../api/yearbook.api';

const props = defineProps<{ mediaId?: string; media?: MediaFile; caption?: string; date?: string }>();
const emit = defineEmits<{ navigate: [] }>();
const route = useRoute();
const returnQuery = computed(() => ({
  source:
    route.name === 'manage-albums'
      ? 'album'
      : route.name === 'library'
        ? 'library'
        : route.query.source,
  back: ['manage-albums', 'library'].includes(String(route.name)) ? route.fullPath : route.query.back,
  fromSearch: route.query.fromSearch,
  fromYearbook: route.query.fromYearbook,
  center: route.query.center,
  scale: route.query.scale,
  offset: route.query.offset,
}));
const flipped = defineModel<boolean>('flipped', { default: false });
const id = computed(() => props.media?.id || props.mediaId);
// 只有翻到背面才查询照片关联，不为相册缩略图预取。
const { data, error, loading, retry } = useResource(async () => {
  if (!flipped.value || !id.value) return null;
  const [photo, entries] = await Promise.all([
    props.media || mediaApi.detail(id.value),
    yearbookApi.photoEntries(id.value),
  ]);
  return { photo, entries };
});
</script>

<template>
  <div class="photo-frame">
    <div class="print" :class="{ flipped }">
      <div class="front" :inert="flipped"><slot /></div>
      <section class="back" :key="id" :inert="!flipped" aria-label="照片背面" tabindex="0">
        <template v-if="!id">
          <small>示例插图 · {{ date }}</small>
          <p>{{ caption }}</p>
        </template>
        <span v-else-if="loading" role="status">正在读取题记…</span>
        <button v-else-if="error" class="quiet-button" @click="retry">重新读取照片资料</button>
        <template v-else-if="data">
          <small
            ><CalendarDays :size="16" aria-hidden="true" />{{
              data.photo.takenDate ? '摄于 ' + data.photo.takenDate : '未填写拍摄日期'
            }}</small
          >
          <p :class="{ untitled: !data.photo.description }">
            {{ data.photo.description || '这张照片还没有题记。' }}
          </p>
          <small>{{
            data.entries.length ? '收录于 ' + data.entries.length + ' 篇记录' : '尚未关联日记或事件'
          }}</small>
          <RouterLink
            v-for="row in data.entries"
            :key="row.type + row.id"
            :to="
              row.type === 'diary'
                ? {
                    name: 'timeline-day',
                    params: { date: row.date },
                    query: { ...returnQuery, focusType: row.type, focusId: row.id },
                  }
                : {
                    name: 'timeline-entry',
                    params: { date: row.date, type: row.type, id: row.id },
                    query: returnQuery,
                  }
            "
            @click="emit('navigate')"
          >
            <RecordKind :type="row.type" /><time>{{ row.date }}</time
            ><span>{{ row.title || '未命名记录' }}</span
            ><ChevronRight :size="17" />
          </RouterLink>
        </template>
      </section>
    </div>
    <div class="photo-tools">
      <slot name="tools" />
      <button
        class="quiet-button flip-button"
        :aria-pressed="flipped"
        type="button"
        @click="flipped = !flipped"
      >
        <RotateCw :size="16" aria-hidden="true" />{{ flipped ? '翻回正面' : '翻看背面' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.photo-frame {
  min-width: 0;
  text-align: center;
  perspective: 1400px;
}
.print {
  transform-style: preserve-3d;
  position: relative;
  min-height: 190px;
  margin-bottom: 8px;
}
.front,
.back {
  backface-visibility: hidden;
  border-radius: 14px;
}
.front {
  display: grid;
  place-items: center;
  min-height: inherit;
}
.back {
  position: absolute;
  inset: 0;
  overflow: auto;
  padding: clamp(16px, 5%, 42px);
  text-align: left;
  background: var(--sheet);
  color: var(--ink);
  border: 1px solid var(--line);
  box-shadow: inset 0 0 28px #6e51250a;
  transform: rotateY(180deg);
  overflow-wrap: anywhere;
}
.back:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -3px;
}
small {
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--warm);
  font: var(--type-meta);
  margin: 0 0 9px;
}
p {
  margin: 10px 0 23px;
  white-space: pre-wrap;
  font: 500 clamp(17px, 1.7vw, 21px) / 1.8 var(--font-serif);
}
p.untitled {
  color: var(--muted);
  font-size: 16px;
}
a {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 13px 2px;
  border-top: 1px solid var(--line);
  font-size: 14px;
  color: var(--ink-2);
}
a span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
a time,
a svg {
  flex: none;
}
a time {
  font-variant-numeric: tabular-nums;
  font-size: 13px;
}
a svg {
  margin-left: auto;
  color: var(--muted);
}
a:hover {
  color: var(--accent-deep);
}
.photo-tools {
  display: flex;
  justify-content: center;
  gap: 10px;
  align-items: center;
  padding-top: 4px;
}
.flip-button {
  display: flex;
  gap: 7px;
  align-items: center;
  min-height: 38px;
  padding: 5px 13px;
  color: var(--accent-deep);
  font: 500 14px var(--font-sans);
  border: 1px solid var(--line);
  border-radius: 11px;
}
.flip-button[aria-pressed='true'],
.flip-button:hover {
  background: var(--accent-soft);
}
.flipped {
  transform: rotateY(180deg);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not(.reduce-motion) .print {
    transition: transform 0.56s cubic-bezier(0.25, 0.65, 0.2, 1);
  }
}
</style>
