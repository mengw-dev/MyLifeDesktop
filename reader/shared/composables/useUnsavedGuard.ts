import { onBeforeRouteLeave, onBeforeRouteUpdate, type RouteLocationNormalized } from 'vue-router'
import { confirmChange } from '@/shared/composables/confirmChange'
import { onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '@/stores/auth'

const editors = new Set<() => boolean>()
export function hasUnsavedChanges() {
  return [...editors].some(check => check())
}

type EditorRoute = Pick<RouteLocationNormalized, 'name' | 'params' | 'query' | 'fullPath'>

export function changesEditor(to: EditorRoute, from: EditorRoute) {
  const name = String(from.name)
  if (['id', 'date', 'type'].some(key => to.params[key] !== from.params[key])) return true
  if (name === 'timeline-day') {
    return ['stageId', 'types', 'temporary', 'focusType', 'focusId'].some(key => to.query[key] !== from.query[key])
  }
  if (name === 'library') return to.fullPath !== from.fullPath
  if (name === 'manage-albums') return to.query.photo !== from.query.photo
  if (['timeline', 'timeline-year', 'timeline-month'].includes(name)) {
    return to.query.stageId !== from.query.stageId || to.query.types !== from.query.types
  }
  return ['library-new', 'manage-note-new'].includes(name)
    && to.query.draft !== from.query.draft
}

export function useUnsavedGuard(
  isDirty: () => boolean,
  message = '当前有未保存的修改，确定离开吗？',
  settle?: () => Promise<void>,
) {
  const auth = useAuthStore()
  const generation = auth.generation
  const pending = () => auth.generation === generation && isDirty()

  // Electron flushes pending vault writes before closing or locking the window.
  onMounted(() => editors.add(pending))
  onUnmounted(() => editors.delete(pending))
  async function confirmLeave() {
    if (!pending()) return true
    if (settle) {
      await settle()
      if (!pending()) return true
    }
    try {
      await confirmChange(message, '未保存的修改', {
        type: 'warning',
        confirmButtonText: '离开',
        cancelButtonText: '留下',
      })
      return true
    } catch {
      return !pending()
    }
  }
  onBeforeRouteLeave(confirmLeave)
  onBeforeRouteUpdate((to, from) => changesEditor(to, from) ? confirmLeave() : true)
  return confirmLeave
}
