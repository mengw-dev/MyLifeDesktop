<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { History, PenLine, BookOpen, ArrowRight } from 'lucide-vue-next';
import { catalog } from '@/local/catalog';
import AppDialog from '@/shared/components/AppDialog.vue';
import { confirmChange } from '@/shared/composables/confirmChange';

type SavedText = { at: number; entry: { title?: string; text: string } };
const props = defineProps<{ id: string; title: string; content: string; changed: boolean }>();
const emit = defineEmits<{ close: []; apply: [title: string, content: string] }>();
const versions = ref<SavedText[]>([]);
const selected = ref(0);
const loading = ref(true);
const failed = ref(false);
const current = computed(() => versions.value[selected.value]);
const title = computed(() => (current.value ? (current.value.entry.title ?? '') : props.title));
const body = computed(() => (current.value ? current.value.entry.text : props.content));
const same = computed(() => title.value === props.title && body.value === props.content);
const count = computed(() => Array.from(body.value.replace(/\s/g, '')).length);
const stamp = (at: number) =>
  new Date(at).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const item = catalog().entries.get(props.id);
    if (!item) throw Error();
    versions.value = await window.journal.invoke('history', item.id);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function apply() {
  if (same.value || !current.value) return;
  if (props.changed) {
    try {
      await confirmChange(
        '编辑器里尚未保存的标题和正文会被替换。日期、照片和标签都会保留。',
        '替换正在写的文字？',
        {
          type: 'warning',
          cancelButtonText: '保留当前文字',
          confirmButtonText: '替换文字',
          confirmButtonClass: 'danger-confirm',
        },
      );
    } catch {
      return;
    }
  }
  emit('apply', title.value, body.value);
}
</script>

<template>
  <AppDialog
    visible
    title="历史文字"
    :icon="History"
    :width="versions.length ? '870px' : '460px'"
    @close="emit('close')"
  >
    <div v-if="loading || failed || !versions.length" class="history-state" role="status">
      <BookOpen :size="34" aria-hidden="true" />
      <span v-if="loading">正在读取历史文字…</span>
      <template v-else-if="failed">
        <strong>未能读取历史文字</strong>
        <button class="quiet-button" type="button" @click="load">重新读取</button>
      </template>
      <template v-else>
        <strong>还没有更早的版本</strong>
        <span>修改这篇日记并保存后，可以在这里回看之前的文字。</span>
      </template>
    </div>
    <div v-else class="history-pages">
      <div class="versions" role="group" aria-label="文字版本">
        <button type="button" :aria-pressed="selected === -1" @click="selected = -1">
          <PenLine :size="15" aria-hidden="true" />当前文字
        </button>
        <small>历史版本 · {{ versions.length }}</small>
        <button
          v-for="(v, index) in versions"
          :key="index"
          type="button"
          :aria-pressed="selected === index"
          @click="selected = index"
        >
          <time>{{ stamp(v.at) }}</time>
          <span>{{ v.entry.title || v.entry.text || '无标题' }}</span>
        </button>
      </div>
      <article :key="selected" tabindex="0" aria-label="文字预览">
        <header>
          <span>{{ current ? stamp(current.at) : '当前文字' }}</span
          ><span>{{ count }} 字</span>
        </header>
        <h3>{{ title || '无标题' }}</h3>
        <p v-if="body">{{ body }}</p>
        <small v-else>这一版没有正文。</small>
      </article>
    </div>
    <template #footer>
      <span v-if="versions.length" class="scope" role="status">{{
        !current
          ? '正在查看编辑器中的文字'
          : same
            ? '与当前标题和正文相同'
            : '仅替换标题和正文，保存日记后生效。'
      }}</span>
      <button class="quiet-button" type="button" @click="emit('close')">关闭</button>
      <button
        v-if="versions.length"
        class="primary-link apply"
        type="button"
        :disabled="same"
        @click="apply"
      >
        放入编辑器<ArrowRight :size="16" aria-hidden="true" />
      </button>
    </template>
  </AppDialog>
</template>

<style scoped>
.history-state {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 20px 15px;
  text-align: center;
  color: var(--muted);
  line-height: 1.8;
}
.history-state svg {
  color: var(--warm);
}
.history-state strong {
  font: var(--type-subtitle);
  color: var(--ink);
}
.history-pages {
  display: grid;
  grid-template-columns: clamp(174px, 27%, 220px) minmax(0, 1fr);
  height: clamp(156px, calc(var(--page-height) - 238px), 426px);
  gap: 16px;
}
.versions,
article {
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  overscroll-behavior: contain;
}
.versions {
  padding: 3px 5px 3px 3px;
  font: var(--type-meta);
}
.versions button {
  display: block;
  text-align: left;
  padding: 10px 12px;
  width: 100%;
  margin-bottom: 4px;
  border-radius: 12px;
  border: 1px solid transparent;
  color: var(--ink-2);
  background: none;
  cursor: pointer;
}
.versions button:first-child,
.apply {
  display: flex;
  align-items: center;
  gap: 8px;
}
.versions button:hover {
  background: var(--bg-soft);
}
.versions button[aria-pressed='true'] {
  border-color: var(--accent);
  color: var(--accent-deep);
  background: var(--accent-soft);
}
.versions span {
  display: block;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 4px;
}
time,
header {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
}
small {
  font: var(--type-meta);
  color: var(--muted);
}
.versions small {
  display: block;
  padding: 14px 12px 8px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
}
article {
  padding: clamp(16px, 2.3vw, 28px);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  overflow-wrap: anywhere;
  user-select: text;
}
header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-between;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  padding-bottom: 12px;
}
h3 {
  font: 600 clamp(18px, 2vw, 24px) / 1.5 var(--font-serif);
  color: var(--ink);
  margin: 16px 0 10px;
}
p {
  white-space: pre-wrap;
  font: var(--type-reading);
  margin: 0;
  color: var(--ink-2);
}
.scope {
  font: var(--type-meta);
  color: var(--muted);
  text-align: left;
  flex: 1;
  min-width: 130px;
}
@media (max-width: 700px) {
  .history-pages {
    gap: 8px;
  }
  .scope {
    font-size: 12px;
  }
}
</style>
