<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { settings, vaultStatus } from '@/local/session'
import { saveBookText } from '@/local/changes'
import type { Cover } from '../api/yearbook.api'

const props = defineProps<{
  field: 'dedicationTitle' | 'dedication' | `year-${number}`
  fallback: string
  label: string
}>()
const emit = defineEmits<{ saved: [cover: Cover] }>()
const writable = computed(() => !vaultStatus().guest && !vaultStatus().readonly)
const value = computed(() => (props.field.startsWith('year-')
  ? settings().yearTitles?.[props.field] : settings()[props.field]) || '')
const editing = ref(false)
const control = ref<HTMLInputElement | HTMLTextAreaElement>()
const draft = ref('')
const multiline = computed(() => props.field === 'dedication')
let original = ''

async function begin() {
  if (!writable.value || editing.value) return
  original = value.value
  draft.value = original || props.fallback
  editing.value = true
  await nextTick()
  control.value?.focus({ preventScroll: true })
  control.value?.select()
}

async function commit() {
  if (!editing.value) return
  editing.value = false
  const text = draft.value.trim()
  const next = text === props.fallback ? '' : text
  if (next === original || !writable.value) return
  try {
    const cover = await saveBookText(props.field, original, next)
    emit('saved', cover)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '未能保存，请重试。')
    if (!editing.value) editing.value = true
  }
}

function keydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    editing.value = false
  } else if (event.key === 'Enter' && (!multiline.value || event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    control.value?.blur()
  }
}
</script>

<template>
  <span v-if="!writable">{{ value || fallback }}</span>
  <span v-else-if="!editing" role="button" tabindex="0" class="book-text"
    @pointerdown.stop @click.stop="begin" @keydown.enter.stop.prevent="begin" @keydown.space.stop.prevent="begin">{{ value || fallback }}</span>
  <textarea v-else-if="multiline" ref="control" v-model="draft" class="letter-input" :aria-label="label"
    rows="1" maxlength="500" @pointerdown.stop @keydown.stop="keydown" @blur="commit" />
  <input v-else ref="control" v-model="draft" class="letter-input" :aria-label="label"
    maxlength="48" @pointerdown.stop @keydown.stop="keydown" @blur="commit" />
</template>

<style scoped>
.book-text { cursor:text; }
.letter-input {
  display:block; field-sizing:content; margin:0; padding:0; width:100%; min-width:1em;
  color:inherit; font:inherit; letter-spacing:inherit; line-height:inherit;
  background:transparent; border:0; border-radius:0; outline:0; resize:none;
  caret-color:var(--accent-deep); overflow-wrap:anywhere;
}
input.letter-input { width:auto; max-width:100%; }
</style>
