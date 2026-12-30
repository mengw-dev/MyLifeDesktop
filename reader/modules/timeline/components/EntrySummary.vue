<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { ENTRY_LABELS, type TimelineEntrySummary } from '../types/timeline'
import { useTimeline } from '../composables/useTimeline'
import { mediaThumbnailUrl, trialIllustrationUrl } from '@/shared/utils/media'
import { onScopeDispose, ref, watch } from 'vue'

const props = defineProps<{ entry: TimelineEntrySummary; showDate?: boolean; origin?: string }>()
const excerpt = ref<HTMLElement>()
const shortened = ref(false)
const observer = new ResizeObserver(() => {
  const node = excerpt.value
  shortened.value = !!node && node.scrollHeight > node.clientHeight + 1
})
watch(excerpt, node => {
  observer.disconnect()
  if (node && props.origin) observer.observe(node)
  else shortened.value = false
})
onScopeDispose(() => observer.disconnect())
const timeline = useTimeline()
</script>

<template>
  <RouterLink class="summary-row" :to="origin ? timeline.href('/day/' + entry.date + '/' + entry.type + '/' + entry.id, { ...timeline.entryLink(entry).query, fromDay: origin }) : timeline.entryLink(entry)">
    <time v-if="showDate" :datetime="entry.date">
      <span>{{ Number(entry.date.slice(5, 7)) }} 月</span>
      <strong>{{ entry.date.slice(8) }}</strong>
    </time>
    <div class="summary-copy">
      <h3>{{ entry.title || ENTRY_LABELS[entry.type] }}</h3>
      <p v-if="entry.snippet && entry.snippet.trim() !== entry.title" ref="excerpt" class="summary-snippet">{{ entry.snippet }}</p>
      <span v-if="shortened" class="full-text">阅读全文 ›</span>
    </div>
    <img v-if="entry.coverMediaId || entry.illustrationId" class="summary-cover" loading="lazy" alt=""
      :src="entry.coverMediaId ? mediaThumbnailUrl(entry.coverMediaId) : trialIllustrationUrl(entry.illustrationId, 'small') || undefined">
    <ChevronRight v-if="!origin" :size="17" aria-hidden="true" class="summary-arrow" />
  </RouterLink>
</template>

<style scoped>
.summary-row { display:flex; gap:16px; padding:14px 10px; align-items:center; color:var(--ink); border-radius:12px; overflow-wrap:anywhere; }
.summary-row:hover { color:var(--accent-deep); background:var(--accent-soft); }
.summary-row:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
time { display:grid; justify-items:center; gap:3px; min-width:52px; flex:none; border-right:1px solid var(--line-strong); padding-right:14px; color:var(--warm); }
time span { font:500 13px/1.5 var(--font-sans); }
time strong { font:600 23px/1.2 var(--font-numeral); }
.summary-copy { min-width:0; flex:1; }
.summary-copy h3 { margin:0; font:600 17px/1.5 var(--font-serif); }
.summary-snippet { margin:4px 0 0; color:var(--ink-2); font:400 14px/1.7 var(--font-sans); }
.full-text { font:var(--type-meta); color:var(--accent-deep); }
.summary-arrow { color:var(--muted); flex:none; }
.summary-cover { width:86px; aspect-ratio:1.5; object-fit:cover; border-radius:9px; }
.summary-snippet, .summary-copy h3 { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
@media(max-height:620px) {
  .summary-row { padding-block:10px; gap:12px; }
  .summary-snippet { -webkit-line-clamp:1; }
}
</style>
