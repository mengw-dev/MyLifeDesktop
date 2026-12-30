<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ArrowLeftToLine,
  ArrowRightToLine,
  RefreshCw,
  Trash2,
} from 'lucide-vue-next';

const props = defineProps({
  photos: Array,
  index: Number,
  urls: Object,
  busy: Boolean,
  canRemove: Boolean,
});
const emit = defineEmits(['select', 'back', 'move', 'replace', 'remove', 'caption']);
const photo = computed(() => props.photos[props.index]);
const confirming = ref(false);
const keep = ref();
const caption = ref();
const remove = ref();
const text = computed({ get: () => photo.value.caption || '', set: (value) => emit('caption', value) });
onMounted(() => caption.value?.focus());
watch(photo, () => {
  confirming.value = false;
});
async function confirmRemoval() {
  confirming.value = true;
  await nextTick();
  keep.value?.focus();
}
async function cancelRemoval() {
  confirming.value = false;
  await nextTick();
  remove.value?.focus();
}
function back() {
  if (confirming.value) cancelRemoval();
  else emit('back');
}
defineExpose({ back });
</script>

<template>
  <div class="quick-photo" @keydown.esc.stop.prevent="!$event.isComposing && back()">
    <div class="quick-bar">
      <button type="button" aria-label="返回随手记" @click="back"><ArrowLeft />照片</button>
      <span role="status">{{ index + 1 }} / {{ photos.length }}</span>
      <button type="button" class="finish-photo" @click="back">
        {{ confirming ? '取消' : '完成' }}
      </button>
    </div>
    <div class="frame">
      <button
        type="button"
        :disabled="index === 0 || confirming || busy"
        aria-label="上一张"
        @click="$emit('select', index - 1)"
      >
        <ChevronLeft />
      </button>
      <img :src="urls[photo.id]" :alt="photo.caption || photo.name" draggable="false" />
      <button
        type="button"
        :disabled="index === photos.length - 1 || confirming || busy"
        aria-label="下一张"
        @click="$emit('select', index + 1)"
      >
        <ChevronRight />
      </button>
    </div>
    <div v-if="confirming" class="remove-question" role="group" aria-label="移除照片">
      <span>{{
        canRemove ? '从这篇随手记移除这张照片？' : '这是唯一的内容。请先写下文字或添加其他照片。'
      }}</span>
      <button ref="keep" type="button" @click="cancelRemoval">{{ canRemove ? '保留' : '返回' }}</button>
      <button
        v-if="canRemove"
        type="button"
        class="remove"
        :disabled="busy"
        @click="$emit('remove', index)"
      >
        移除
      </button>
    </div>
    <template v-else>
      <label class="caption">
        <span>题记</span>
        <input
          ref="caption"
          v-model="text"
          aria-label="照片题记"
          :disabled="busy"
          maxlength="500"
          placeholder="给照片写一句话"
          @keydown.enter.prevent="!$event.isComposing && $emit('back')"
        />
        <small v-if="text.length >= 450">{{ text.length }}/500</small>
      </label>
      <div class="tools" role="group" aria-label="照片操作">
        <button type="button" :disabled="!index || busy" @click="$emit('move', index, -1)">
          <ArrowLeftToLine />前移
        </button>
        <button
          type="button"
          :disabled="index === photos.length - 1 || busy"
          @click="$emit('move', index, 1)"
        >
          <ArrowRightToLine />后移
        </button>
        <button type="button" :disabled="busy" @click="$emit('replace', index)">
          <RefreshCw />{{ busy ? '处理中' : '替换' }}
        </button>
        <button ref="remove" type="button" class="remove" :disabled="busy" @click="confirmRemoval">
          <Trash2 />移除
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.quick-photo {
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  gap: 8px;
  padding-bottom: 8px;
}
.quick-bar span {
  color: var(--dim);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.quick-photo .finish-photo {
  color: var(--accent);
}
.frame {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 34px;
  grid-template-rows: minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  min-height: 0;
  background: var(--wash);
  border-radius: 12px;
}
.frame img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.frame button {
  padding: 0;
  min-height: 36px;
  color: var(--accent);
}
.caption,
.tools,
.remove-question {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dim);
  font-size: 13px;
}
.caption {
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--bg);
  gap: 12px;
}
.caption:focus-within {
  border-color: var(--accent);
}
.quick-photo .caption input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0;
  background: none;
  border: none;
  outline: 0;
  box-shadow: none;
  font-size: 14px;
  color: var(--ink);
}
.tools {
  justify-content: space-between;
}
.tools button,
.remove-question button {
  min-height: 32px;
  padding: 4px 9px;
  font: inherit;
}
.tools button svg {
  width: 15px;
}
.quick-photo .remove {
  color: var(--danger, #a94b36);
}
.remove-question {
  min-height: 62px;
  color: var(--ink);
}
.remove-question span {
  margin-right: auto;
}
.remove-question button {
  background: var(--wash);
}
@media (max-height: 310px) {
  .quick-photo {
    gap: 4px;
    padding-bottom: 3px;
  }
  .quick-photo .caption input {
    height: 31px;
  }
  .tools button {
    min-height: 29px;
    padding-block: 2px;
  }
}
</style>
