<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { Eye, EyeOff } from 'lucide-vue-next';
defineOptions({ inheritAttrs: false });
const value = defineModel();
const visible = ref(false),
  input = ref();
watch(value, (v) => {
  if (!v) visible.value = false;
});
defineExpose({ focus: () => input.value?.focus() });
function toggle() {
  const el = input.value,
    start = el.selectionStart,
    end = el.selectionEnd;
  visible.value = !visible.value;
  el.focus();
  el.setSelectionRange(start, end);
}
function leave(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) visible.value = false;
}
onMounted(() => window.addEventListener('blur', hide));
onUnmounted(() => window.removeEventListener('blur', hide));
function hide() {
  visible.value = false;
}
</script>
<template>
  <div class="secret-field" @focusout="leave" @keydown.esc="hide">
    <input ref="input" v-bind="$attrs" :type="visible ? 'text' : 'password'" v-model="value" />
    <button
      type="button"
      class="reveal"
      :aria-label="visible ? '隐藏密码' : '显示密码'"
      :aria-pressed="visible"
      @mousedown.prevent
      @click="toggle"
    >
      <component :is="visible ? EyeOff : Eye" :size="17" />
    </button>
  </div>
</template>
<style scoped>
.secret-field {
  position: relative;
  width: 100%;
  margin-bottom: 8px;
}
#app .secret-field input {
  width: 100%;
  margin: 0;
  padding-right: 44px;
}
#app .secret-field .reveal {
  position: absolute;
  inset: 50% 4px auto auto;
  transform: translateY(-50%);
  width: 36px;
  height: 34px;
  min-height: 0;
  margin: 0;
  padding: 0;
  display: grid;
  place-items: center;
  color: var(--dim);
  background: transparent;
  border: 0;
  box-shadow: none;
}
#app .secret-field .reveal:hover {
  color: var(--ink);
  background: var(--line);
}
</style>
