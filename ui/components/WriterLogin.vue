<script setup>
import PasswordField from './PasswordField.vue'
import { ref, computed, onUnmounted, watch, nextTick } from 'vue';
import { BookOpen, Feather } from 'lucide-vue-next';
import { invoke, errorText } from '../common';
const props = defineProps({ status: Object });
const emit = defineEmits(['open', 'status']);
const mode = ref('login'),
  pass = ref(''),
  again = ref(''),
  error = ref(''),
  busy = ref(false);
const now = ref(Date.now());
const ready = computed(() => props.status.resetAt && now.value >= props.status.resetAt);
const date = computed(() => new Date(props.status.resetAt).toLocaleString('zh-CN', { hour12: false }));
let timer;
watch(
  () => props.status.resetAt,
  (at) => {
    clearTimeout(timer);
    now.value = Date.now();
    if (at > now.value) timer = setTimeout(() => (now.value = Date.now()), at - now.value + 50);
  },
  { immediate: true },
);
onUnmounted(() => clearTimeout(timer));
const field = ref();
function show(value) {
  mode.value = value;
  error.value = pass.value = again.value = '';
  nextTick(() => field.value?.focus());
}
async function submit(read = false) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    if (!read && mode.value === 'request') {
      emit('status', await invoke('requestReset'));
      show('login');
      return;
    }
    const reset = !read && mode.value === 'reset';
    if (reset && pass.value !== again.value) throw Error('两次输入的密码不一致。');
    const result = read
      ? await invoke('readOnly')
      : reset
        ? await invoke('resetWriter', { pass: pass.value })
        : await invoke('unlock', { password: pass.value });
    emit('open', result);
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <form class="writer-login" @submit.prevent="submit()">
    <h2 id="dialog-title">
      {{
        mode === 'request'
          ? '申请重设编辑密码'
          : mode === 'reset'
            ? '设置新密码'
            : status.guest
              ? '登录编辑'
              : status.demo
                ? '体验年鉴'
                : '你的私人年鉴'
      }}
    </h2>
    <template v-if="mode === 'request'">
      <p>确认后，等满 24 小时就能设置新密码。期间可以直接阅读，也能用原密码登录并取消申请。</p>
      <button class="primary" :disabled="busy">开始等待 24 小时</button>
    </template>
    <template v-else>
      <p v-if="mode === 'login' && status.samplePassword" class="sample-hint">
        默认编辑密码 <strong>{{ status.samplePassword }}</strong>
      </p>
      <p v-if="status.resetAt && mode === 'login'" role="status">
        {{ ready ? '等待已结束，可以设置新密码。' : date + ' 后可设置新密码，原密码仍可使用。' }}
      </p>
      <template v-if="!status.readonly">
        <PasswordField
          ref="field"
          autofocus
          v-model="pass"
          maxlength="256"
          :aria-label="mode === 'reset' ? '新密码' : '编辑密码'"
          :placeholder="mode === 'reset' ? '新密码' : '输入编辑密码'"
          :autocomplete="mode === 'reset' ? 'new-password' : 'current-password'"
        />
        <PasswordField
          v-if="mode === 'reset'"
          v-model="again"
          maxlength="256"
          aria-label="再次输入新密码"
          placeholder="再次输入新密码"
          autocomplete="new-password"
        />
        <button class="primary" :disabled="busy">
          <Feather :size="16" />{{ mode === 'reset' ? '保存并登录' : '登录编辑' }}
        </button>
      </template>
      <p v-else>这份文件目前只能阅读。</p>
      <button
        v-if="!status.guest"
        class="outline read-only"
        type="button"
        :disabled="busy"
        @click="submit(true)"
      >
        <BookOpen :size="16" />直接阅读
      </button>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="mode !== 'login'" type="button" :disabled="busy" @click="show('login')">
      返回登录
    </button>
    <button
      v-else-if="!status.readonly && (!status.resetAt || ready)"
      class="forgot"
      type="button"
      :disabled="busy"
      @click="show(ready ? 'reset' : 'request')"
    >
      {{ ready ? '设置新密码' : '忘记密码？' }}
    </button>
  </form>
</template>
<style scoped>
.writer-login button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 10px;
}
.writer-login input[type='password'] {
  margin-bottom: 3px;
}
.writer-login .sample-hint {
  font-size: 14px;
  letter-spacing: 0.04em;
}
.sample-hint strong {
  color: var(--ink);
  font-weight: 600;
  letter-spacing: 0.09em;
  user-select: text;
}
.writer-login .forgot {
  color: var(--dim);
  font-size: 13px;
  min-height: 30px;
  margin-top: 12px;
}
.writer-login [role='alert'] {
  color: var(--ink);
  font-size: 14px;
}
</style>
