<script setup lang="ts">
import { ref } from 'vue'
import { Ellipsis, History, Eye } from 'lucide-vue-next'
import AppDialog from '@/shared/components/AppDialog.vue'
import { Picture } from '@element-plus/icons-vue'
import AppPopover from '@/shared/components/AppPopover.vue'
import TimelinePreview from './TimelinePreview.vue'
import type { TimelineEdit } from '../utils/preview'

defineProps<{ edit: TimelineEdit; history?: boolean }>()
defineEmits<{ history: [] }>()
const previewing = ref(false)
</script>

<template>
  <AppPopover v-if="history" compact class="preview-link" title="更多书写选项" :width="184">
    <template #trigger><Ellipsis :size="19" aria-hidden="true" />更多</template>
    <template #default="{close}">
      <button class="tool-choice open-proof" type="button" @click="close(); previewing=true">
        <Eye :size="16" aria-hidden="true" />长卷预览
      </button>
      <button class="tool-choice history-link" type="button" @click="close(); $emit('history')">
        <History :size="16" aria-hidden="true" />历史文字
      </button>
    </template>
  </AppPopover>
  <AppPopover v-else class="preview-link" title="长卷预览" :width="424">
    <template #trigger><Picture width="16" height="16" aria-hidden="true" />长卷预览</template>
    <template #heading><h2><Picture width="18" height="18" aria-hidden="true" />长卷预览</h2></template>
    <TimelinePreview :edit="edit" floating />
  </AppPopover>
  <AppDialog v-if="previewing" visible title="长卷预览" :icon="Eye" width="540px" @close="previewing=false">
    <TimelinePreview :edit="edit" floating />
  </AppDialog>
</template>

<style scoped>
.preview-link { margin-left:auto; }
.tool-choice { display:flex; gap:10px; align-items:center; width:100%; min-height:42px; padding:6px 12px; border:none; border-radius:9px; background:none; color:var(--ink); font:500 14px/1.4 var(--font-sans) }
.tool-choice svg { color:var(--accent-deep) }
.tool-choice:hover { background:var(--accent-soft) }
.preview-link :deep(.popover-trigger) { display:flex; gap:7px; align-items:center; color:var(--accent-deep); border:0; background:none; font:var(--type-meta); padding-inline:8px; }
.preview-link :deep(.popover-trigger:is(:hover,[aria-expanded=true])) { background:var(--accent-soft); }
h2 { display:flex; gap:8px; align-items:center; margin:0; font:600 16px/1.5 var(--font-sans); }
h2 svg { color:var(--accent-deep); }
.preview-link :deep(.popover-panel) { background:var(--sheet); }
.preview-link :deep(.popover-panel > header) { margin-bottom:6px; }
@media(max-height:620px) {
  .preview-link :deep(.popover-panel) { padding:9px 14px 12px; }
  .preview-link :deep(.popover-panel > header) { margin:0; }
}
</style>
