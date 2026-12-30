<script setup lang="ts">
import { temporary as sessionStorage } from '@/local/session';

import { BookOpen, CalendarDays, ChevronRight } from 'lucide-vue-next';
import { mediaThumbnailUrl } from '@/shared/utils/media';
import { catalog } from '@/local/catalog';
import { watch, computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import AppDialog from '@/shared/components/AppDialog.vue';
import ResourceState from '@/shared/components/ResourceState.vue';
import { useResource } from '@/shared/composables/useResource';
import { todayKey, validDateKey } from '@/shared/utils/date';
import { yearbookApi } from '../api/yearbook.api';

const props = defineProps<{ mode: 'random' | 'today' }>();
const emit = defineEmits<{ read: [date: string]; close: [] }>();
const auth = useAuthStore();
const random = props.mode === 'random';
const key = 'mylife.lastMemory.' + auth.user?.id;
let previous: string | undefined;
try {
  const stored = sessionStorage.getItem(key);
  if (stored && validDateKey(stored)) previous = stored;
} catch {
  /* 禁用存储时仍可翻阅 */
}
const { data, loading, error, retry } = useResource(() =>
  yearbookApi.memories(random, random ? previous : undefined),
);
const today = todayKey();
const memories = computed(() => {
  if (random || !data.value?.length) return [];
  const dates = new Set(data.value);
  const entries = new Map<string, { title: string; count: number; photo?: string }>();
  for (const row of catalog().index) {
    if (!dates.has(row.date)) continue;
    const previous = entries.get(row.date);
    if (previous) {
      previous.count++;
      previous.photo ||= row.coverMediaId;
    } else {
      entries.set(row.date, {
        title: row.title?.trim() || row.text?.trim().slice(0, 30) || '未命名记录',
        count: 1,
        photo: row.coverMediaId,
      });
    }
  }
  return data.value.map((date) => ({
    date,
    years: Number(today.slice(0, 4)) - Number(date.slice(0, 4)),
    entry: entries.get(date),
  }));
});
watch(data, (dates) => {
  if (!random || !dates?.length) return;
  try {
    sessionStorage.setItem(key, dates[0]);
  } catch {
    /* 下次允许重复 */
  }
  emit('read', dates[0]);
});
</script>

<template>
  <AppDialog
    v-if="!random || error || (data && !data.length)"
    visible
    width="526px"
    :icon="random ? BookOpen : CalendarDays"
    :title="random ? '随手翻一页' : '那年今日'"
    @close="emit('close')"
  >
    <ResourceState :loading="loading" :error="error" @retry="retry">
      <p v-if="!data?.length" class="empty">
        {{
          random ? '还没有过去的记录。写下今天，明天就可以翻到这一页。' : '往年的今天还没有留下记录。'
        }}
      </p>
      <ol v-else class="past-days" aria-label="往年同一天的记录">
        <li v-for="{ date, years, entry } in memories" :key="date">
          <button type="button" @click="emit('read', date)">
            <time :datetime="date"
              >{{ date.slice(0, 4) }}<small>{{ years }} 年前</small></time
            >
            <span class="past-copy">
              <span
                >{{ Number(date.slice(5, 7)) }} 月 {{ Number(date.slice(8)) }} 日
                <span v-if="entry && entry.count > 1"> · {{ entry.count }} 篇</span>
              </span>
              <strong v-if="entry" :title="entry.title">{{ entry.title }}</strong>
            </span>
            <img v-if="entry?.photo" :src="mediaThumbnailUrl(entry.photo)" alt="" loading="lazy" />
            <ChevronRight :size="17" aria-hidden="true" />
          </button>
        </li>
      </ol>
    </ResourceState>
  </AppDialog>
  <span v-else class="opening" role="status">正在翻页…</span>
</template>

<style scoped>
.opening {
  position: fixed;
  z-index: 10;
  bottom: 10vh;
  left: 50%;
  transform: translateX(-50%);
  background: var(--surface);
  padding: 14px;
  border-radius: 12px;
}
.past-days {
  margin: 0;
  padding: 0;
  list-style: none;
}
.past-days li + li {
  border-top: 1px solid var(--line);
}
.past-days button {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 16px;
  text-align: left;
  padding: 14px 10px;
  border: 0;
  background: none;
  border-radius: 12px;
  color: var(--ink);
}
.past-days button:hover {
  background: var(--accent-soft);
}
.past-days button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
time {
  font: 600 21px/1.3 var(--font-numeral);
  color: var(--warm);
  text-align: center;
  padding-right: 16px;
  border-right: 1px solid var(--line-strong);
}
time small,
.past-copy > span {
  display: block;
  color: var(--muted);
  font: 500 13px/1.7 var(--font-sans);
}
.past-copy {
  flex: 1;
  min-width: 0;
}
.past-copy strong {
  display: block;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  font: 600 16px/1.7 var(--font-serif);
}
img {
  width: 72px;
  height: 50px;
  object-fit: cover;
  border-radius: 8px;
}
svg {
  color: var(--muted);
}
.empty {
  color: var(--ink-2);
  line-height: 1.9;
  text-align: center;
  padding: 20px 10px;
}
@media (max-height: 600px) {
  .past-days button {
    padding-block: 10px;
  }
}
</style>
