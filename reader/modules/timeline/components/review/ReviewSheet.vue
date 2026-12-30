<script setup lang="ts">
import { ref } from 'vue';
import { View } from '@element-plus/icons-vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import TimelinePreview from '../TimelinePreview.vue';
import type { TimelineEdit } from '../../utils/preview';
import CoverPicker from '@/shared/components/CoverPicker.vue';

const props = defineProps<{ edit: TimelineEdit; busy: boolean; issue?: string }>();
const emit = defineEmits<{ uploading: [active: boolean]; save: [] }>();
const title = defineModel<string>('title', { required: true });
const summary = defineModel<string>('summary', { required: true });
const cover = defineModel<string[]>('cover', { required: true });
const preview = ref(false);
const year = props.edit.level === 'year';
const overflow=ref('')
function checkPaste(e: ClipboardEvent) {
  const field=e.target as HTMLTextAreaElement
  if (!(field.maxLength > 0)) return
  if (field.value.length - ((field.selectionEnd||0)-(field.selectionStart||0)) + (e.clipboardData?.getData('text')?.length||0)>field.maxLength) {
    e.preventDefault()
    overflow.value='超出 '+field.maxLength+' 字符上限，未粘贴，请缩短后再试。'
  }
}
function shortcut(e: KeyboardEvent) {
  if (e.isComposing || preview.value) return;
  const form = e.currentTarget as HTMLFormElement;
  if (form.contains(e.target as Node)) form.requestSubmit();
}
</script>

<template>
  <form
    class="review-sheet" @paste="checkPaste" @input="overflow=''"
    @submit.prevent="emit('save')"
    @keydown.ctrl.s.prevent.stop="shortcut"
    @keydown.ctrl.enter.prevent.stop="shortcut"
  >
    <div class="sheet-scroll">
      <div class="review-fields">
        <label class="sheet-title"
          >{{ year ? '年度' : '月度' }}标题
          <small v-if="title.length>=96" class="limit">{{title.length}} / 120</small><input
            v-model="title"
            maxlength="120"
            :disabled="busy"
            :placeholder="year ? '这一年的章节名' : '用一句话概括这个月'"
          />
        </label>
        <label class="manuscript"
          >回顾正文
          <small v-if="summary.length>=8000" class="limit">{{summary.length}} / 10000</small><textarea
            v-model="summary"
            maxlength="10000"
            rows="4"
            :disabled="busy"
            :placeholder="year ? '这一年，有哪些事想留下？' : '这个月，有哪些事想留下？'"
          ></textarea>
        </label>
        <CoverPicker
          :label="year ? '年度封面' : '月度封面'"
          v-model="cover"
          :disabled="busy"
          @uploading="emit('uploading', $event)"
        />
      </div>
      <slot />
    </div>
    <footer>
      <button type="button" class="proof" aria-haspopup="dialog" @click="preview = true">
        <View />长卷预览
      </button>
      <slot name="tools" />
      <span class="spacer" />
      <span v-if="issue || overflow" role="alert">{{ overflow || issue }}</span>
      <slot name="actions" />
    </footer>
    <AppDialog
      v-if="preview"
      :visible="preview"
      width="500px"
      title="长卷预览"
      @close="preview = false"
    >
      <TimelinePreview :edit="edit" />
    </AppDialog>
  </form>
</template>

<style scoped>
.review-sheet {
  --gutter: clamp(16px, 2.2vw, 30px);
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-height: 0;
  color: var(--ink);
}
.sheet-scroll {
  overflow: auto;
  overscroll-behavior: contain;
  padding: 3px 5px;
}
.review-fields {
  display: grid;
  gap: clamp(12px, 2vh, 18px) var(--gutter);
  grid-template-columns: minmax(0, 1fr) clamp(200px, 31cqi, 266px);
  grid-template-rows: auto 1fr;
  align-items: stretch;
}
.review-fields label {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: var(--warm);
  font: var(--type-meta);
  letter-spacing: 0.09em;
}
.review-fields :is(input, textarea) {
  width: 100%;
  min-width: 0;
  border: none;
  padding: 2px 0 8px;
  font: 600 clamp(20px, 2.55cqi, 25px) / 1.45 var(--font-serif);
  background: transparent;
  color: var(--ink);
  border-bottom: 1px solid var(--line);
}
.review-fields textarea {
  flex: 1;
  min-height: clamp(135px, 23vh, 212px);
  resize: none;
  font: 400 clamp(15px, 1.8cqi, 17px) / 1.9 var(--font-sans);
  border-color: transparent;
}
.review-fields textarea::-webkit-scrollbar {
  width: 5px;
}
.review-fields textarea::-webkit-scrollbar-thumb {
  background: var(--line-strong);
}
.review-fields :is(input, textarea):focus-visible {
  outline: 0;
  border-color: var(--accent);
}
.review-cover-field {
  grid-area: 1 / 2 / 3 / 3;
  border-left: 1px solid var(--line);
  padding-left: var(--gutter);
}
footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: clamp(10px, 1.8vh, 16px) 5px 0;
  border-top: 1px solid var(--line);
  margin-top: clamp(10px, 1.8vh, 16px);
}
footer :slotted(button) {
  flex: none;
  min-height: 36px;
  padding: 6px 18px;
}
footer [role='alert'] {
  color: var(--danger);
  font: var(--type-meta);
  max-height: 4em;
  overflow: auto;
}
.proof {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  border: 0;
  background: none;
  color: var(--accent-deep);
  font: var(--type-meta);
  padding: 8px 0;
}
.spacer {
  flex: 1;
}
.proof:hover {
  text-decoration: underline;
}
.proof svg {
  width: 17px;
}
@container (max-width:550px) {
  .review-fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .review-cover-field {
    grid-area: auto;
    border: none;
    padding: 0;
    max-width: 225px;
  }
}
</style>
