<script setup>
import { watch, ref, onBeforeUnmount, onMounted } from 'vue';
const props = defineProps({ photo: Object, full: Boolean, lazy: Boolean });
const source = ref(''),
  broken = ref(false);
const node = ref(),
  visible = ref(!props.lazy);
let observer;
onMounted(() => {
  if (!props.lazy) return;
  observer = new IntersectionObserver(([e]) => (visible.value = e.isIntersecting), {
    rootMargin: '320px',
  });
  observer.observe(node.value);
});
let seq = 0;
function clear() {
  if (source.value) URL.revokeObjectURL(source.value);
  source.value = '';
}
watch(
  () => [visible.value && props.photo?.id, props.full],
  async ([id, full]) => {
    const token = ++seq;
    clear();
    broken.value = false;
    if (!id) return;
    try {
      const raw = await window.journal.invoke('img', { id, full });
      if (!raw) throw Error();
      if (token === seq)
        source.value = URL.createObjectURL(
          new Blob([raw], { type: full ? 'image/' + props.photo.ext : 'image/webp' }),
        );
    } catch {
      if (token === seq) broken.value = true;
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  observer?.disconnect();
  seq++;
  clear();
});
</script>
<template>
  <span v-if="broken" class="broken">原图未找到</span
  ><img
    v-else
    ref="node"
    :class="{ pending: !source }"
    :src="source || undefined"
    :alt="photo.caption || photo.name"
    draggable="false"
    @error="broken = true"
  />
</template>
