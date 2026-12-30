<script setup lang="ts">
import { vaultStatus, preferences } from '@/local/session';
import { PenLine, Trash2 } from 'lucide-vue-next';
import { nextTick, ref, watch } from 'vue';
import { confirmChange } from '@/shared/composables/confirmChange';
import { useAuthStore } from '@/stores/auth';
import { useResource } from '@/shared/composables/useResource';
import { useUnsavedGuard } from '@/shared/composables/useUnsavedGuard';
import { todayKey } from '@/shared/utils/date';
import { yearbookApi } from '../api/yearbook.api';
import { elapsedDays } from '../reading';

const props = defineProps<{ id: string; date: string; disabled?: boolean }>();
const auth = useAuthStore();
const { data, loading, error, retry } = useResource(() => {
  void auth.generation;
  return yearbookApi.afterthoughts(props.id);
});
const text = ref(''),
  problem = ref('');
const draftKey = 'laterDraft.' + props.id;
watch(
  text,
  (value) => (value ? preferences.setItem(draftKey, value) : preferences.removeItem(draftKey)),
  { flush: 'sync' },
);
const field = ref<HTMLTextAreaElement>();
const editing = ref(false),
  busy = ref(false);
let attempt: { key: string; content: string } | undefined;
useUnsavedGuard(() => busy.value || !!text.value.trim(), '这段补写还没有保存到年鉴，确定离开吗？');

// 窗口和书页变窄时，把整张便笺带回阅读区。输入、滚动时不重新定位。
watch(
  field,
  (input, _, cleanup) => {
    const form = input?.form;
    if (!form) return;
    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        form?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
      );
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(form);
    const paper = form.closest('.day-scroll, .library-reading');
    if (paper) observer.observe(paper);
    window.addEventListener('resize', reveal);
    cleanup(() => {
      observer.disconnect();
      window.removeEventListener('resize', reveal);
      cancelAnimationFrame(frame);
    });
  },
  { flush: 'post' },
);

function shortcut(event: KeyboardEvent) {
  if (event.isComposing || !(event.ctrlKey || event.metaKey) || !['Enter', 's'].includes(event.key))
    return;
  event.preventDefault();
  event.stopPropagation();
  if (!event.repeat) void save();
}
defineExpose({ editing, busy });
async function begin() {
  text.value = preferences.getItem(draftKey) || '';
  editing.value = true;
  await nextTick();
  field.value?.focus();
}
function resetEditor() {
  text.value = problem.value = '';
  editing.value = false;
  attempt = undefined;
}
async function cancel() {
  if (busy.value) return;
  if (text.value.trim()) {
    try {
      await confirmChange('这次补写的草稿会被清除，原日记和已保存的补写都会保留。', '放弃这次补写？', {
        type: 'warning',
        confirmButtonText: '放弃补写',
        cancelButtonText: '继续写',
        confirmButtonClass: 'danger-confirm',
      });
    } catch {
      field.value?.focus();
      return;
    }
  }
  resetEditor();
}
async function save() {
  const content = text.value.trim();
  if (busy.value || !content) return;
  const generation = auth.generation;
  busy.value = true;
  problem.value = '';
  try {
    if (attempt?.content !== content) attempt = { key: crypto.randomUUID(), content };
    const result = await yearbookApi.append(props.id, attempt.key, content);
    if (generation !== auth.generation) return;
    data.value = result;
    resetEditor();
  } catch (cause) {
    problem.value = cause instanceof Error ? cause.message : '未能保存，请重试';
  } finally {
    busy.value = false;
  }
}
async function remove(id: string) {
  const generation = auth.generation;
  try {
    await confirmChange('只删除这段补写，原文会保留。删除后无法恢复。', '删除这段后来？', {
      type: 'warning',
      confirmButtonText: '删除补写',
      cancelButtonText: '保留',
      confirmButtonClass: 'danger-confirm',
    });
  } catch {
    return;
  }
  if (busy.value || generation !== auth.generation) return;
  busy.value = true;
  problem.value = '';
  try {
    await yearbookApi.remove(props.id, id);
    if (generation === auth.generation) data.value = data.value?.filter((row) => row.id !== id);
  } catch (cause) {
    problem.value = cause instanceof Error ? cause.message : '未能删除，请重试';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section
    v-if="!loading && (date <= todayKey() || data?.length || error)"
    class="afterthoughts"
    aria-label="后来"
  >
    <button v-if="error" class="quiet-button" @click="retry">重新读取后来</button>
    <article v-for="note in data" :key="note.id">
      <header>
        <strong>后来</strong><time>{{ note.writtenOn }}</time>
        <span v-if="elapsedDays(date, note.writtenOn)"
          >相隔 {{ elapsedDays(date, note.writtenOn) }} 天</span
        >
        <button
          v-if="!vaultStatus().guest && !editing"
          class="quiet-button remove"
          :disabled="busy || disabled"
          @click="remove(note.id)"
        >
          <Trash2 :size="14" aria-hidden="true" />删除
        </button>
      </header>
      <p>{{ note.content }}</p>
    </article>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <form v-if="editing" @submit.prevent="save" @keydown="shortcut">
      <header>
        <PenLine :size="16" aria-hidden="true" /><strong>写下「后来」</strong
        ><time>{{ todayKey() }}</time>
      </header>
      <textarea
        ref="field"
        v-model="text"
        aria-label="后来"
        rows="4"
        maxlength="2000"
        required
        :disabled="busy"
        placeholder="现在回头看，你想对那时的自己说什么？"
      />
      <footer>
        <span>{{ text.length }} / 2000</span><small>Ctrl + Enter 保存</small
        ><button class="quiet-button" type="button" :disabled="busy" @click="cancel">取消</button>
        <button class="primary-link" :disabled="busy || !text.trim()">保存后来</button>
      </footer>
    </form>
    <button
      v-else-if="!vaultStatus().guest && data && date <= todayKey()"
      class="quiet-button write"
      :disabled="busy || disabled"
      @click="begin"
    >
      <PenLine :size="15" aria-hidden="true" />{{
        preferences.getItem(draftKey) ? '继续写「后来」' : '写下「后来」'
      }}
    </button>
  </section>
</template>

<style scoped>
.afterthoughts {
  margin-top: 24px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  color: var(--ink-2);
}
article {
  margin: 4px 0 18px;
  padding-left: 16px;
  border-left: 2px solid var(--warm);
}
header,
footer {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font: var(--type-meta);
  color: var(--muted);
}
header strong {
  font: 600 18px var(--font-serif);
  color: var(--warm);
}
.remove,
.write {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.remove {
  margin-left: auto;
  min-height: 32px;
  padding: 4px 9px;
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}
.remove:hover {
  color: var(--danger);
}
p {
  margin: 6px 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: var(--type-reading);
}
form {
  container-type: inline-size;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid var(--line-strong);
  background: var(--sheet);
  scroll-margin-block: 8px;
}
form header {
  color: var(--warm);
  gap: 7px;
  margin-bottom: 10px;
}
form time {
  margin-left: auto;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
textarea {
  display: block;
  width: 100%;
  height: clamp(90px, 19vh, 170px);
  min-height: 82px;
  background: var(--bg-soft);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
  font: var(--type-reading);
  resize: vertical;
}
textarea:focus {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
footer {
  margin-top: 12px;
  justify-content: flex-end;
  gap: 8px;
}
footer span {
  margin-right: auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
footer small {
  font-size: 12px;
  margin-right: 8px;
}
@container (max-width:405px) {
  footer small {
    display: none;
  }
}
@container (max-width:294px) {
  footer button {
    padding-inline: 10px;
  }
}
@media (max-height: 580px) {
  form {
    padding: 10px 12px;
  }
  footer {
    margin-top: 8px;
  }
  textarea {
    height: 90px;
  }
}
.write {
  color: var(--accent-deep);
}
</style>
