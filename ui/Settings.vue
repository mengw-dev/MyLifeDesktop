<script setup>
import PasswordField from './components/PasswordField.vue';
import { ref, reactive, computed, watch } from 'vue';
import {
  X,
  ShieldCheck,
  FolderOpen,
  Check,
  ChevronRight,
  Trash2,
  Archive,
  RotateCcw,
  FileOutput,
  BookOpen,
  LockKeyhole,
  Monitor,
  Folder,
  Keyboard,
} from 'lucide-vue-next';
import { invoke, errorText, background } from './common';
const props = defineProps({ settings: Object, status: Object, initial: String, night: Boolean });
const emit = defineEmits(['close', 'save', 'lock', 'restore', 'status', 'trash', 'notify', 'export']);
const s = reactive({ ...props.settings });
const fileName = computed(() => props.status.location?.split(/[\\/]/).pop());
const confirmOff = ref(false);
const advanced = ref(false);
const legacy = computed(() => props.status.encrypted || advanced.value);
function setWriter(disable = false) {
  run(async () => {
    if (!disable) validatePassword();
    const result = await invoke('writer', { current: current.value, pass: password.value, disable });
    emit('status', result);
    emit('notify', disable ? '已关闭编辑密码' : '编辑密码已保存，下次打开时生效。');
    emit('close');
  });
}
const tab = ref(props.initial || '隐私');
const tabs = { 隐私: LockKeyhole, 资料: Folder, 桌面: Monitor };
const shortcuts = [
  ['Ctrl+N', '写今天'],
  ['Ctrl+F', '查找'],
  ['Ctrl+G', '打开日期'],
  ['Alt+←', '返回'],
  ['Ctrl+S', '保存日记'],
  ['Ctrl+Enter', '完成书写'],
  ['Ctrl+,', '打开设置'],
  ['Ctrl+L', '退出编辑或锁定'],
];
const password = ref(''),
  again = ref(''),
  current = ref(''),
  code = ref(''),
  ack = ref(false),
  busy = ref(false),
  error = ref(''),
  message = ref('');
watch([password, again, current], () => {
  error.value = '';
  ack.value = false;
});
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = message.value = '';
  try {
    await fn();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
function validatePassword() {
  if (props.status.protected && !current.value) throw Error('请先输入当前密码。');
  if (!password.value.trim()) throw Error('请输入新密码，不能只填空格。');
  if (password.value !== again.value) throw Error('两次输入的新密码不一致，请重新核对。');
}
function cancelReset() {
  run(async () => {
    emit('status', await invoke('cancelReset'));
    message.value = '已取消重设，原密码不变。';
  });
}
function createKey() {
  run(async () => {
    validatePassword();
    code.value = await invoke('code');
  });
}
function security(disable = false) {
  run(async () => {
    if (!disable) validatePassword();
    if (!disable && (!code.value || !ack.value)) throw Error('请确认两次密码相同，并单独保存备用码。');
    const result = await invoke('password', {
      current: current.value,
      pass: disable ? '' : password.value,
      code: code.value,
    });
    emit('status', result);
    emit('notify', disable ? '已关闭密码保护' : '密码已更新，请妥善保管备用码。');
    emit('close');
  });
}
</script>
<template>
  <div class="veil" @click.self="!busy && !password && !current && !code && emit('close')">
    <section
      class="panel settings"
      role="dialog"
      aria-modal="true"
      aria-label="本机设置"
      :aria-busy="busy"
    >
      <div
        class="formLandscape"
        :style="{ backgroundImage: 'url(' + background(4, night, s.scene) + ')' }"
      ></div>
      <div class="flex settings-heading">
        <h2>本机设置</h2>
        <button class="push" aria-label="关闭设置" @click="emit('close')" :disabled="busy">
          <X />
        </button>
      </div>
      <nav class="settingtabs flex" aria-label="本机设置分类">
        <button
          v-for="(icon, t) in tabs"
          :key="t"
          :disabled="busy"
          :aria-pressed="tab === t"
          @click="
            tab = t;
            confirmOff = false;
            error = message = '';
          "
        >
          <component :is="icon" aria-hidden="true" />{{ t }}
        </button>
      </nav>
      <div :key="tab" class="settings-content" tabindex="0" :aria-label="tab + '设置'" role="region">
        <section v-if="tab === '隐私'" class="privacy-tools">
          <div v-if="!status.protected" class="password-modes" role="group" aria-label="密码保护范围">
            <button class="outline" :aria-pressed="!advanced" @click="advanced = false">
              只限制编辑
            </button>
            <button class="outline" :aria-pressed="advanced" @click="advanced = true">
              阅读也需密码
            </button>
          </div>
          <p v-if="legacy">打开年鉴需要密码。请另存备用码，忘记密码时可用它找回。</p>
          <template v-else>
            <h3>{{ status.writeGate ? '更改编辑密码' : '设置编辑密码' }}</h3>
            <p>
              任何人都能阅读这本年鉴，也能申请在 24
              小时后重设密码。登录一次就能一直写，直到退出编辑或完全关闭程序。
            </p>
            <button v-if="status.resetAt" class="outline" :disabled="busy" @click="cancelReset">
              取消重设申请
            </button>
          </template>
          <template v-if="status.protected">
            <label v-if="legacy"
              >闲置后锁定<select v-model.number="s.idle">
                <option :value="0">不自动锁定</option>
                <option v-for="n in [1, 5, 15, 30, 60]" :value="n">{{ n }} 分钟</option>
              </select></label
            >
            <PasswordField
              v-model="current"
              :disabled="busy"
              autocomplete="off"
              placeholder="当前密码"
              aria-label="当前密码"
              @input="confirmOff = false"
            />
            <button class="disable-protection" v-if="current && !confirmOff" @click="confirmOff = true">
              关闭密码保护…
            </button>
            <div v-if="confirmOff" class="remove-protection">
              <p v-if="!legacy">关闭后，任何人都能直接修改这本年鉴。</p>
              <p v-else>关闭后，拿到这份年鉴的人可直接打开。旧备份仍需原密码或原备用码。</p>
              <button class="outline" @click="confirmOff = false" :disabled="busy">保留密码</button>
              <button
                class="disable-protection"
                @click="legacy ? security(true) : setWriter(true)"
                :disabled="busy || status.readonly"
              >
                确认关闭密码保护
              </button>
            </div>
          </template>
          <PasswordField
            v-model="password"
            :disabled="busy"
            autocomplete="new-password"
            aria-label="新密码"
            placeholder="新密码"
          />
          <PasswordField
            v-model="again"
            :disabled="busy"
            autocomplete="new-password"
            aria-label="再次输入新密码"
            placeholder="再次输入新密码"
          />
          <button
            v-if="!legacy"
            class="primary password-save"
            @click="setWriter()"
            :disabled="busy || status.readonly"
          >
            保存编辑密码
          </button>
          <template v-else>
            <p>
              设置或更改密码后，旧备份、恢复点和普通导出的保护状态不会改变。请另行保管旧副本。若密码和备用码一起遗失，将无法找回。
            </p>
            <button
              v-if="!code"
              class="outline code-button"
              @click="createKey"
              :disabled="busy || status.readonly"
            >
              生成离线备用码
            </button>
            <template v-else
              ><code>{{ code }}</code
              ><label>已将备用码和资料分开保存<input type="checkbox" v-model="ack" /></label>
              <button
                class="primary password-save"
                @click="security()"
                :disabled="!ack || busy || status.readonly"
              >
                {{ busy ? '正在处理，请不要关闭…' : '设置年鉴密码' }}
              </button></template
            >
          </template>
        </section>
        <section v-if="tab === '资料'" class="vault-tools">
          <div class="vault-path">
            <BookOpen />
            <details>
              <summary :title="status.location">{{ fileName }} <small>位置</small></summary>
              <p class="pathtext">{{ status.location }}</p>
            </details>
            <button
              class="outline"
              aria-label="打开年鉴资料目录"
              title="打开年鉴资料目录"
              @click="invoke('folder')"
            >
              <FolderOpen />打开目录
            </button>
          </div>
          <h3>整理与检查</h3>
          <button :disabled="busy" class="rowitem" @click="emit('trash')">
            <Trash2 />最近删除<small>保留 30 天</small><ChevronRight />
          </button>
          <button
            :disabled="busy"
            class="rowitem"
            @click="
              run(async () => {
                const c = await invoke('check');
                message = '已核对 ' + c.entries + ' 篇记录和 ' + c.photos + ' 张原图。';
              })
            "
          >
            <ShieldCheck />核对记录与原图<ChevronRight />
          </button>
          <h3>备份与迁移</h3>
          <button
            :disabled="busy"
            class="rowitem"
            @click="
              run(async () => {
                const p = await invoke('backup');
                if (p) message = '完整备份已生成　' + p;
              })
            "
          >
            <Archive />整本备份<small>含历史和最近删除</small><ChevronRight />
          </button>
          <button :disabled="busy" class="rowitem" @click="emit('restore')">
            <RotateCcw />打开以前存的副本<ChevronRight />
          </button>
          <button :disabled="busy" class="rowitem" @click="emit('export')">
            <FileOutput />导出普通文件<small>可独立阅读</small><ChevronRight />
          </button>
          <p>
            每天首次保存记录时生成恢复点，最多保留 7
            份。建议另存整本备份到其他磁盘。移动程序或资料前请完全退出。
          </p>
        </section>
        <section v-if="tab === '桌面'" class="desktop-tools">
          <label class="switch-row">
            关闭主窗口时继续在托盘运行
            <input type="checkbox" role="switch" v-model="s.tray" />
          </label>
          <label class="switch-row">
            启用全局随手记快捷键
            <input type="checkbox" role="switch" v-model="s.hotkey" />
          </label>
          <label v-if="s.hotkey" class="hotkey-choice">
            预设组合键
            <select v-model="s.hotkeyName">
              <option>Ctrl+Shift+J</option>
              <option>Ctrl+Alt+M</option>
              <option>Alt+Shift+N</option>
            </select>
          </label>
          <p>
            {{
              s.hotkey
                ? '程序运行且年鉴已解锁时，可在其他窗口唤起随手记。'
                : '开启后可以选择组合键，在其他窗口也能打开随手记。'
            }}完全退出后不驻留后台。
          </p>
          <h3><Keyboard aria-hidden="true" />常用快捷键</h3>
          <dl class="shortcuts">
            <div v-for="[keys, action] in shortcuts" :key="keys">
              <dt>{{ action }}</dt>
              <dd>
                <kbd>{{ keys }}</kbd>
              </dd>
            </div>
          </dl>
        </section>
      </div>
      <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
      <p v-if="message" class="feedback" role="status">{{ message }}</p>
      <p v-if="busy" class="feedback" role="status">正在处理，请稍候…</p>
      <div
        class="flex settingsAction"
        v-if="tab === '桌面' || (tab === '隐私' && status.protected && s.idle !== settings.idle)"
      >
        <button
          class="primary push"
          :disabled="busy || status.readonly"
          @click="emit('save', { ...s })"
        >
          <Check />{{ tab === '隐私' ? '保存闲置设置' : '保存偏好' }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
#app .panel.settings {
  display: flex;
  flex-direction: column;
  width: min(608px, 94vw);
  padding: 22px 28px;
  overflow: hidden;
}
.settings-heading,
.settingtabs,
.settingsAction {
  flex: none;
}
.settings-heading button {
  width: 36px;
  height: 36px;
  border: 1px solid var(--line);
  background: var(--paper);
  border-radius: 50%;
}
#app .settingtabs {
  margin: 14px 0 16px;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--line);
  background: var(--wash);
  border-radius: 13px;
}
#app .settingtabs button {
  border: 0;
  border-radius: 9px;
  min-height: 37px;
  padding: 6px;
  font-size: 14px;
}
#app .settingtabs button[aria-pressed='true'] {
  color: var(--invert);
  background: var(--accent);
}
#app .settingtabs button:not([aria-pressed='true']):hover {
  background: var(--paper);
}
.settings-content {
  min-height: 0;
  margin: 0 -12px 0 -5px;
  padding: 4px 12px 4px 5px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-color: var(--line-strong) transparent;
  scroll-padding-block: 10px;
}
.settings-content:focus-visible {
  outline: 1px solid var(--line-strong);
  outline-offset: 1px;
  border-radius: 10px;
}
#app .settingsAction {
  position: static;
  margin: 15px 0 0;
  padding: 14px 0 0;
  background: none;
}
#app .password-save,
#app .code-button {
  display: flex;
  margin: 14px 0 0 auto;
}
#app .disable-protection {
  color: var(--danger);
  margin-bottom: 8px;
}
#app .remove-protection {
  border: 1px solid var(--danger);
  padding: 8px 14px;
  margin: 8px 0 14px;
  border-radius: 10px;
}
#app .remove-protection p {
  margin: 2px 0 8px;
  color: var(--ink);
}
#app .remove-protection button {
  margin: 0 8px 0 0;
}
#app .feedback {
  flex: none;
  margin: 10px 0 0;
  border-top: 1px solid var(--line);
  padding-top: 10px;
  max-height: 18vh;
  overflow: auto;
  user-select: text;
}
#app .feedback.error {
  color: var(--danger);
}
#app .desktop-tools label {
  cursor: pointer;
  min-height: 44px;
  margin: 0;
  border-bottom: 1px solid var(--line);
}
#app .desktop-tools p {
  font-size: 13px;
  margin: 10px 0 18px;
}
#app .desktop-tools .hotkey-choice {
  padding: 8px 0;
}
#app .switch-row input {
  appearance: none;
  margin: 0;
  width: 36px;
  height: 21px;
  padding: 3px;
  cursor: pointer;
  border-radius: 18px;
  background: var(--dim);
}
.switch-row input::before {
  content: '';
  display: block;
  height: 15px;
  width: 15px;
  border-radius: 50%;
  background: var(--paper);
}
#app .switch-row input:checked {
  background: var(--accent);
}
.switch-row input:checked::before {
  transform: translateX(15px);
}
.desktop-tools h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font: 600 14px var(--font-sans);
}
.shortcuts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 32px;
  margin: 14px 0 0;
}
.shortcuts div {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--dim);
}
.shortcuts dd {
  margin: 0;
}
.shortcuts kbd {
  display: block;
  border: 1px solid var(--line);
  border-bottom-width: 2px;
  border-radius: 6px;
  background: var(--bg);
  padding: 1px 7px;
  color: var(--ink);
  font: 500 12px/1.65 var(--font-sans);
}
@media (max-height: 620px) {
  #app .panel.settings {
    padding: 14px 24px;
  }
  #app .settingtabs {
    margin: 8px 0;
  }
  #app .settingsAction {
    margin-top: 8px;
    padding-top: 8px;
  }
  #app .desktop-tools label {
    min-height: 38px;
  }
  #app .desktop-tools p,
  #app .privacy-tools p {
    margin: 8px 0;
  }
  #app .vault-path {
    padding: 6px 12px;
  }
  #app .vault-tools h3 {
    margin: 8px 0 2px;
  }
  #app .vault-tools button.rowitem {
    padding-block: 5px;
    min-height: 36px;
  }
  .shortcuts {
    margin-top: 9px;
    gap: 5px 28px;
  }
}
@media (forced-colors: active) {
  #app .switch-row input {
    appearance: auto;
  }
  .switch-row input::before {
    display: none;
  }
}
</style>
