<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { ChevronDown } from 'lucide-vue-next';

const props = defineProps<{ text: string }>();
const paragraph = ref<HTMLElement>();
const expanded = ref(false);
const long = ref(false);
function measure() {
  const el = paragraph.value;
  if (el && !expanded.value) long.value = el.scrollHeight > el.clientHeight + 1;
}
const observer = new ResizeObserver(measure);
onMounted(() => {
  if (paragraph.value) observer.observe(paragraph.value);
});
onBeforeUnmount(() => observer.disconnect());
watch(
  () => props.text,
  () => {
    expanded.value = false;
  },
);
watch([() => props.text, expanded], measure, { flush: 'post' });
</script>

<template>
  <p ref="paragraph" :class="{ folded: !expanded }">{{ text }}</p>
  <button v-if="long" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
    {{ expanded ? '收起介绍' : '展开介绍' }}<ChevronDown :size="15" aria-hidden="true" />
  </button>
</template>

<style scoped>
p {
  white-space: pre-wrap;
  color: var(--ink-2);
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.folded {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}
button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  padding: 6px 0;
  background: none;
  color: var(--accent-deep);
  font: var(--type-meta);
}
button:hover {
  text-decoration: underline;
}
button[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
</style>
