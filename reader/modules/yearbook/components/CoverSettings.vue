<script setup lang="ts">
import { defaultDedication, defaultDedicationTitle } from '../dedication'
import CoverSwitch from './CoverSwitch.vue'
import { ref } from 'vue'
import { Reading, ArrowRight } from '@element-plus/icons-vue'
import { ApiError } from '@/shared/api/http'
import { ElMessage } from 'element-plus'
import AppDialog from '@/shared/components/AppDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'
import { yearbookApi, type Cover } from '../api/yearbook.api'

const emit = defineEmits<{ saved: [cover: Cover] }>()
const auth = useAuthStore()
const opened = ref(false), busy = ref(false), error = ref('')
const title = ref(''), dedicationTitle = ref(''), dedication = ref('')
const saved = ref<Cover>()
const latest = ref<Cover>()
const conflict = ref(false)
const confirmDiscard = useUnsavedGuard(() => opened.value && !!saved.value &&
  (title.value !== saved.value.title ||
    dedicationTitle.value !== saved.value.dedicationTitle || dedication.value !== saved.value.dedication))

async function closeEditor(done?: () => void) {
  if (busy.value || !await confirmDiscard()) return
  if (done) done()
  else opened.value = false
}

async function edit() {
  const generation = auth.generation
  busy.value = opened.value = true
  saved.value = undefined
  latest.value = undefined
  conflict.value = false
  error.value = ''
  try {
    const { cover } = await yearbookApi.cover()
    if (generation !== auth.generation) return
    if (cover.dedicationTitle == null) {
      error.value = '请重启 MyLife 更新年鉴服务后再编辑扉页。'
      return
    }
    saved.value = cover
    title.value = cover.title
    dedicationTitle.value = cover.dedicationTitle
    dedication.value = cover.dedication
  } catch { error.value = '暂时无法读取封面。' }
  finally { busy.value = false }
}
async function readLatest() {
  if (busy.value) return
  const generation = auth.generation
  busy.value = true
  try {
    const { cover } = await yearbookApi.cover()
    if (generation === auth.generation) latest.value = cover
  } catch {
    error.value = '暂时无法读取最新封面，你的输入仍在。'
  } finally { busy.value = false }
}

function acceptLatest() {
  if (!latest.value || !saved.value) return
  if (title.value === saved.value.title) title.value = latest.value.title
  if (dedicationTitle.value === saved.value.dedicationTitle) dedicationTitle.value = latest.value.dedicationTitle
  if (dedication.value === saved.value.dedication) dedication.value = latest.value.dedication
  saved.value = latest.value
  latest.value = undefined
  conflict.value = false
  error.value = ''
}

async function save() {
  if (!saved.value || busy.value || conflict.value || !title.value.trim()) return
  busy.value = true
  error.value = ''
  const generation = auth.generation
  try {
    const cover = await yearbookApi.saveCover({
      title: title.value.trim(),
      dedicationTitle: dedicationTitle.value.trim(),
      dedication: dedication.value.trim(),
      expectedVersion: saved.value.version,
    })
    if (generation !== auth.generation) return
    opened.value = false
    emit('saved', cover)
    ElMessage.success('封面与扉页已保存')
  } catch (cause) {
    conflict.value = cause instanceof ApiError && cause.code === 40901
    error.value = cause instanceof Error ? cause.message : '未能保存，请重试。'
  } finally { busy.value = false }
}
</script>

<template>
  <CoverSwitch class="preference" />
  <button type="button" class="edit" @click="edit">封面与扉页 <span>编辑书名、标题和寄语 <ArrowRight aria-hidden="true" /></span></button>
  <AppDialog :visible="opened" :icon="Reading" width="660px" title="封面与扉页" :busy="busy" :before-close="closeEditor" @close="opened = false">
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="!saved && !busy" class="quiet-button" @click="edit">重新读取</button>
    <p v-else-if="!saved">正在读取封面…</p>
    <form v-else class="cover-editor" @submit.prevent="save">
      <div class="book-titles">
        <label>书名<input v-model="title" :disabled="busy" required maxlength="24"></label>
        <label>扉页标题<input v-model="dedicationTitle" :disabled="busy" maxlength="48" :placeholder="defaultDedicationTitle"></label>
      </div>
      <small>封面年份随最早和最晚的记录变化。</small>
      <label class="dedication">
        <span>扉页寄语 <small>{{ dedication.length }} / 500</small></span>
        <textarea v-model="dedication" :disabled="busy" rows="5" maxlength="500" :placeholder="defaultDedication" />
      </label>
      <small>扉页标题和寄语留空时使用默认文字。</small>
      <section v-if="latest" role="status">
        <strong>最新书名：{{ latest.title }}</strong>
        <p>最新标题：{{ latest.dedicationTitle || defaultDedicationTitle }}</p>
        <p>最新寄语：{{ latest.dedication || defaultDedication }}</p>
        <button type="button" class="quiet-button" @click="acceptLatest">已核对，保留我修改的字段</button>
      </section>
      <button v-else-if="conflict" type="button" class="quiet-button" :disabled="busy" @click="readLatest">查看最新封面</button>
      <footer>
        <button type="button" class="quiet-button" :disabled="busy" @click="closeEditor()">取消</button>
        <button class="primary-link" :disabled="busy || conflict || !title.trim()">保存</button>
      </footer>
    </form>
  </AppDialog>
</template>

<style scoped>
.preference { margin-top:12px; border-top:1px solid var(--line); padding-block:8px }
.edit,footer { display:flex; align-items:center; gap:12px; justify-content:flex-end }
.edit { width:100%; justify-content:space-between; padding:18px 0; border:0; border-top:1px solid var(--line); background:none; color:var(--ink); font:inherit }
.edit span,small { color:var(--muted); font:var(--type-meta) }
.edit span { display:inline-flex; align-items:center; gap:6px; }
.edit svg { width:14px; }
.cover-editor { padding-inline:2px; }
.book-titles { display:grid; grid-template-columns:minmax(0, .9fr) minmax(0, 1.1fr); gap:16px; }
.book-titles label { min-width:0; margin-top:3px; }
.dedication span { display:flex; align-items:baseline; justify-content:space-between; }
.dedication small { font-variant-numeric:tabular-nums; }
.cover-editor small { font-size:13px; }
.cover-editor small, .cover-editor label { line-height:1.6; }
.edit:hover span { color:var(--accent-deep) }
label { display:grid; gap:8px; margin:14px 0 6px; color:var(--ink); font-size:15px; font-weight:600; }
input, textarea { font:400 15px/1.65 var(--font-sans); border-radius:12px; border:1px solid var(--line); background:var(--bg); color:var(--ink); padding:9px 12px; width:100%; resize:vertical; }
input::placeholder, textarea::placeholder { color:var(--muted); }
textarea { min-height:80px; max-height:30vh; }
input:focus-visible, textarea:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
footer { margin-top:16px; padding:14px 0 2px; border-top:1px solid var(--line); position:sticky; bottom:0; background:var(--sheet); }
footer button { min-width:84px; }
@media(max-height:610px) {
  label { gap:5px; margin:8px 0 4px; }
  textarea { height:clamp(80px, 19vh, 110px); }
  footer { margin-top:9px; padding-top:9px; }
  :global(.app-scroll-dialog:has(.cover-editor) > .el-dialog__header) { margin-bottom:10px; }
}
</style>
