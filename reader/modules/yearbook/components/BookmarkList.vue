<script setup lang="ts">
import { Bookmark as BookmarkIcon, ChevronRight } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { bookPage } from '@/modules/library/catalog'
import { useRouter } from 'vue-router'
import AppDialog from '@/shared/components/AppDialog.vue'
import RecordKind from '@/shared/components/RecordKind.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import { useBookmarks } from '../reading'
import type { Bookmark } from '../api/yearbook.api'

const props = defineProps<{ catalog: boolean }>()
const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const { data, loading, error, retry } = useBookmarks()
const sections = ref<HTMLElement[]>([])
function jumpToYear(event: Event) {
  const picker = event.target as HTMLSelectElement
  const year = picker.value
  picker.value = ''
  sections.value.find(section => section.dataset.year === year)?.scrollIntoView({block:'start'})
}
const groups = computed(() => {
  const years = new Map<string, Bookmark[]>()
  for (const row of data.value ?? []) {
    const year = row.date.slice(0, 4)
    if (!years.has(year)) years.set(year, [])
    years.get(year)!.push(row)
  }
  return [...years].sort(([a], [b]) => b.localeCompare(a))
})
async function read(row: Bookmark) {
  if (props.catalog) {
    const target = bookPage(row, row.date, router.currentRoute.value.fullPath, true)
    if (!await router.push(target)) emit('close')
    return
  }
  const query = { view: 'split', item: row.type + '-' + row.id, focusDate: row.date }
  if (router.currentRoute.value.query.item === query.item && router.currentRoute.value.name === 'library') {
    emit('close')
    return
  }
  if (!await router.push({ name: 'library', query })) emit('close')
}
</script>

<template>
  <AppDialog visible title="我的折页" :icon="BookmarkIcon" width="490px" @close="emit('close')">
    <template #header-actions>
      <select v-if="groups.length > 2" aria-label="跳至折页年份" @change="jumpToYear">
        <option value="">跳至年份</option>
        <option v-for="[year] in groups" :key="year" :value="year">{{ year }} 年</option>
      </select>
    </template>
    <ResourceState :loading="loading" :error="error" @retry="retry">
      <p v-if="!data?.length">读到想再看一遍的记录，点一下右上角的折角，就能在这里找到它。</p>
      <section v-for="[year, entries] in groups" ref="sections" :key="year" :data-year="year">
        <h3>{{ year }} 年 <small>{{ entries.length }} 篇</small></h3>
        <button v-for="row in entries" :key="row.type + row.id" class="fold reading-row" @click="read(row)">
          <RecordKind :type="row.type" /><time :datetime="row.date">{{ row.date }}</time>
          <strong>{{ row.title || '未命名记录' }}</strong>
          <ChevronRight :size="16" aria-hidden="true" />
        </button>
      </section>
    </ResourceState>
  </AppDialog>
</template>

<style scoped>
select {
  position:absolute; top:4px; right:58px; min-height:36px; padding:4px 10px;
  border:1px solid var(--line); border-radius:9px; color:var(--ink); background:var(--surface);
  font:var(--type-meta);
}
section { padding: 0 6px 14px 0; }
h3 {
  position:sticky; top:0; z-index:1; display:flex; gap:10px; align-items:baseline;
  border-bottom:1px solid var(--line); background:var(--paper-stock); padding:7px 10px;
  font:600 18px/1.4 var(--font-serif); color:var(--warm);
}
small { color:var(--muted); font:var(--type-meta); }
.fold {
  display:grid; grid-template-columns:auto 1fr auto; gap:5px 12px; align-items:center;
  width:100%; padding:11px 10px; text-align:left; border:0;
  color:var(--ink); font:var(--type-meta); scroll-margin-top:44px;
}
.fold svg { grid-column:3; grid-row:1 / 3; color:var(--muted); }
time { color:var(--muted); font-variant-numeric:tabular-nums; }
strong { grid-column:1 / 3; font:600 17px/1.5 var(--font-serif); overflow-wrap:anywhere; }
p { line-height:1.9; color:var(--ink-2); }
</style>
