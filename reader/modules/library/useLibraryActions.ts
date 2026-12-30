import { onScopeDispose, ref, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useTimelineStore } from '@/modules/timeline/stores/timeline'
import type { ReadingEntry } from '@/modules/timeline/types/timeline'
import { fetchEntry } from '@/modules/timeline/api/timeline.api'
import { diaryApi } from '@/modules/diary/api/diary.api'
import { eventApi } from '@/modules/event/api/event.api'
import { confirmRecordDeletion } from '@/shared/composables/confirmRecordDeletion'
import { itemKey, type LibraryItem, type LibraryTarget } from './library'

export function useLibraryActions(remember: (id?: string) => void, catalog: Ref<boolean>) {
  const route = useRoute(), router = useRouter()
  const auth = useAuthStore(), timeline = useTimelineStore()
  const removing = ref(false)
  let active = true
  onScopeDispose(() => { active = false })

  function edit(row: LibraryItem) {
    if (removing.value) return
    void router.push({
      name: row.type === 'event' ? 'library-event-edit' : 'library-edit',
      params: { id: row.id },
      query: { ...route.query, item: itemKey(row), view: catalog.value ? 'catalog' : 'split' },
    })
  }

  async function remove(row: LibraryTarget, reading?: ReadingEntry) {
    if (removing.value) return
    const generation = auth.generation
    const path = route.fullPath
    const current = () => active && auth.generation === generation && route.fullPath === path
    removing.value = true
    try {
      // 在确认前读取最新标题及版本，避免静默删除另一窗口更新的记录。
      const entry = reading ?? await fetchEntry(row.type, row.id)
      if (!current()) return
      try { await confirmRecordDeletion(entry.title || '记录', '删除记录') } catch { return }
      if (!current()) return
      const api = row.type==='event'?eventApi:diaryApi
      await api.remove(row.id, entry.version)
      if (auth.generation !== generation) return
      if (current()) {
        if ([route.query.item, route.query.cursor].includes(itemKey(row))) {
          await router.replace({ name: 'library', query: { ...route.query, cursor: undefined, item: undefined, focusDate: undefined } })
        }
        remember('')
      }
      timeline.invalidateTimelineData()
    } catch (cause) {
      if (current()) ElMessage.error(cause instanceof Error ? cause.message : '删除失败，请重试')
    } finally { removing.value = false }
  }
  return { edit, removing, remove }
}
