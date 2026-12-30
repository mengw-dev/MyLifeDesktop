<script setup lang="ts">
import { ElInput } from 'element-plus'
import DateField from '@/shared/components/DateField.vue'
defineProps<{ disabled: boolean; editing?: boolean }>()
const description = defineModel<string>('description', { required: true })
const takenDate = defineModel<string>('takenDate', { required: true })
</script>

<template>
  <div class="metadata-fields">
    <label :for="editing ? 'album-photo-description' : 'photo-description'">照片描述<span>可选</span></label>
    <ElInput :id="editing ? 'album-photo-description' : 'photo-description'" v-model="description"
      :disabled="disabled" type="textarea" :rows="editing ? 5 : 4"
      placeholder="记下照片里的人、地点或故事" maxlength="500" show-word-limit />
    <label :for="editing ? 'album-photo-date' : 'photo-taken-date'">拍摄日期<span>可选</span></label>
    <DateField :id="editing ? 'album-photo-date' : 'photo-taken-date'" v-model="takenDate"
      label="拍摄日期" :disabled="disabled" />
  </div>
</template>

<style scoped>
.metadata-fields { display:grid; align-content:center; gap:8px; min-width:0; }
label { display:flex; align-items:baseline; gap:8px; font:550 14px/1.5 var(--font-sans); color:var(--ink); }
label span { color:var(--muted); font-size:12px; font-weight:400; }
.metadata-fields :deep(.el-textarea__inner) { line-height:1.65; resize:vertical; box-shadow:inset 0 0 0 1px var(--line-strong); }
.metadata-fields :deep(.el-textarea__inner::placeholder) { color:var(--muted); }
.metadata-fields :deep(.date-trigger) { border-radius:12px; font-size:14px; }
@media(max-height:580px) {
  .metadata-fields :deep(.el-textarea__inner) { height:92px; }
}
</style>
