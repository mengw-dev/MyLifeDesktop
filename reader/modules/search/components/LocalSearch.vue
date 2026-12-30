<script setup lang="ts">
import { Search, Close } from '@element-plus/icons-vue';
import { openFinder } from '../finder';

defineProps<{ scope: '记录' | '照片'; placeholder: string; applied: boolean }>();
const emit = defineEmits<{ submit: []; clear: [] }>();
const term = defineModel<string>({ required: true });
</script>

<template>
  <form
    class="local-search"
    role="search"
    :aria-label="'搜索' + scope"
    @submit.prevent="emit('submit')"
  >
    <button
      class="icon"
      type="submit"
      :aria-label="'搜索当前' + scope"
      :title="'搜索当前' + scope + '（回车）'"
    >
      <Search />
    </button>
    <input
      v-model="term"
      type="search"
      :aria-label="'搜索' + scope"
      :placeholder="placeholder"
      :maxlength="scope === '照片' ? 100 : 200"
      @keydown.esc.stop.prevent="!$event.isComposing && emit('clear')"
    />
    <button
      v-if="term || applied"
      class="icon clear"
      type="button"
      :aria-label="'结束' + scope + '搜索'"
      title="清除并返回原处"
      @click="emit('clear')"
    >
      <Close />
    </button>
    <button
      class="book"
      type="button"
      aria-haspopup="dialog"
      title="在全部日记、事件与照片中查找"
      @click="openFinder(term)"
    >
      搜全书
    </button>
  </form>
</template>

<style scoped>
.local-search {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 3px;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 2px 4px;
  background: color-mix(in srgb, var(--surface) 80%, transparent);
}
.local-search:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
}
input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: 400 14px/1.5 var(--font-sans);
  padding: 4px 0;
}
input:focus-visible {
  outline: none;
}
input::placeholder {
  color: var(--muted);
}
input::-webkit-search-cancel-button {
  display: none;
}
button {
  flex: none;
  display: grid;
  place-items: center;
  border: 0;
  background: none;
  border-radius: 8px;
  height: 32px;
  color: var(--ink-2);
}
button:hover {
  color: var(--accent-deep);
  background: var(--accent-soft);
}
.icon {
  width: 30px;
  padding: 5px;
}
.icon svg {
  width: 16px;
}
.clear svg {
  width: 13px;
}
.book {
  position: relative;
  font: var(--type-meta);
  padding: 0 10px;
  color: var(--accent-deep);
  margin-left: 4px;
  white-space: nowrap;
}
.book::before {
  content: '';
  position: absolute;
  left: -3px;
  top: 23%;
  bottom: 23%;
  border-left: 1px solid var(--line);
}
</style>
