<script setup lang="ts">
import { vaultStatus } from '@/local/session'
import LocalSearch from '@/modules/search/components/LocalSearch.vue'
import { desktop, temporary, preferences } from '@/local/session'
import PhotoMetadataFields from '../components/PhotoMetadataFields.vue'
import { ImagePlus } from 'lucide-vue-next'
import { Upload, Plus, Calendar } from '@element-plus/icons-vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { ElButton, ElMessage } from 'element-plus'
import { mediaApi } from '../api/media.api'
import type { MediaFile } from '@/shared/types/entities'
import { formatFileSize, photoAccept, photoHint, photoValidationError } from '@/shared/utils/media'
import AppLoading from '@/shared/components/AppLoading.vue'
import CollectionEmpty from '@/shared/components/CollectionEmpty.vue'
import { useLatestPage } from '@/shared/composables/useLatestPage'
import AppPagination from '@/shared/components/AppPagination.vue'
import AppDialog from '@/shared/components/AppDialog.vue'
import AlbumPhotoDetail from '../components/AlbumPhotoDetail.vue'
import MediaCard from '../components/MediaCard.vue'
import { validDateKey } from '@/shared/utils/date'
import { ApiError } from '@/shared/api/http'
import { readPageNumber } from '@/shared/utils/pagination'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'

const route = useRoute()
const router = useRouter()
const { records, total, loading, failed: error, loadPage } = useLatestPage<MediaFile>()
const defaultSize = 8
const sizes = [defaultSize, 10, 12, 20, 50, 100]
const sizeKey = 'mylife.album.pageSize'
const remembered = Number(preferences.getItem(sizeKey))
const initialSize = readPageNumber(route.query.pageSize, sizes.includes(remembered) ? remembered : defaultSize, 100)
const page = ref(readPageNumber(route.query.page))
const pageSize = ref(sizes.includes(initialSize) ? initialSize : defaultSize)
const keyword = ref(typeof route.query.q === 'string' ? route.query.q.trim().slice(0, 100) : '')
const appliedKeyword = ref(keyword.value)

function syncAlbumQuery() {
  if (route.name !== 'manage-albums') return
  void router.replace({ name: 'manage-albums', query: {
    ...route.query, q: appliedKeyword.value || undefined,
    page: page.value > 1 ? page.value : undefined,
    pageSize: pageSize.value,
  } })
}
const firstPhoto = computed(() => !loading.value && !error.value && total.value === 0 && !appliedKeyword.value)

const uploadOpen = ref(false)
const uploadFile = ref<File | null>(null)
const uploadPreviewUrl = ref('')
const fileInput = ref<HTMLInputElement>()
const uploadError = ref('')
const uploadDescription = ref('')
const uploadTakenDate = ref('')
const uploading = ref(false)
const uploadUncertain = ref(false)
const confirmDiscard = useUnsavedGuard(() => uploadOpen.value && !uploadUncertain.value
  && !!(uploadFile.value || uploadDescription.value || uploadTakenDate.value || uploading.value))
let active = true

const detail = ref<MediaFile | null>(null)

async function loadMediaPage() {
  const requested = page.value
  await loadPage(() => mediaApi.list(requested, pageSize.value, appliedKeyword.value || undefined))
  if (loading.value || error.value || page.value !== requested) return
  const lastPage = Math.max(1, Math.ceil(total.value / pageSize.value))
  if (requested > lastPage) {
    page.value = lastPage
    syncAlbumQuery()
    if (total.value > 0) await loadMediaPage()
  }
}

const grid = ref<HTMLElement>()
const positionKey = 'mylife.albumReturn'
// Keep only the last album location in the unlocked session.
onBeforeRouteLeave(to => {
  if (to.query.source !== 'album' || !detail.value || !grid.value) return
  temporary.setItem(positionKey, JSON.stringify({ path: route.fullPath, top: grid.value.scrollTop, beforeSearch }))
})
async function openPhoto(photo: MediaFile) {
  await router.replace({ name: 'manage-albums', query: { ...route.query, photo: photo.id } })
}
async function loadAlbum() {
  const path = route.fullPath
  const saved = JSON.parse(temporary.getItem(positionKey) || 'null')
  temporary.removeItem(positionKey)
  if (saved?.path === path) beforeSearch = saved.beforeSearch
  await loadMediaPage()
  await nextTick()
  if (active && saved?.path === path && route.fullPath === path && grid.value) grid.value.scrollTop = saved.top
}

let beforeSearch: { page: number; top: number } | undefined
let searchSequence = 0
async function searchAlbum() {
  const request = ++searchSequence
  const term = keyword.value.trim()
  if (!appliedKeyword.value && term) beforeSearch = { page: page.value, top: grid.value?.scrollTop || 0 }
  const restore = !term ? beforeSearch : undefined
  appliedKeyword.value = term
  page.value = restore?.page ?? 1
  syncAlbumQuery()
  await loadMediaPage()
  await nextTick()
  if (request !== searchSequence || !active) return
  if (grid.value) grid.value.scrollTop = restore?.top ?? 0
  if (!term) beforeSearch = undefined
}

function closePhoto() {
  detail.value = null
  if (route.name === 'manage-albums' && route.query.photo !== undefined) {
    void router.replace({ name: 'manage-albums', query: { ...route.query, photo: undefined } })
  }
}

watch(() => route.query.photo, async (id, _previous, onCleanup) => {
  detail.value = null
  if (route.name !== 'manage-albums' || id === undefined) return
  if (typeof id !== 'string' || !/^[1-9]\d{0,18}$/.test(id)) {
    closePhoto()
    return
  }
  let current = true
  onCleanup(() => { current = false })
  try {
    const photo = await mediaApi.detail(id)
    if (current && !detail.value) detail.value = photo
  } catch {
    if (current && !detail.value) closePhoto()
  }
}, { immediate: true })

function onPageChange(payload: { page: number; pageSize: number }) {
  if (payload.pageSize !== pageSize.value) {
    const newPage = (old: number) => Math.floor((old - 1) * pageSize.value / payload.pageSize) + 1
    page.value = newPage(page.value)
    if (beforeSearch) beforeSearch = { page:newPage(beforeSearch.page), top:0 }
    pageSize.value = payload.pageSize
    if (!vaultStatus().guest) preferences.setItem(sizeKey, String(pageSize.value))
  } else page.value = payload.page
  grid.value?.scrollTo(0, 0)
  syncAlbumQuery()
  loadMediaPage()
}

function openUpload() {
  uploadUncertain.value = false
  uploadError.value = ''
  uploadDescription.value = ''
  uploadTakenDate.value = ''
  uploadOpen.value = true
}

function clearSelectedUpload() {
  if (uploadPreviewUrl.value) {
    URL.revokeObjectURL(uploadPreviewUrl.value)
    uploadPreviewUrl.value = ''
  }
  uploadFile.value = null
}

function showUploadedPhotos() {
  beforeSearch = undefined
  keyword.value = ''
  searchAlbum()
}

async function closeUpload() {
  if (uploading.value || !await confirmDiscard()) return
  clearSelectedUpload()
  uploadOpen.value = false
  if (uploadUncertain.value) showUploadedPhotos()
}

function selectPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  clearSelectedUpload()
  uploadError.value = photoValidationError(file)
  if (uploadError.value) return
  uploadFile.value = file
  uploadPreviewUrl.value = URL.createObjectURL(file)
}

async function submitUpload() {
  if (!uploadFile.value || uploading.value || uploadUncertain.value) return
  uploadError.value = ''
  if (uploadTakenDate.value && !validDateKey(uploadTakenDate.value)) {
    uploadError.value = '请填写有效的拍摄日期。'
    return
  }
  uploading.value = true
  try {
    await mediaApi.upload(uploadFile.value, uploadDescription.value || undefined, uploadTakenDate.value || undefined)
    if (!active) return
    ElMessage.success('照片已加入相册')
    clearSelectedUpload()
    uploadOpen.value = false
    showUploadedPhotos()
  } catch (cause) {
    uploadUncertain.value = cause instanceof ApiError && cause.writeUncertain
    uploadError.value = uploadUncertain.value ? '保存结果待确认，请先核对相册。'
      : cause instanceof Error ? cause.message : '添加失败，请重试。'
  } finally {
    uploading.value = false
  }
}

function updatePhoto(media: MediaFile) {
  if (detail.value?.id === media.id) detail.value = media
  void loadMediaPage()
}

function onPhotoRemoved() {
  closePhoto()
  void loadMediaPage()
}

onMounted(loadAlbum)
onMounted(()=>window.addEventListener('album-changed',loadMediaPage))
onBeforeUnmount(()=>window.removeEventListener('album-changed',loadMediaPage))
onBeforeUnmount(() => {
  active = false
  clearSelectedUpload()
})
</script>

<template>
  <div class="app-page album-page scroll-page">
    <header class="gallery-head">
      <div class="album-title">
        <h1>相册</h1>
        <span v-if="total"><svg class="album-sprig" viewBox="0 0 86 30" aria-hidden="true">
          <path d="M2 20 Q21 21 42 13 T83 9 M30 17 Q36 18 45 23 M52 10 Q58 6 64 4" fill="none" stroke="currentColor" stroke-linecap="round"/>
          <path d="M15 20 Q20 13 30 14 Q26 19 15 20 M38 20 Q47 17 54 24 Q44 25 38 20 M59 6 Q65 0 74 3 Q69 7 59 6 M58 9 Q66 8 72 15 Q64 15 58 9" opacity=".7"/>
          <path d="M38 2 Q38 7 43 7 Q38 7 38 12 Q38 7 33 7 Q38 7 38 2 M19 22 Q19 25 22 25 Q19 25 19 28 Q19 25 16 25 Q19 25 19 22"/>
        </svg>{{ appliedKeyword ? '找到 ' : '' }}{{ total }} 张</span>
      </div>
      <LocalSearch v-if="!firstPhoto" class="album-search" scope="照片" v-model="keyword"
        :applied="!!appliedKeyword" placeholder="照片、日记标题或日期"
        @submit="searchAlbum" @clear="keyword = ''; searchAlbum()" />
      <div v-if="!vaultStatus().guest" class="album-actions">
        <ElButton :icon="Calendar" @click="desktop('import')">按日期导入</ElButton>
        <ElButton v-if="!firstPhoto" :icon="Plus" type="primary" @click="openUpload">添加照片</ElButton>
      </div>
    </header>

    <AppLoading v-if="loading && !records.length" text="正在加载照片…" />
    <div v-else-if="error" class="album-message">
      <p role="alert">暂时无法读取照片</p>
      <ElButton @click="loadMediaPage">重新加载</ElButton>
    </div>
    <p v-else-if="firstPhoto && vaultStatus().guest" class="album-message">相册里还没有照片。</p>
    <CollectionEmpty v-else-if="firstPhoto" title="放入第一张照片" illustration="photo"
      description="从一张想留在年鉴里的照片开始。" action="添加照片" @action="openUpload" />
    <CollectionEmpty v-else-if="records.length === 0" filtered :title="'没有找到「' + appliedKeyword + '」相关的照片'"
      description="试试日期、文件名、日记标题或照片描述。" action="查看全部照片" @action="keyword = ''; searchAlbum()" />
    <template v-else>
      <div ref="grid" :inert="loading" :aria-busy="loading" class="album-grid scroll-content" :class="{ folio: pageSize === defaultSize }" tabindex="0" aria-label="相册照片">
        <MediaCard v-for="m in records" :key="m.id" :media="m" @select="openPhoto" />
      </div>
      <AppPagination reading photos :inert="loading" :page="page" :page-size="pageSize" :page-sizes="sizes" :total="total" @change="onPageChange" />
    </template>

    <AlbumPhotoDetail
      :media="detail"
      @close="closePhoto"
      @updated="updatePhoto"
      @removed="onPhotoRemoved"
    />

    <AppDialog :icon="Upload" :visible="uploadOpen" :busy="uploading" title="添加照片" width="790px" :before-close="closeUpload">
      <div class="upload-body">
        <div class="photo-choice">
          <input ref="fileInput" type="file" hidden :accept="photoAccept" @change="selectPhoto">
          <button type="button" class="upload-preview" :class="{ chosen: uploadFile }"
            :disabled="uploading || uploadUncertain" @click="fileInput?.click()">
            <img v-if="uploadPreviewUrl" :src="uploadPreviewUrl" :alt="uploadFile?.name ?? ''">
            <span v-else class="placeholder"><ImagePlus :size="34" :stroke-width="1.45" aria-hidden="true" />
              选择照片<small>{{ photoHint }}</small>
            </span>
            <span v-if="uploadFile" class="replace-photo">重新选择照片</span>
          </button>
          <div v-if="uploadFile" class="file-summary">
            <span :title="uploadFile.name">{{ uploadFile.name }}</span>
            <span>{{ formatFileSize(uploadFile.size) }}</span>
          </div>
        </div>
        <PhotoMetadataFields v-model:description="uploadDescription" v-model:taken-date="uploadTakenDate"
          :disabled="uploading || uploadUncertain" />
        <p v-if="uploadError" class="upload-error" role="alert">{{ uploadError }}</p>
      </div>
      <template #footer>
        <ElButton :disabled="uploading" @click="closeUpload">{{ uploadUncertain ? '返回相册核对' : '取消' }}</ElButton>
        <ElButton type="primary" :disabled="!uploadFile || uploadUncertain" :loading="uploading" @click="submitUpload">添加到相册</ElButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.album-page { max-width:1210px; padding:clamp(12px,2.7vh,26px) 0 0; container-type:inline-size; }
.gallery-head, .album-title, .album-actions { display:flex; align-items:center; }
.gallery-head { flex-wrap:wrap; gap:12px clamp(14px,2vw,28px); border-bottom:1px solid var(--line); padding:0 6px clamp(10px,2vh,18px); margin-bottom:clamp(8px,1.5vh,14px); }
.album-title { gap:16px; margin-right:auto; }
.album-title h1 { margin:0; font:600 clamp(28px,3vw,38px)/1.35 var(--font-serif); letter-spacing:.04em; }
.album-title span { display:flex; align-items:center; gap:12px; font:500 14px var(--font-serif); color:var(--muted); }
.album-sprig { color:var(--warm); fill:currentColor; width:76px; }
.album-search { flex:1 1 220px; max-width:360px; }
.album-actions { gap:8px; }
.album-actions .el-button { min-height:38px; margin:0; padding-inline:16px; }
.album-message {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.upload-body {
  display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,1fr); gap:14px 24px; padding:4px;
}
.photo-choice { display:grid; grid-template-rows:1fr auto; min-width:0; }
.upload-preview {
  position:relative; display:grid; place-items:center; min-height:212px; width:100%;
  border:1px dashed var(--line-strong); border-radius:14px; background:var(--bg); color:var(--accent-deep);
}
.upload-preview:enabled:hover { border-color:var(--accent); background:var(--accent-soft); }
.upload-preview.chosen { border-style:solid; border-color:var(--line); overflow:hidden; }
.upload-preview img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; }
.placeholder { display:grid; justify-items:center; gap:12px; font:600 16px var(--font-sans); }
.placeholder small { color:var(--muted); font:400 12px/1.6 var(--font-sans); }
.replace-photo {
  position:absolute; right:10px; bottom:10px; padding:7px 12px; border-radius:20px;
  color:white; background:rgb(23 19 32 / 78%); font:500 13px var(--font-sans);
}
.file-summary { display:flex; justify-content:space-between; gap:12px; margin-top:7px; color:var(--muted); font:var(--type-meta); }
.file-summary span:first-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-summary span:last-child { flex:none; }
.upload-error { grid-column:1 / -1; color:var(--danger); font:var(--type-meta); overflow-wrap:anywhere; }
@media(max-width:640px) {
  .upload-body { grid-template-columns:minmax(0,1fr); }
  .upload-preview { min-height:148px; }
}
.album-grid {
  display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); align-content:start;
  gap:clamp(12px,2.3vh,22px) clamp(14px,1.65vw,24px); padding:6px 8px 10px 6px;

}
.album-grid::-webkit-scrollbar { width:5px; }
.album-grid.folio {
  --print-height:clamp(102px,calc(38vh - 110px),235px);
  --photo-ratio:1.42; --photo-caption:grid; --photo-gap:3px;
  scrollbar-gutter:auto; flex:0 1 auto;
  grid-template-columns:repeat(4,minmax(0,1fr));
  row-gap:clamp(12px,3vh,30px);
}
@container (max-width:940px) {
  .album-grid:not(.folio) { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .album-sprig { width:42px; }
}
@media(max-height:680px) { .album-grid.folio { --photo-ratio:1.7; } }
@media(max-height:620px) {
  .album-page { padding-block:8px; }
  .gallery-head { margin-bottom:6px; padding-bottom:8px; }
  .album-grid.folio { row-gap:8px; padding-bottom:2px; }
}
@container (max-width:760px) {
  .album-title span { display:none; }
  .gallery-head { gap:10px; }
  .album-actions .el-button { padding-inline:10px; }
}
@container (max-width:650px) {
  .album-grid,.album-grid.folio { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .album-search { order:1; flex:0 0 100%; max-width:none; }
}
</style>
