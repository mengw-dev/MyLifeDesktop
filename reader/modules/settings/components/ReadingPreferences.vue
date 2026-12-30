<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { todayKey } from '@/shared/utils/date'
import { useReadingSize, type ReadingSize } from '@/shared/composables/useReadingSize'
import {
  isValidJourneyStartYear,
  readJourneyStartPreference,
  saveJourneyStartPreference,
  type JourneyStartPreference,
} from '@/modules/timeline/composables/journeyStartPreference'

defineProps<{ opening: boolean }>()
const auth = useAuthStore()
const { readingSize, setReadingSize } = useReadingSize()
const sizes: { value: ReadingSize; label: string }[] = [
  { value: 'standard', label: '标准' },
  { value: 'large', label: '大号' },
  { value: 'extra-large', label: '特大' },
]
const mode = ref<JourneyStartPreference['mode']>('continue')
const year = ref(Number(todayKey().slice(0, 4)))
const notice = ref('')
const saveFailed = ref(false)
const validYear = computed(() => isValidJourneyStartYear(year.value))

watch(() => auth.user?.id, () => {
  if (!auth.user) return
  const saved = readJourneyStartPreference(auth.user.id, auth.user.trial)
  mode.value = saved.mode
  year.value = saved.mode === 'year' ? saved.year : Number(todayKey().slice(0, 4))
  notice.value = ''
  saveFailed.value = false
}, { immediate: true })

function saveOpeningPosition() {
  if (!auth.user || (mode.value === 'year' && !validYear.value)) return
  const preference: JourneyStartPreference = mode.value === 'year'
    ? { mode: 'year', year: year.value }
    : { mode: mode.value }
  const saved = saveJourneyStartPreference(auth.user.id, auth.user.trial, preference)
  saveFailed.value = !saved
  notice.value = saved ? '已保存，下次打开年鉴时生效。' : '未能保存，请检查年鉴目录是否可写。'
}
</script>

<template>
  <div class="reading-preferences">
    <fieldset v-show="!opening">
      <legend>正文字号</legend>
      <div class="size-options">
        <button v-for="size in sizes" :key="size.value" type="button" class="quiet-button"
          :aria-pressed="readingSize === size.value" @click="setReadingSize(size.value)">{{ size.label }}</button>
      </div>
    </fieldset>
    <form v-show="opening" class="opening-preference" @submit.prevent="saveOpeningPosition">
      <label>开卷位置
        <ElSelect v-model="mode" aria-label="开卷位置" @change="notice = ''">
          <ElOption value="continue" label="继续上次浏览" />
          <ElOption value="recent" label="最近有记录的日期" />
          <ElOption value="year" label="固定到某个年份" />
        </ElSelect>
      </label>
      <label v-if="mode === 'year'">固定年份
        <input v-model.number="year" type="number" min="1000" max="9999" required @input="notice = ''">
        <span v-if="!validYear">请选择 1000 至 9999 年</span>
      </label>
      <button type="submit" class="quiet-button" :disabled="mode === 'year' && !validYear">保存开卷位置</button>
      <p v-if="notice" class="save-status" role="status" :class="{ failed: saveFailed }">{{ notice }}</p>
    </form>
  </div>
</template>

<style scoped>
.reading-preferences { display: grid; gap: 16px; }
fieldset { border: 0; padding: 0; margin: 0; min-width:0; }
legend, label { font-size: 14px; font-weight: 600; color: var(--ink); }
.size-options { display: flex; flex-wrap:wrap; gap: 6px; margin-top: 8px; }
.size-options button { flex:1; border-radius:10px; }
.size-options button[aria-pressed=true] { background: var(--accent); color: var(--on-accent); border-color:transparent; }
.opening-preference { display:grid; grid-template-columns:1fr auto; gap:10px 14px; align-items:end; padding-bottom:4px; }
.opening-preference label { display:grid; gap:6px; min-width:0; }
.opening-preference label:nth-child(2) { grid-column:1; }
.opening-preference label span { font:var(--type-meta); color:var(--danger); }
.opening-preference :deep(.el-select__wrapper) { border-radius:10px; min-height:40px; }
.opening-preference button { border-radius:10px; }
.opening-preference .save-status { grid-column:1/-1; }
input { width:100%; min-height: 38px; padding: 6px 9px; border: 1px solid var(--line-strong); border-radius: 8px; color: var(--ink); background: var(--surface); font: inherit; }
@media(max-width:430px) { .opening-preference { grid-template-columns:minmax(0,1fr); } }
.save-status { width: 100%; margin: 0; color: var(--muted); font: var(--type-meta); }
.save-status.failed { color: var(--danger); }
</style>
