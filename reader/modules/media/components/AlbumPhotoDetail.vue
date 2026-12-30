<script setup lang="ts">
import { vaultStatus } from '@/local/session'
import PhotoMetadataFields from './PhotoMetadataFields.vue'
import PhotoViewer from '@/modules/yearbook/components/PhotoViewer.vue'
import { EyeOff, Trash2, ZoomIn } from 'lucide-vue-next'
import PhotoFlip from '@/modules/yearbook/components/PhotoFlip.vue'
import { useRoute } from 'vue-router'
import { Picture } from '@element-plus/icons-vue'
import { computed, ref, watch } from 'vue'
import { confirmChange } from '@/shared/composables/confirmChange'
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElButton, ElMessage } from 'element-plus'
import AppDialog from '@/shared/components/AppDialog.vue'
import type { MediaFile } from '@/shared/types/entities'
import { displayTimestamp, validDateKey } from '@/shared/utils/date'
import { formatFileSize } from '@/shared/utils/media'
import { useAuthStore } from '@/stores/auth'
import { mediaApi } from '../api/media.api'
import { ApiError } from '@/shared/api/http'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'

const props = defineProps<{ media: MediaFile | null }>()
const emit = defineEmits<{
  close: []
  updated: [media: MediaFile]
  removed: []
}>()

const route = useRoute()
const auth = useAuthStore()
function ownerPage(owner: NonNullable<MediaFile['owners']>[number]) {
  return { name: 'timeline-day', params: { date: owner.date },
    query: { source: 'album', back: route.fullPath, focusType: owner.type, focusId: owner.id } }
}
const editing = ref(false)
type PhotoFields = Pick<MediaFile, 'description' | 'takenDate'>
const original = ref<PhotoFields>()
const conflict = ref(false)
const latest = ref<PhotoFields>()
const description = ref('')
const takenDate = ref('')
const error = ref('')
const busy = ref(false)
const imageFailed = ref(false)
const viewing = ref(false)
const borrowed = computed(() => Boolean(props.media?.templatePhoto && auth.user?.trial))
const changed = computed(() => !!original.value &&
  (description.value !== (original.value.description ?? '') || takenDate.value !== (original.value.takenDate ?? '')))
const confirmDiscard = useUnsavedGuard(() => busy.value || (editing.value && changed.value))

async function stopEditing(done?: () => void) {
  const id = props.media?.id
  if (busy.value || !await confirmDiscard() || props.media?.id !== id) return
  editing.value = false
  done?.()
}

watch(() => props.media?.id, () => {
  editing.value = false
  original.value = undefined
  conflict.value = false
  latest.value = undefined
  error.value = ''
  viewing.value = false
  imageFailed.value = false
})

function photoFields(media: MediaFile): PhotoFields {
  return { description: media.description ?? null, takenDate: media.takenDate ?? null }
}

function beginEdit() {
  if (!props.media) return
  original.value = photoFields(props.media)
  conflict.value = false
  latest.value = undefined
  description.value = original.value.description ?? ''
  takenDate.value = original.value.takenDate ?? ''
  error.value = ''
  editing.value = true
}

async function reviewLatest() {
  const id = props.media?.id
  if (!id || busy.value) return
  busy.value = true
  try {
    const media = await mediaApi.detail(id)
    if (id !== props.media?.id) return
    latest.value = photoFields(media)
    error.value = ''
    emit('updated', media)
  } catch {
    if (id === props.media?.id) error.value = '无法读取最新资料，你的输入仍在。请重试。'
  } finally {
    busy.value = false
  }
}

function acceptLatest() {
  if (!latest.value || !original.value) return
  // 没有编辑过的字段沿用其他设备保存的内容。
  if (description.value === (original.value.description ?? '')) description.value = latest.value.description ?? ''
  if (takenDate.value === (original.value.takenDate ?? '')) takenDate.value = latest.value.takenDate ?? ''
  original.value = latest.value
  latest.value = undefined
  conflict.value = false
}

async function saveMetadata() {
  const id = props.media?.id
  if (!id || busy.value || conflict.value || !original.value || !changed.value) return
  if (takenDate.value && !validDateKey(takenDate.value)) {
    error.value = '请填写有效的拍摄日期。'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const media = await mediaApi.updateMetadata(id, {
      description: description.value.trim() || null,
      takenDate: takenDate.value || null,
      expected: original.value,
    })
    if (id !== props.media?.id) return
    emit('updated', media)
    editing.value = false
    ElMessage.success('照片资料已保存')
  } catch (cause) {
    if (id !== props.media?.id) return
    conflict.value = cause instanceof ApiError && (cause.status === 409 || cause.code === 40901)
    error.value = conflict.value ? '照片资料有更新，你的输入已保留。请先核对最新资料。'
      : cause instanceof Error ? cause.message : '保存照片资料失败，请重试。'
  } finally {
    busy.value = false
  }
}

async function confirmRemoval() {
  const media = props.media
  if (!media || busy.value) return
  const hide = borrowed.value
  const title = hide ? '隐藏模板配图' : '删除照片'
  const message = hide
    ? `从本次相册隐藏「${media.originalName}」吗？重新进入体验后会恢复显示。`
    : `确定删除「${media.originalName}」吗？删除后不可恢复。`
  busy.value = true
  try {
    await confirmChange(message, title, {
      type: 'warning',
      confirmButtonText: hide ? '隐藏' : '删除照片',
      confirmButtonClass: hide ? '' : 'danger-confirm',
      cancelButtonText: '取消',
    })
    await mediaApi.remove(media.id)
    if (props.media?.id !== media.id) return
    ElMessage.success(hide ? '已从本次相册隐藏' : '已删除')
    emit('removed')
  } catch {
    // 取消无需处理。请求错误由 API 拦截器提示。
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppDialog :icon="Picture" :visible="!!media" :busy="busy" :before-close="stopEditing"
    :title="editing ? '编辑照片资料' : '照片详情'" width="1000px" @close="emit('close')">
    <template #header-actions>
      <ElDropdown popper-class="action-menu" :show-arrow="false" v-if="!vaultStatus().guest && media && !editing && !media.owners?.length && (borrowed || !media.templatePhoto)" trigger="click" placement="bottom-end" @command="confirmRemoval">
        <button type="button" class="photo-more" aria-label="更多照片操作" :disabled="busy">⋯</button>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem command="remove" class="remove-action delete-option" :disabled="busy"><component :is="borrowed ? EyeOff : Trash2" :size="16" aria-hidden="true" />{{ borrowed ? '在本次相册隐藏' : '删除照片' }}</ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </template>
    <div v-if="media" class="detail-body">
      <PhotoFlip v-if="!imageFailed" :key="media.id" class="album-print" :media="media">
        <template #tools>
          <button type="button" class="quiet-button view-original" aria-haspopup="dialog" @click="viewing = true"><ZoomIn :size="16" />查看原图</button>
        </template>
        <img
          class="detail-img"
          :src="mediaApi.url(media.id)"
          :alt="media.description || media.originalName"
          @error="imageFailed = true"
        />
      </PhotoFlip>
      <div v-else class="detail-error">
        <p role="status">未能加载这张照片</p>
        <ElButton @click="imageFailed = false">重新加载</ElButton>
      </div>
      <div v-if="!editing" class="detail-info">
        <div class="caption-date" v-if="media.takenDate || media.owners?.length">
          {{ media.takenDate ? '拍摄于 ' + media.takenDate : media.owners?.[0]?.date }}
        </div>
        <h3>{{ media.description || media.owners?.[0]?.title || media.originalName }}</h3>
        <RouterLink v-for="owner in media.owners" :key="owner.id" class="photo-day" :to="ownerPage(owner)">
          {{ (media.owners?.length || 0) > 1 ? owner.date + ' · ' + owner.title :
            media.takenDate && media.takenDate !== owner.date ? '翻到 ' + owner.date + ' 的记录' : '翻到当日记录' }}　→
        </RouterLink>
        <button v-if="!vaultStatus().guest" type="button" class="quiet-button edit-photo" :disabled="busy" @click="beginEdit">编辑照片资料</button>
        <details>
          <summary>文件信息</summary>
          <dl class="detail-meta">
            <div class="detail-row"><dt>文件名</dt><dd>{{ media.originalName }}</dd></div>
            <div class="detail-row"><dt>类型</dt><dd>{{ media.mimeType?.replace(/^image\//, '').toUpperCase() }}</dd></div>
            <div v-if="media.sizeBytes" class="detail-row"><dt>大小</dt><dd>{{ formatFileSize(media.sizeBytes, 2) }}</dd></div>
            <div class="detail-row">
              <dt>收录时间</dt>
              <dd>{{ displayTimestamp(media.createdAt, true) }}</dd>
            </div>
          </dl>
        </details>
      </div>
      <div v-if="editing" class="description-editor">
        <PhotoMetadataFields editing v-model:description="description" v-model:taken-date="takenDate" :disabled="busy" />
        <p v-if="borrowed" class="field-hint">照片资料的修改只在本次体验的相册里生效。</p>
        <p v-if="error" class="description-error" role="alert">{{ error }}</p>
        <ElButton v-if="conflict && !latest" :loading="busy" @click="reviewLatest">查看最新资料</ElButton>
        <div v-if="latest" class="photo-review" role="status">
          <p>最新描述：{{ latest.description || '无' }}</p>
          <p>最新拍摄日期：{{ latest.takenDate || '未填写' }}</p>
          <p>继续编辑会保留你的改动，其他字段采用最新内容。</p>
          <ElButton @click="acceptLatest">已核对，继续编辑</ElButton>
        </div>
      </div>
    </div>
    <template v-if="media && editing" #footer>
        <ElButton :disabled="busy" @click="stopEditing()">取消修改</ElButton>
        <ElButton type="primary" :disabled="conflict || !changed" :loading="busy && !conflict" @click="saveMetadata">保存照片资料</ElButton>
    </template>
  </AppDialog>
  <PhotoViewer v-if="viewing && media" :photos="[{id:media.id,src:mediaApi.url(media.id)}]" :start="mediaApi.url(media.id)"
    :caption="media.description || media.originalName" :date="media.takenDate ?? undefined" @close="viewing = false" />
</template>

<style scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.detail-img {
  width: 100%;
  max-height: min(52dvh, 560px);
  object-fit: contain;
  border-radius: var(--radius);
  border: 1px solid var(--line);
  background: var(--bg-soft);
}
.detail-meta {
  margin: 0;
}
.detail-error {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  min-height: 160px;
  border-radius: var(--radius);
  background: var(--bg-soft);
  color: var(--muted);
}
.detail-row {
  display: flex;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--line);
  font-size: 13px;
}
.detail-row:last-child {
  border-bottom: none;
}
.detail-row dt {
  flex: none;
  width: 72px;
  color: var(--muted);
}
.detail-row dd {
  margin: 0;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.description-editor {
  display: grid;
  gap: 6px;
}
.photo-review { display: grid; gap: 8px; overflow-wrap: anywhere; color: var(--ink-2); }
.description-error {
  color: var(--danger);
  overflow-wrap: anywhere;
}
@media (min-width: 651px) {
  .detail-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(244px, 33%);
    gap: 16px clamp(16px, 2.4vw, 26px);
    align-content: center;
  }
  .detail-body { --detail-height:min(66dvh,calc(var(--page-height) - 177px)) }
  .detail-body:has(.description-editor) { --detail-height:min(64dvh,calc(var(--page-height) - 245px)) }
  .detail-img { max-height:calc(var(--detail-height) - 56px) }
  .detail-info,.description-editor { max-height:var(--detail-height);overflow:auto;scrollbar-width:thin;padding:4px 8px 4px 4px;overscroll-behavior:contain }
  .detail-info h3 { margin:0 }
  .edit-photo { width:100%;justify-content:center }
  .description-editor :deep(.metadata-fields) { align-content:start }
  .detail-info summary { padding-inline:2px }
  .album-print :deep(.print) { min-height:min(190px,calc(var(--detail-height) - 56px)) }
  .album-print, .detail-error { grid-row: 1 / span 2; align-self: center; max-height: 66dvh; }
  .detail-info, .description-editor { grid-row: 1 / span 2; align-self:center; }
  .description-editor { min-width: 0; }
}
.photo-day{display:block;color:var(--accent-deep);font:var(--type-meta);padding-block:10px}
.photo-day:hover{text-decoration:underline}
.detail-info { min-width:0; overflow-wrap:anywhere; }
.caption-date { color:var(--warm); font:var(--type-meta); letter-spacing:.06em; margin-bottom:10px; }
.detail-info h3 { font:600 clamp(19px,1.7vw,24px)/1.58 var(--font-serif); text-wrap:balance; white-space:pre-wrap; }
.edit-photo { margin:15px 0 20px; }
.detail-info details { color:var(--muted); font:var(--type-meta); }
.view-original { display:flex; align-items:center; gap:7px; min-height:38px; border:1px solid var(--line); border-radius:11px; padding:5px 13px; color:var(--accent-deep); font:500 14px var(--font-sans); }
.view-original:hover { background:var(--accent-soft); }
@media(max-width:650px) {
  .detail-info { display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; }
  .detail-info :is(h3,details,.caption-date) { width:100%; margin:0; }
  .edit-photo { margin:0 0 0 auto; }
}
@media(min-width:651px) and (max-height:670px) {
  .detail-info .edit-photo { margin:6px 0 12px }
  .description-editor :deep(.el-textarea__inner) { height:88px }
  .description-editor :deep(.metadata-fields) { gap:6px }
  .description-editor .field-hint { margin:2px 0; font-size:13px }
}
.detail-info p { color:var(--muted); font:var(--type-meta); margin:6px 0 16px; }
.detail-info summary { display:flex; align-items:center; justify-content:space-between; min-height:44px; border-top:1px solid var(--line); cursor:pointer; color:var(--ink-2); }
.detail-info summary::after { content:''; width:7px; height:7px; border:solid currentColor; border-width:0 1.5px 1.5px 0; margin-right:6px; transform:rotate(45deg); }
.detail-info details[open] summary::after { transform:rotate(225deg); }
.detail-info summary:hover { color:var(--accent-deep); }
.remove-action { color:var(--danger); min-height:44px; }
.photo-more { border:0; width:44px; height:44px; background:transparent; color:var(--ink); font-size:21px; border-radius:50%; }
.photo-more:hover { background:var(--accent-soft); }
:global(.el-dialog__header:has(.photo-more)) { display:flex; align-items:center; justify-content:space-between; padding-right:50px; }
</style>
