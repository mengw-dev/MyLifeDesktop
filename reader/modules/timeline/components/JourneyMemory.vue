<script setup lang="ts">
import { vaultStatus } from '@/local/session';
import { computed, ref, watch } from 'vue';
import { confirmChange } from '@/shared/composables/confirmChange';
import { useAuthStore } from '@/stores/auth';
import { useResource } from '@/shared/composables/useResource';
import { mediaThumbnailUrl, mediaUrl } from '@/shared/utils/media';
import { ChevronRight, PenLine, Maximize2, ArrowRight, BookOpen, Flag } from 'lucide-vue-next';
import PhotoViewer from '@/modules/yearbook/components/PhotoViewer.vue';
import { useRoute } from 'vue-router';
import RecordKind from '@/shared/components/RecordKind.vue';
import MonthReviewEditor from './review/MonthReviewEditor.vue';
import { fetchMonthProfile } from '../api/timeline.api';
import { useTimelineStore } from '../stores/timeline';
import type { JourneyMemory } from '../types/journey';
import type { MonthProfile } from '../types/timeline';

const props = defineProps<{ memory: JourneyMemory }>();
const emit = defineEmits<{ open: []; read: []; retry: []; annual: []; dismiss: [] }>();
const viewing = ref(false);
const route = useRoute();
// 长卷定位也会改写路径。只有从照片背面进入记录时才需要收起概览。
watch(
  () => route.name,
  (name) => {
    if (name === 'timeline-day' || name === 'timeline-entry') emit('dismiss');
  },
);
const coverId = computed(() =>
  props.memory.level === 'month' && props.memory.source === 'profile'
    ? review.data.value?.coverMediaId
    : props.memory.coverId,
);
const original = computed(() => (coverId.value ? mediaUrl(coverId.value) : ''));
const diaryCount = computed(() => props.memory.kinds.find((item) => item.type === 'diary')?.count);
const studyCount = computed(() => props.memory.kinds.find((item) => item.type === 'study')?.count);
const description = computed(() => {
  if (props.memory.source === 'entry') return props.memory.entry?.snippet;
  if (props.memory.source !== 'profile') return '';
  return props.memory.level === 'month' ? review.data.value?.summary : props.memory.summary;
});
const entryOnly = computed(() => props.memory.source === 'entry');
const artwork = computed(() => {
  const item = props.memory;
  if (item.source === 'profile' && item.level === 'month') {
    const id = review.data.value?.coverMediaId;
    return id ? mediaThumbnailUrl(id, 'medium') : '';
  }
  return item.source === 'profile' || entryOnly.value ? item.cover : '';
});
const portrait = ref(false);
function imageLoaded(event: Event) {
  const image = event.target as HTMLImageElement;
  portrait.value = image.naturalHeight > image.naturalWidth;
}

const timeline = useTimelineStore();
const auth = useAuthStore();
const editing = ref(false);
const editor = ref<InstanceType<typeof MonthReviewEditor>>();
const isEditing = computed(() => !!(editor.value?.dirty || editor.value?.busy));
const review = useResource(async () => {
  void auth.generation;
  if (props.memory.level !== 'month') return undefined;
  const [year, month] = props.memory.key.split('-').map(Number);
  return fetchMonthProfile(year, month);
});

async function confirmDiscard() {
  if (editor.value?.busy) return false;
  if (!editor.value?.dirty) return true;
  try {
    await confirmChange('放弃这次尚未保存的回顾修改？', '未保存的修改', {
      type: 'warning',
      confirmButtonClass: 'danger-confirm',
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑',
    });
    editor.value?.discard();
    return true;
  } catch {
    return false;
  }
}

async function cancelEditing() {
  if (await confirmDiscard()) editing.value = false;
}

function onSaved(profile: MonthProfile) {
  review.data.value = profile;
  editing.value = false;
  timeline.invalidateTimelineData();
}

defineExpose({ editing, isEditing, confirmDiscard });
</script>

<template>
  <section class="memory" :aria-busy="memory.status === 'loading'">
    <MonthReviewEditor
      v-if="editing && review.data.value"
      ref="editor"
      :profile="review.data.value"
      cancellable
      @saved="onSaved"
      @cancel="cancelEditing"
    />
    <template v-else>
      <div class="memory-body">
        <div class="review-line">
          <h2>{{ entryOnly && memory.entry?.title ? memory.entry.title : memory.title }}</h2>
          <button
            v-if="!vaultStatus().guest && memory.status === 'ready' && memory.level === 'year'"
            @click="$emit('annual')"
          >
            <PenLine :size="15" aria-hidden="true" />{{
              memory.source === 'profile' ? '编辑年度回顾' : '写年度回顾'
            }}
          </button>
          <button v-else-if="!vaultStatus().guest && review.data.value" @click="editing = true">
            <PenLine :size="15" aria-hidden="true" />{{
              memory.source === 'profile' ? '编辑月度回顾' : '写月度回顾'
            }}
          </button>
        </div>
        <div
          v-if="artwork || description || memory.status === 'error' || review.error.value"
          class="overview"
          :class="{ illustrated: artwork && description }"
        >
          <button
            v-if="artwork"
            class="print"
            :disabled="!original"
            aria-label="查看回顾原图"
            @click="viewing = true"
          >
            <img
              :src="artwork"
              class="cover"
              :class="{ portrait }"
              alt="回忆照片"
              @load="imageLoaded"
            />
            <Maximize2 v-if="original" :size="15" aria-hidden="true" />
          </button>
          <p v-if="memory.status === 'error'" role="alert">{{ memory.summary }}</p>
          <p v-else-if="review.error.value" role="alert">
            {{ review.error.value }} <button class="quiet-button" @click="review.retry">重试</button>
          </p>
          <p v-else-if="description" class="passage" tabindex="0">{{ description }}</p>
        </div>
        <button v-if="memory.entry" class="fragment" @click="$emit('read')">
          <time>{{ memory.entry.date.replaceAll('-', ' / ') }}</time>
          <RecordKind :type="memory.entry.type" />
          <strong>{{ entryOnly ? '读这一篇' : memory.entry.title || memory.entry.snippet }}</strong>
          <ChevronRight :size="17" aria-hidden="true" />
        </button>
      </div>
      <footer v-if="memory.status === 'ready'" class="dialog-actions">
        <div class="totals">
          <span v-if="diaryCount"
            ><BookOpen :size="15" aria-hidden="true" />日记 {{ diaryCount }} 篇</span
          >
          <span v-if="studyCount"><RecordKind type="study" icon-only />学习 {{ studyCount }} 篇</span>
          <span v-if="memory.eventCount"
            ><Flag :size="15" aria-hidden="true" />事件 {{ memory.eventCount }} 件</span
          >
        </div>
        <button class="primary-link" @click="$emit('open')">
          {{
            memory.level === 'day' ? '打开这一天' : memory.level === 'year' ? '按月浏览' : '按日浏览'
          }}
          <ArrowRight :size="16" aria-hidden="true" />
        </button>
      </footer>
      <button v-else-if="memory.status === 'error'" class="quiet-button" @click="$emit('retry')">
        重新读取
      </button>
      <PhotoViewer
        v-if="viewing && original && coverId"
        :photos="[{ id: coverId, src: original }]"
        :start="original"
        :date="memory.label"
        :caption="memory.title"
        @close="viewing = false"
      />
    </template>
  </section>
</template>

<style scoped>
.memory-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: 2px 3px 4px;
}
.review-line,
.review-line button,
.fragment,
.totals,
.totals span,
.dialog-actions button {
  display: flex;
  align-items: center;
  gap: 8px;
}
.review-line {
  justify-content: space-between;
  gap: 20px;
}
h2 {
  margin: 0;
  font: 600 clamp(21px, 2.2vw, 27px) / 1.5 var(--font-serif);
  color: var(--ink);
  overflow-wrap: anywhere;
}
.review-line button,
.fragment {
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  color: var(--accent-deep);
  background: none;
  font: var(--type-meta);
  white-space: nowrap;
}
.review-line button {
  flex: none;
  border-radius: 18px;
}
.review-line button:hover,
.fragment:hover {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.overview {
  display: grid;
  min-width: 0;
  gap: clamp(14px, 2vw, 24px);
  align-items: start;
}
.illustrated {
  grid-template-columns: 37% minmax(0, 1fr);
}
.print {
  position: relative;
  display: block;
  border-radius: 12px;
  width: 100%;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 3px 9px #241d3319;
  cursor: zoom-in;
}
.print:enabled:hover {
  border-color: var(--accent);
}
.print svg {
  position: absolute;
  right: 12px;
  bottom: 12px;
  box-sizing: content-box;
  padding: 6px;
  background: #241e33a8;
  border-radius: 8px;
  color: white;
}
.cover {
  display: block;
  width: 100%;
  height: clamp(142px, 27vh, 210px);
  object-fit: cover;
  border-radius: 8px;
}
.cover.portrait {
  object-fit: contain;
  background: var(--bg-soft);
}
p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--ink-2);
  font: var(--type-reading);
}
.passage {
  max-height: clamp(154px, calc(var(--page-height) - 336px), 332px);
  overflow: auto;
  padding-right: 6px;
  scrollbar-width: thin;
  overscroll-behavior: contain;
  user-select: text;
}
.fragment {
  min-width: 0;
  text-align: left;
  background: var(--bg-soft);
  gap: 12px;
  min-height: 48px;
}
.fragment time {
  color: var(--warm);
  font-variant-numeric: tabular-nums;
}
.fragment strong {
  color: var(--ink);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fragment svg {
  flex: none;
  margin-left: auto;
}
footer.dialog-actions {
  justify-content: space-between;
  background: var(--sheet);
  padding: 14px 3px 2px;
  margin-top: 14px;
}
.totals {
  gap: 18px;
  color: var(--muted);
  font: var(--type-meta);
}
.totals span:first-child svg {
  color: var(--warm);
}
.totals span:last-child .lucide-flag {
  color: var(--mark-event);
}
@media (max-height: 610px) {
  .memory-body {
    gap: 10px;
  }
  .fragment {
    min-height: 40px;
  }
  footer.dialog-actions {
    margin-top: 8px;
    padding-top: 9px;
  }
}
</style>
