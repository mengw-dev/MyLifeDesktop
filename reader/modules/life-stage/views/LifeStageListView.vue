<script setup lang="ts">
import RecordActions from '@/shared/components/RecordActions.vue'
import DateField from '@/shared/components/DateField.vue'
import { vaultStatus } from '@/local/session'
import { Flag } from '@element-plus/icons-vue'
/**
 * 人生阶段管理：阶段卡片列表 + 新建/编辑弹窗（起止日期/介绍/排序）+ 删除确认。
 * 开始日期晚于结束日期时进行前端校验报错。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { confirmChange } from '@/shared/composables/confirmChange'
import { ElButton, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import CoverPicker from '@/shared/components/CoverPicker.vue'
import { Plus } from 'lucide-vue-next'
import StageIntro from '../components/StageIntro.vue'
import AppDialog from '@/shared/components/AppDialog.vue'
import CollectionEmpty from '@/shared/components/CollectionEmpty.vue'
import AppImage from '@/shared/components/AppImage.vue'
import AppLoading from '@/shared/components/AppLoading.vue'
import { mediaThumbnailUrl } from '@/shared/utils/media'
import { usePreviewStore } from '@/stores/preview'
import { useTimelineStore } from '@/modules/timeline/stores/timeline'
import { lifeStageApi, type LifeStageSnapshot } from '../api/life-stage.api'
import { mergeStageFields } from '../mergeStageFields'
import type { LifeStage } from '@/shared/types/entities'
import { ApiError } from '@/shared/api/http'
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard'
import { useAuthStore } from '@/stores/auth'

const preview = usePreviewStore()
const timeline = useTimelineStore()
const auth = useAuthStore()

const loading = ref(false)
const error = ref(false)
const list = ref<LifeStage[]>([])

const dialogOpen = ref(false)
const editId = ref<string | null>(null)
const original = ref<LifeStageSnapshot>()
const submitting = ref(false)
const cover = ref<string[]>([])
const uploadingCover = ref(false)
const createUncertain = ref(false)
const initialSnapshot = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  name: '',
  startDate: '',
  endDate: '',
  description: '',
  sortOrder: 1,
})

const snapshot = () => JSON.stringify({ ...form, cover: cover.value })
const dirty = computed(() => dialogOpen.value && snapshot() !== initialSnapshot.value)
useUnsavedGuard(() => auth.isLoggedIn && dialogOpen.value && (dirty.value || submitting.value || uploadingCover.value))
let active = true
const generation = auth.generation
const isCurrent = () => active && auth.generation === generation
onBeforeUnmount(() => {
  active = false
  if (preview.draft?.kind === 'stage') preview.discard()
})

const rules: FormRules = {
  name: [{ required: true, whitespace: true, message: '请输入阶段名称', trigger: 'blur' }],
  sortOrder: [{ required: true, type: 'integer', min: 1, max: 2147483647, message: '请输入有效的排序数字' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  endDate: [{
    validator: (_rule, end, done) => done(end && form.startDate > end ? new Error('结束日期须等于或晚于开始日期') : undefined),
    trigger: 'change',
  }],
}

async function loadLifeStages() {
  loading.value = true
  error.value = false
  try {
    list.value = await lifeStageApi.list()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

function updateDraft() {
  if (!dirty.value) {
    if (preview.draft?.kind === 'stage') preview.discard()
    return
  }
  preview.setDraft({
    kind: 'stage',
    mode: editId.value ? 'edit' : 'create',
    id: editId.value ?? undefined,
    startDate: form.startDate,
    endDate: form.endDate || null,
    title: form.name || undefined,
  })
}

watch([dirty, () => form.startDate, () => form.endDate, () => form.name], updateDraft)

function startEditing() {
  createUncertain.value = false
  initialSnapshot.value = snapshot()
  dialogOpen.value = true
}

function openCreate() {
  editId.value = null
  original.value = undefined
  cover.value = []
  form.name = ''
  form.startDate = ''
  form.endDate = ''
  form.description = ''
  const highest = list.value.reduce((max, stage) => Math.max(max, stage.sortOrder), 0)
  form.sortOrder = Math.min(highest + 1, 2147483647)
  startEditing()
}

function applyStageFields(s: LifeStageSnapshot) {
  cover.value = s.coverMediaId ? [s.coverMediaId] : []
  form.name = s.name
  form.startDate = s.startDate
  form.endDate = s.endDate ?? ''
  form.description = s.description ?? ''
  form.sortOrder = Math.max(1,s.sortOrder)
}

function openEdit(s: LifeStage) {
  editId.value = s.id
  original.value = {
    name: s.name, startDate: s.startDate, endDate: s.endDate ?? null, description: s.description ?? null,
    coverMediaId: s.coverMediaId ?? null, sortOrder: s.sortOrder,
  }
  applyStageFields(original.value)
  startEditing()
}

async function reviewStageConflict(id: string, local: LifeStageSnapshot) {
  const base = original.value
  if (!base) return
  const latest = await lifeStageApi.get(id).catch(() => null)
  if (!latest || !isCurrent() || !dialogOpen.value || editId.value !== id) return
  const { fields, conflicts } = mergeStageFields(base, local, latest)
  const changes = conflicts.length ? '两边同时改过的字段，另一处保存的是：' + conflicts.join('；') + '。' : ''
  try {
    await confirmChange(changes + '保留你改过的字段，其余使用最新值。核对表单并再次保存才会写入。', '阶段已有更新', {
      confirmButtonText: '合并到表单', cancelButtonText: '暂不合并',
    })
  } catch { return }
  if (!isCurrent() || !dialogOpen.value || editId.value !== id) return
  openEdit(latest)
  applyStageFields(fields)
}

function closeDialog() {
  if (submitting.value || uploadingCover.value) return
  preview.discard()
  dialogOpen.value = false
  if (createUncertain.value) void loadLifeStages()
}

async function confirmCloseDialog(done = closeDialog) {
  if (submitting.value || uploadingCover.value) return
  if (dirty.value && !createUncertain.value) {
    try {
      await confirmChange('放弃这次尚未保存的阶段修改？', '关闭阶段编辑', {
        confirmButtonText: '放弃修改', cancelButtonText: '继续编辑', type: 'warning', confirmButtonClass:'danger-confirm',
      })
    } catch { return }
  }
  done()
}

async function saveLifeStage() {
  if (submitting.value || uploadingCover.value || createUncertain.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid || submitting.value || uploadingCover.value || !dialogOpen.value || !isCurrent()) return
  const payload: LifeStageSnapshot = {
    name: form.name.trim(),
    startDate: form.startDate,
    endDate: form.endDate || null,
    description: form.description || null,
    sortOrder: form.sortOrder,
    coverMediaId: cover.value[0] ?? null,
  }
  submitting.value = true
  preview.markSaving()
  try {
    if (editId.value) {
      if (!original.value) throw new Error('缺少阶段原值')
      await lifeStageApi.update(editId.value, { ...payload, expected: original.value })
    } else await lifeStageApi.create(payload)
    if (!isCurrent()) return
    preview.commit()
    timeline.invalidateTimelineData()
    ElMessage.success(editId.value ? '已保存' : '已创建')
    dialogOpen.value = false
    loadLifeStages()
  } catch (cause) {
    if (!isCurrent()) return
    preview.saving = false
    if (cause instanceof ApiError && cause.code === 40901) {
      void loadLifeStages()
      if (editId.value) await reviewStageConflict(editId.value, payload)
    }
    createUncertain.value = !editId.value && cause instanceof ApiError && cause.writeUncertain
  } finally {
    submitting.value = false
  }
}

async function removeStage(s: LifeStage) {
  try {
    await confirmChange(`确定删除阶段「${s.name}」吗？其下的日记和事件将保留。`, '删除阶段', {
      type: 'warning',
      confirmButtonText: '删除阶段',
      confirmButtonClass: 'danger-confirm',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await lifeStageApi.remove(s.id)
    ElMessage.success('已删除')
    loadLifeStages()
  } catch {
    /* 错误提示由 http 拦截器统一处理 */
  }
}

function formatStageDateRange(s: LifeStage): string {
  return [s.startDate, s.endDate || '至今'].join('　—　')
}

onMounted(async () => {
  // 从目录的“新建阶段”直接进入表单，普通管理入口和历史返回只展示列表。
  const create = window.history.state?.createStage
  if (create) window.history.replaceState({ ...window.history.state, createStage: false }, '')
  await loadLifeStages()
  if (create && isCurrent() && !error.value && !vaultStatus().guest) openCreate()
})
</script>

<template>
  <div class="list-page scroll-page">
    <header class="page-head">
      <div>
        <h1 class="page-title">人生阶段</h1>
        <p v-if="list.length" class="page-sub">共 {{ list.length }} 个阶段</p>
      </div>
      <button v-if="list.length || error" class="primary-link create-stage" @click="openCreate"><Plus :size="16" aria-hidden="true" />新建阶段</button>
    </header>

    <AppLoading v-if="loading" text="正在加载阶段…" />
    <div v-else-if="error" class="state-error" role="status">
      <p>加载失败，请稍后重试</p>
      <ElButton @click="loadLifeStages">重试</ElButton>
    </div>
    <CollectionEmpty v-else-if="!list.length" illustration="flag" title="给一段时光起个名字"
      description="比如大学四年，或来到新城市的第一年。" action="新建阶段" @action="openCreate" />
    <div v-else class="stage-grid scroll-content" tabindex="0" aria-label="人生阶段">
      <article v-for="s in list" :key="s.id" class="chapter">
        <time :datetime="s.startDate">{{ s.startDate.slice(0,4) }}</time>
        <div class="chapter-copy">
          <p class="dates">{{ formatStageDateRange(s) }}</p>
          <h2>{{ s.name }}</h2>
          <StageIntro v-if="s.description" :text="s.description" />
        </div>
        <AppImage v-if="s.coverMediaId" class="cover" :src="mediaThumbnailUrl(s.coverMediaId, 'small')"
          :alt="s.name + '的封面'" ratio="16 / 9" />
        <RecordActions menu-only @edit="openEdit(s)" @remove="removeStage(s)" />
      </article>
    </div>

    <AppDialog :icon="Flag" :visible="dialogOpen" :busy="submitting || uploadingCover" :before-close="confirmCloseDialog" :title="editId ? '编辑阶段' : '新建阶段'" width="824px" @close="closeDialog">
      <p v-if="createUncertain" role="alert">保存结果待确认，请先核对阶段列表。</p>
      <ElForm class="stage-editor" ref="formRef" scroll-to-error @submit.prevent="saveLifeStage" :model="form" :rules="rules" label-position="top" :disabled="submitting || createUncertain">
        <div class="stage-fields">
        <div class="identity-row">
        <ElFormItem label="阶段名称" prop="name">
          <ElInput v-model="form.name" placeholder="给这段时光起个名字" maxlength="40" />
        </ElFormItem>
        <ElFormItem v-if="list.length" label="排序" prop="sortOrder" title="数字越小，位置越靠前">
          <ElInputNumber v-model="form.sortOrder" :min="1" :max="2147483647" :step="1" step-strictly aria-label="排序" />
        </ElFormItem>
        </div>
        <div class="date-range-row">
          <ElFormItem label="开始日期" prop="startDate">
            <DateField v-model="form.startDate" label="开始日期" required :max="form.endDate"
              :disabled="submitting || createUncertain" @update:model-value="formRef?.clearValidate('startDate')" />
          </ElFormItem>
          <ElFormItem label="结束日期（可选）" prop="endDate">
            <DateField v-model="form.endDate" label="结束日期" placeholder="仍在进行可留空" :min="form.startDate"
              :disabled="submitting || createUncertain" @update:model-value="formRef?.clearValidate('endDate')" />
          </ElFormItem>
        </div>
        <ElFormItem label="介绍（可选）" class="intro-field">
          <ElInput v-model="form.description" type="textarea" :rows="3" maxlength="10000" placeholder="写写这段时间的经历" show-word-limit />
        </ElFormItem>
        </div>
        <CoverPicker v-model="cover" class="stage-cover" label="阶段封面" ratio="16 / 9"
          :disabled="submitting || createUncertain || uploadingCover" @uploading="uploadingCover = $event" />
      </ElForm>
      <template #footer>
        <ElButton :disabled="submitting || uploadingCover" @click="confirmCloseDialog()">{{ createUncertain ? '返回列表核对' : '取消' }}</ElButton>
        <ElButton type="primary" :loading="submitting" :disabled="uploadingCover || createUncertain" @click="saveLifeStage">保存阶段</ElButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.page-title {
  font: 600 clamp(24px, 3vw, 32px)/1.4 var(--font-serif);
}
.page-sub {
  margin-top: 4px;
  color: var(--muted);
  font-size: 12.5px;
}
.state-error {
  padding: 48px 16px;
  text-align: center;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.list-page { max-width:1080px; margin-inline:auto; }
.stage-grid { background:var(--surface); border-radius:var(--radius-card); padding:8px clamp(12px,3vw,32px); }
.chapter { display:flex; align-items:flex-start; gap:20px; position:relative; padding:24px 0; }
.chapter::before { content:''; position:absolute; left:78px; top:0; bottom:0; width:1px; background:var(--line-strong); }
.chapter:first-child::before { top:36px; }
.chapter:last-child::before { bottom:calc(100% - 36px); }
.chapter time { color:var(--warm); font:600 20px/1.25 var(--font-numeral); width:80px; flex:none; }
.chapter time::after { content:'✦'; position:absolute; left:78px; transform:translateX(-50%); font-size:17px; background:var(--surface); }
.chapter-copy { min-width:0; flex:1; overflow-wrap:anywhere; }
.dates { color:var(--muted); font:var(--type-meta); }
.chapter-copy h2 { font:600 21px/1.5 var(--font-serif); margin-block:6px; }
.create-stage { display:inline-flex; gap:7px; align-items:center; }
.chapter + .chapter .chapter-copy { position:relative }
.chapter + .chapter .chapter-copy::before { content:''; position:absolute; top:-24px; width:100%; border-top:1px solid var(--line) }
.cover { width:26%; max-width:240px; }
@media(max-width:680px) {
  .chapter { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; padding:18px 0 18px 20px; }
  .chapter::before, .chapter time::after { left:5px; }
  .chapter:first-child::before { top:30px; }
  .chapter:last-child::before { bottom:calc(100% - 30px); }
  .chapter + .chapter .chapter-copy::before { display:none }
  .chapter time { grid-area:1/1; font-size:18px; }
  .chapter .record-actions { grid-area:1/2; margin-block:-9px; }
  .chapter-copy, .cover { grid-column:1/-1; }
  .cover { width:100%; max-width:none; }
}
.stage-editor {
  display:grid; grid-template-columns:minmax(0,1fr) 34%; align-items:start; gap:clamp(16px,2vw,24px);
  padding:3px 3px 5px;
}
.stage-fields { min-width:0 }
.identity-row,.date-range-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px }
.identity-row { grid-template-columns:minmax(0,1fr) 136px }
.identity-row > :only-child { grid-column:1/-1 }
.identity-row :deep(.el-input-number) { width:100% }
.stage-editor :deep(.el-form-item) { margin-bottom:26px; min-width:0 }
.stage-editor :deep(.el-form-item__label) { line-height:22px; font-weight:500; margin-bottom:6px }
.stage-editor :deep(.el-form-item__error) { padding-top:3px; line-height:16px }
.stage-editor :deep(.date-trigger) { border-radius:12px; border-color:var(--line); background:var(--bg-soft) }
.stage-editor :deep(.date-trigger:hover) { border-color:var(--accent) }
.stage-editor :deep(.is-error .date-trigger) { border-color:var(--danger) }
.stage-editor :deep(.el-textarea__inner:not(:focus)) { box-shadow:inset 0 0 0 1px var(--line) }
.stage-editor :deep(.el-input__count) { color:var(--muted) }
.stage-editor .intro-field { margin-bottom:0 }
.stage-cover { min-width:0; padding:14px; border:1px solid var(--line); background:var(--bg-soft); border-radius:16px }
.stage-cover :deep(.cover-heading) { font-size:14px }
.stage-cover :deep(.cover-picker) { row-gap:14px }
.stage-cover :deep(.empty-print) { border:1px dashed var(--line-strong); box-shadow:none }
@media(max-height:600px) {
  .stage-editor :deep(.el-form-item__label) { margin-bottom:4px }
  .stage-editor :deep(.el-form-item:not(.intro-field)) { margin-bottom:24px }
  .stage-editor :deep(.el-input__wrapper),.stage-editor :deep(.date-trigger) { min-height:40px }
  .stage-cover { padding:10px }
  .stage-editor :deep(.intro-field .el-textarea__inner) { padding-block:7px }
  .stage-editor :deep(.intro-field .el-input__count) { line-height:16px }
}
@media(max-width:635px) {
  .stage-editor { grid-template-columns:minmax(0,1fr) }
  .stage-cover :deep(.cover-picker) { grid-template-columns:128px repeat(2, minmax(0,1fr)); margin-top:4px }
  .stage-cover :deep(.attached-grid), .stage-cover :deep(.empty-print) { grid-column:1 }
}
</style>
