<script setup lang="ts">
import { Picture, Check, Search, ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { computed, ref } from 'vue'
import AppDialog from '@/shared/components/AppDialog.vue'
import AttachmentPicker from '@/shared/components/AttachmentPicker.vue'
import AppImage from '@/shared/components/AppImage.vue'
import ResourceState from '@/shared/components/ResourceState.vue'
import { useResource } from '@/shared/composables/useResource'
import { mediaThumbnailUrl } from '@/shared/utils/media'
import { mediaApi } from '@/modules/media/api/media.api'

withDefaults(defineProps<{ label: string; disabled?: boolean; ratio?: string }>(), {ratio:'3 / 2'})
const emit = defineEmits<{ uploading: [active: boolean] }>()
const cover = defineModel<string[]>({ required: true })
const open = ref(false)
const page = ref(1)
const keyword = ref('')
function search(value: string) {
  keyword.value = value
  page.value = 1
}
const { data, error, loading, retry } = useResource(async () =>
  open.value ? mediaApi.list(page.value, 8, keyword.value.trim(), true) : undefined)
const photos = computed(() => data.value?.records.filter(photo => !photo.templatePhoto) ?? [])

const candidate = ref('')
function browseAlbum() {
  search('')
  candidate.value = cover.value[0] ?? ''
  open.value = true
}

function confirmCover() {
  if (!candidate.value || !photos.value.some(photo => photo.id === candidate.value)) return
  cover.value = [candidate.value]
  open.value = false
}
</script>

<template>
  <section class="review-cover-field">
    <div class="cover-heading">{{ label }}<small>可选</small></div>
    <div class="cover-picker">
      <div v-if="!cover.length" class="empty-print" :style="{aspectRatio:ratio}" aria-hidden="true"><Picture />封面预览</div>
      <AttachmentPicker v-model="cover" :limit="1" :ratio="ratio" upload-label="从电脑选" :disabled="disabled" @uploading="emit('uploading', $event)" />
      <button type="button" class="quiet-button" :disabled="disabled" aria-haspopup="dialog" @click="browseAlbum">从相册选</button>
    <AppDialog :icon="Picture" :visible="open" title="选择封面" width="830px" @close="open = false">
      <template #header-actions>
        <label class="cover-search">
          <Search aria-hidden="true" />
          <input type="search" aria-label="搜索封面照片" placeholder="日期、描述或文件名" :value="keyword"
            @input="search(($event.target as HTMLInputElement).value)" @keydown.enter.stop.prevent
            @keydown.esc.stop.prevent="keyword ? search('') : open = false">
        </label>
      </template>
      <ResourceState :loading="loading" :error="error" label="正在读取相册…" @retry="retry">
        <div v-if="!photos.length" class="no-cover" role="status">
          <Picture aria-hidden="true" />
          <template v-if="keyword.trim()">
            没有找到匹配的照片
            <button type="button" class="quiet-button" @click="search('')">查看全部照片</button>
          </template>
          <template v-else>相册里还没有照片，可以返回后点「从电脑选」。</template>
        </div>
        <ul v-else class="photo-grid">
          <li v-for="photo in photos" :key="photo.id">
            <button type="button" class="photo-option" :disabled="disabled" :title="photo.description || photo.originalName"
              :aria-pressed="candidate === photo.id" @click="candidate = photo.id">
              <AppImage :src="mediaThumbnailUrl(photo.id)" alt="" ratio="3 / 2" />
              <span v-if="candidate === photo.id" class="chosen" aria-hidden="true"><Check /></span>
              <span class="photo-label">{{ photo.description || photo.originalName }}</span>
            </button>
          </li>
        </ul>
      </ResourceState>
      <template #footer>
        <nav v-if="data && data.pages > 1" class="photo-pagination" aria-label="封面照片翻页">
          <button type="button" class="quiet-button" :disabled="disabled || page <= 1" aria-label="上一页" @click="page--"><ArrowLeft /></button>
          <span aria-live="polite">第 {{ page }} / {{ data.pages }} 页</span>
          <button type="button" class="quiet-button" :disabled="disabled || page >= data.pages" aria-label="下一页" @click="page++"><ArrowRight /></button>
        </nav>
        <button type="button" class="quiet-button" @click="open = false">取消</button>
        <button type="button" class="primary-link"
          :disabled="disabled || loading || !!error || !photos.some(photo => photo.id === candidate)"
          @click="confirmCover">设为封面</button>
      </template>
    </AppDialog>
    </div>
  </section>
</template>

<style scoped>
.cover-heading { display:flex; gap:8px; align-items:baseline; font:var(--type-meta); letter-spacing:.09em; color:var(--warm); }
.cover-heading small { font-size:12px; letter-spacing:0; color:var(--muted); }
:global(.app-scroll-dialog .el-dialog__header:has(.cover-search)) { display:flex; align-items:center; gap:16px; }
.cover-search {
  display:flex; align-items:center; gap:8px; margin-left:auto; margin-right:8px; padding:0 12px;
  width:min(300px,44%); min-width:190px; height:40px; background:var(--bg-soft);
  border:1px solid var(--line-strong); border-radius:12px; color:var(--muted);
}
.cover-search:focus-within { border-color:var(--accent); }
.cover-search svg, .photo-pagination svg, .chosen svg { width:17px; flex:none; }
.cover-search input { flex:1; min-width:0; background:transparent; border:0; outline:none; font:400 14px/1.6 var(--font-sans); color:var(--ink); }
.cover-search input::placeholder { color:var(--muted); }
.photo-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px 10px; list-style:none; padding:0; margin:0; }
.photo-option {
  position:relative; width:100%; display:grid; grid-template-columns:minmax(0,1fr); gap:6px;
  padding:4px; border:2px solid transparent; background:none; color:var(--ink-2); border-radius:14px;
}
.photo-option :deep(.app-image) { border-radius:9px; }
.photo-option:hover { background:var(--accent-soft); }
.photo-option[aria-pressed=true] { color:var(--accent-deep); background:var(--accent-soft); border-color:var(--accent); }
.photo-option:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.chosen { position:absolute; top:10px; right:10px; display:grid; place-items:center; width:26px; height:26px; border-radius:50%; background:var(--accent); color:var(--on-accent); box-shadow:0 1px 6px #0004; }
.chosen svg { stroke:currentColor; stroke-width:1.5; }
.photo-label { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font:500 13px/1.6 var(--font-sans); }
.photo-pagination { display:flex; align-items:center; gap:12px; font:var(--type-meta); font-variant-numeric:tabular-nums; margin-right:auto; color:var(--ink-2); }
.photo-pagination button { width:38px; min-height:38px; padding:0; }
.no-cover { min-height:210px; display:grid; justify-items:center; align-content:center; gap:14px; color:var(--muted); }
.no-cover svg { width:34px; }
@media(max-height:600px) {
  .photo-grid { gap:6px; }
  .photo-option { gap:4px; padding:3px; }
  .photo-option :deep(.app-image) { max-height:calc((var(--page-height) - 264px) / 2); width:100%; }
  :global(.app-scroll-dialog .el-dialog__header:has(.cover-search)) { margin-bottom:8px; }
}
.cover-picker {
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:center; gap:10px 6px; margin-top:10px;
}
.cover-picker :deep(.attachments), .cover-picker :deep(.add-photo) { display:contents; }
.cover-picker :deep(.attached-grid), .empty-print {
  grid-column:1/-1; grid-template-columns:minmax(0,1fr); margin:0;
  border:1px solid var(--line); border-radius:8px;
  box-shadow:0 4px 12px rgb(30 18 20 / .12); padding:4px; background:var(--surface);
}
.empty-print { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; font:var(--type-meta); color:var(--muted); }
.empty-print svg { width:26px; }

.cover-picker :deep(.remove-photo) { top:5px; right:5px; width:27px; height:27px; }
.cover-picker :deep(.quiet-button) { font-size:13px; padding:6px 2px; min-height:34px; }
.cover-picker :deep(.attachment-hint) { display:none; }
.cover-picker :deep(.attachment-error) { order:1; margin:0; font:var(--type-meta); grid-column:1/-1; color:var(--danger); }
</style>
