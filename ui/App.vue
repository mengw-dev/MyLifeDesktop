<script setup>
import PasswordField from './components/PasswordField.vue'
import { computed, ref, shallowRef, onMounted, watch, nextTick } from 'vue';
import { BookOpen, X, LockKeyhole, FileOutput, Undo2, ArchiveRestore, FileText, AlertCircle } from 'lucide-vue-next';
import WriterLogin from './components/WriterLogin.vue';
import LakeScene from './components/LakeScene.vue';
import Editor from './Editor.vue';
import { bindVault, replaceLibrary, finishWrites, draftState } from '@/local/session';

import Settings from './Settings.vue';
import PhotoBatch from './PhotoBatch.vue';
import { useImports } from './importer';
import { quick, invoke, empty, errorText } from './common';
const shield = ref(false),
  bufferLocked = ref(false),
  bufferPass = ref(''),
  bufferError = ref('');
const view = ref('loading'),
  dialog = ref(''),
  status = ref({}),
  tip = ref(''),
  undoNotice = ref(false),
  problem = ref(''),
  locked = ref(false);
const items = ref([]),
  reviews = ref([]),
  prefs = ref({}),
  defaults = {
    size: 18,
    theme: 'auto',
    scene: 'steps',
    motion: true,
    weather: true,
    turns: true,
    reduce: false,
    idle: 5,
    hotkeyName: 'Ctrl+Shift+J',
    chapters: [],
  };
const darkOS = matchMedia('(prefers-color-scheme: dark)'),
  reducedOS = matchMedia('(prefers-reduced-motion: reduce)');
const sysDark = ref(darkOS.matches),
  sysReduce = ref(reducedOS.matches);
darkOS.onchange = (e) => (sysDark.value = e.matches);
reducedOS.onchange = (e) => (sysReduce.value = e.matches);
const readerDark = ref(null);
const dark = computed(
  () =>
    readerDark.value ??
    (prefs.value.theme === 'dark' || (prefs.value.theme !== 'light' && sysDark.value)),
);
const reduced = computed(() => sysReduce.value || prefs.value.reduce);
const live = computed(() =>
  items.value
    .filter((e) => !e.deleted)
    .sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created),
);
const editing = ref(),
  editor = ref(),
  busy = ref(false),
  upload = ref(),
  dragging = ref(false);
const importer = useImports(live, refresh, toast, () => prefs.value.loosePhotos || []);
const { list: imports, progress, waiting, session: batch } = importer;
const confirm = shallowRef(null);
const recovery = ref(false),
  key = ref(''),
  unlockPass = ref(''),
  resetPass = ref(''),
  resetAgain = ref(''),
  checked = ref(false),
  restoreInfo = ref(),
  attempt = ref(false);
const writing = computed(() => view.value === 'edit');
const settingsTab = ref('隐私');
const lightMode = ref('system')
const guided = ref(false)
let chosenTheme
function dismissGuide() {
  if (guided.value || quick) return
  guided.value = true
  invoke('loginLight','guided').catch(report)
}
function setLight(value) {
  chosenTheme = lightMode.value = value
  guided.value = true
  invoke('loginLight', value).catch(report)
}
const loginNight = computed(() => lightMode.value === 'dark' || (lightMode.value === 'system' && sysDark.value))
const stillLake = computed(() => sysReduce.value || !!status.value.appearance?.reduce);
function signIn() {
  dialog.value = 'signin';
}
async function openBook(result) {
  status.value = result;
  if (dialog.value === 'signin') {
    if (chosenTheme) {
      await savePrefs().catch(report)
      chosenTheme = undefined
    }
    closeDialog();
    return;
  }
  locked.value = false;
  await start();
}
const lockImage = computed(() => new URL('../assets/lake-journal-night.webp', import.meta.url).href);
const lightImage = new URL('../assets/lake-journal-morning.webp', import.meta.url).href;
let noticeTimer, memTimer, dragTimer;
function toast(msg, offerUndo = false) {
  undoNotice.value = offerUndo === true;
  tip.value = msg;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (tip.value = ''), undoNotice.value ? 9000 : 4200);
}
function report(err) {
  toast(errorText(err));
}
function update(e) {
  const i = items.value.findIndex((a) => a.id === e.id);
  if (i < 0) items.value.push(e);
  else items.value[i] = e;
}
async function refresh(reset = false) {
  const data = await invoke('state');
  replaceLibrary(data);
  items.value = data.items;
  reviews.value = data.reviews;
  if (reset) {
    prefs.value = { ...defaults, ...data.settings };
  }
}
async function savePrefs(next = prefs.value, files = []) {
  if (status.value.guest) return;
  clearTimeout(memTimer);
  memTimer = undefined;
  if (status.value.readonly && draftState.value === 'pending') {
    draftState.value = 'error';
    throw Error('年鉴只读，草稿未写入。请先复制正文到其他位置。');
  }
  if (status.value.readonly || locked.value || quick || view.value === 'error') return;
  const value = JSON.parse(JSON.stringify({ ...next }));
  const savingDraft = draftState.value === 'pending' || draftState.value === 'error';
  if (savingDraft) draftState.value = 'saving';
  let result;
  try {
    result = await window.journal.invoke('prefs', { value, files });
    if (savingDraft && draftState.value === 'saving') draftState.value = 'saved';
  } catch (e) {
    if (savingDraft) draftState.value = 'error';
    throw e;
  }
  if (result.protected === status.value.protected) status.value = result;
  if (next !== prefs.value) prefs.value = value;
}
function remember() {
  if (memTimer || status.value.guest) return;
  memTimer = setTimeout(() => savePrefs().catch(report), 450);
}
let reader;
async function mountReader() {
  const tools = async (op, value) => {
    if (op === 'signin' || (status.value.guest && op !== 'lock')) return signIn();
    if (op === 'settings') return menu(value || '隐私');
    if (op === 'quick') return invoke('quick');
    if (op === 'lock') return status.value.protected ? invoke('lock') : menu('隐私');
    if (op === 'import') return upload.value?.click();
    if (op === 'undo') return undoBatch();
  };
  bindVault(
    {
      tool: tools,
      status: () => status.value,
      settings: () => prefs.value,
      save: () => savePrefs(),
      schedule: remember,
      refresh: () => refresh(),
    },
    {
      items: JSON.parse(JSON.stringify(items.value)),
      reviews: JSON.parse(JSON.stringify(reviews.value)),
    },
  );
  if (!reader) {
    history.replaceState(null, '', location.pathname + '#/timeline');
    reader = await (await import('@/main')).boot();
    reader.router.beforeEach((to) => {
      if (!status.value.guest) return;
      if (
        [
          'library-new',
          'library-edit', 'library-event-new', 'library-event-edit',
          'timeline-write',
          'manage-trash',
          'manage-stages',
          'account-settings',
        ].includes(to.name) ||
        to.query.edit === '1'
      ) {
        signIn();
        return false;
      }
    });
    watch(reader.isDark, (value) => (readerDark.value = value), { immediate: true });
  }
  if (status.value.readonly) toast('当前年鉴只读，请复制到可写位置后再编辑');
}
async function start() {
  try {
    status.value = await invoke('status');
    lightMode.value = chosenTheme || status.value.appearance.theme
    guided.value = status.value.appearance.guided
    if (status.value.failure) {
      view.value = 'error';
      return;
    }
    if (status.value.locked) {
      locked.value = true;
      view.value = 'locked';
      return;
    }
    if (quick) {
      // 独立随手记不加载整本年鉴，使用主窗口缓存的外观。
      prefs.value.theme = lightMode.value
      prefs.value.reduce = status.value.appearance.reduce
      if (!status.value.readonly) {
        editing.value = empty();
        view.value = 'edit';
      }
      return;
    }
    await refresh(true);
    if (view.value === 'locked') dismissGuide()
    if (chosenTheme) {
      const p = prefs.value
      p.reader ||= {}
      p.reader['mylife.theme'] = p.theme = chosenTheme
      if (!status.value.guest) {
        await savePrefs().catch(report)
        chosenTheme = undefined
      }
    }
    await mountReader();
    view.value = 'journey';
  } catch (e) {
    problem.value = errorText(e);
    view.value = 'error';
  }
}
function closeDialog() {
  if (waiting.value || attempt.value) return;
  if (dialog.value === 'import') importer.cancel();
  dialog.value = '';
  problem.value = '';
  unlockPass.value = '';
  confirm.value = null;
}
async function flush() {
  await finishWrites();
  if (editor.value) await editor.value.flush();
  if (waiting.value || busy.value) throw Error('正在处理照片，请完成后再试。');
}
function saved(e) {
  editing.value.rev = e.rev;
  editing.value.date = e.date;
}
function finish() {
  return invoke('close');
}
async function modify(entry) {
  const data = JSON.parse(JSON.stringify(entry));
  Object.assign(data, await invoke('save', { entry: data, snapshot: true }));
  update(data);
}
function ask(title, message, label, action, icon) {
  confirm.value = { title, message, label, action, icon };
  dialog.value = 'confirm';
}
async function confirmAction() {
  const action = confirm.value.action;
  closeDialog();
  try {
    await action();
  } catch (e) {
    report(e);
  }
}
async function menu(tab = '隐私') {
  await flush();
  settingsTab.value = tab;
  dialog.value = 'settings';
}
async function applyPrefs(s) {
  await savePrefs({ ...s, unfinished: prefs.value.unfinished });
  closeDialog();
  toast(s.hotkey && !status.value.shortcut ? '快捷键被占用，请换一个组合。' : '偏好已保存');
}
async function pickRestore() {
  await flush();
  const r = await invoke('restorePick');
  if (r) {
    restoreInfo.value = r;
    unlockPass.value = '';
    recovery.value = false;
    dialog.value = 'restore';
  }
}
function exportFiles() {
  const ids = null;
  ask(
    '导出普通文件',
    '导出的文字和照片可以直接打开，原图可能包含拍摄位置。请选择安全的保存目录。',
    '选择保存位置',
    async () => {
      const p = await invoke('export', ids);
      if (p) toast('已导出到 ' + p);
    },
    FileOutput,
  );
}
async function enter() {
  if (attempt.value) return;
  problem.value = '';
  attempt.value = true;
  try {
    if (dialog.value === 'restore') {
      await invoke('restore', { password: unlockPass.value, recover: recovery.value });
      return;
    }
    if (recovery.value && !resetPass.value.trim()) throw Error('请输入新密码。');
    if (
      recovery.value &&
      (!key.value || !checked.value || !resetPass.value || resetPass.value !== resetAgain.value)
    )
      throw Error('请核对两次新密码，并保存新的备用码。');
    status.value = await invoke('unlock', {
      password: unlockPass.value,
      recover: recovery.value,
      pass: resetPass.value,
      code: key.value,
    });
    locked.value = false;
    unlockPass.value = resetPass.value = resetAgain.value = key.value = '';
    recovery.value = checked.value = false;
    await start();
  } catch (e) {
    problem.value = errorText(e);
  } finally {
    attempt.value = false;
  }
}
async function beginRecovery() {
  if (attempt.value) return;
  resetPass.value = resetAgain.value = key.value = '';
  recovery.value = !recovery.value;
  problem.value = '';
  unlockPass.value = '';
  checked.value = false;
  if (recovery.value) {
    const fresh = await invoke('code');
    if (recovery.value) key.value = fresh;
  }
  await nextTick();
  document.querySelector('.unlock input')?.focus();
}
function drop(files) {
  if (!files.length) return;
  dragging.value = false;
  if (
    dialog.value ||
    locked.value ||
    shield.value ||
    document.querySelector('.el-overlay:not([style*="display: none"]) [role=dialog]')
  )
    return;
  if (writing.value) return editor.value.add(files);
  if (locked.value || status.value.readonly || view.value === 'loading' || busy.value) return;
  dialog.value = 'import';
  importer.scan(files);
}
async function undoBatch() {
  const rows = live.value.filter((e) => e.batch === batch.value && e.rev === 1);
  if (!rows.length) return toast('已编辑的记录会被保留。');
  ask(
    '撤销本次照片导入',
    '将 ' + rows.length + ' 篇未修改的照片记录移到「最近删除」，30 天内可恢复。已补写或修改的篇目会保留。',
    '撤销导入',
    async () => {
      for (const r of rows) await modify({ ...r, deleted: Date.now() });
      batch.value = '';
      await refresh();
      reader?.refresh();
      window.dispatchEvent(new Event('album-changed'));
      toast('已将 ' + rows.length + ' 篇照片记录移到最近删除');
    },
    Undo2,
  );
}
async function submitImport() {
  if (await importer.apply()) {
    closeDialog();
    await refresh();
    reader?.refresh();
    window.dispatchEvent(new Event('album-changed'));
    await reader?.router.push('/manage/albums');
    // 保留导入器提供的张数、天数和跳过数量。
  }
}
function shortcuts(e) {
  if (e.isComposing || e.keyCode === 229) return;
  if (dialog.value && !shield.value) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (document.querySelector('.panel.settings[aria-busy=true]')) return;
      closeDialog();
      return;
    }
    if (e.key === 'Tab') {
      const fields = [
        ...document.querySelectorAll('#app .veil .panel :is(button,input,select,textarea,summary,[tabindex])'),
      ].filter(
        (el) =>
          !el.disabled && el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[inert]'),
      );
      if (!fields.length) return e.preventDefault();
      const index = fields.indexOf(document.activeElement);
      if (index < 0 || (e.shiftKey ? index === 0 : index === fields.length - 1)) {
        e.preventDefault();
        fields[e.shiftKey ? fields.length - 1 : 0].focus();
      }
      return;
    }
  }
  if (reader && !dialog.value && !locked.value && !shield.value && !writing.value) {
    if (e.isComposing) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      status.value.protected ? invoke('lock') : menu('隐私');
      return;
    }
    // Element Plus keeps closed drawers mounted. Only a visible dialog owns shortcuts.
    if (
      [...document.querySelectorAll('.el-overlay,[role=dialog]')].some(
        (el) => el.getClientRects().length && el.checkVisibility({ visibilityProperty: true }),
      )
    )
      return;
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      reader.router.back();
      return;
    }
    if (!e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (status.value.guest && ['n', ','].includes(k)) {
      e.preventDefault();
      return signIn();
    }
    if (k === 'f') {
      e.preventDefault();
      document.querySelector('#reader .app-header .search-link')?.click();
      return;
    }
    const path = { n: '/manage/library/diary/new', ',': '/account/settings' }[k];
    if (path) {
      e.preventDefault();
      if (k !== 'n' || !document.querySelector('.diary-form'))
        reader.router.push(k === 'n' ? { path, query: { fromHome: '1' } } : path);
      return;
    }
    if (k === 's' || k === 'enter') {
      e.preventDefault();
      const form = document.querySelector('form:has([aria-label=正文])');
      if (form) form.requestSubmit();
      else savePrefs().catch(report);
    }
    if (k === 'g') {
      e.preventDefault();
      reader.openDate(new Set(live.value.map((entry) => entry.date)));
    }
    return;
  }
  const weather = document.querySelector('.weatherGrid:popover-open');
  if (weather) {
    if (e.key === 'Escape') return;
    if (!e.ctrlKey) return;
    weather.hidePopover();
  }
  if (e.key === 'Escape' && document.querySelector('.version,.editor .veil,.reader .veil')) {
    document.querySelector('.editor .veil .panel button,.reader .veil .panel button')?.click();
    e.preventDefault();
    return;
  }
  if (e.isComposing || locked.value || shield.value) return;
  if (e.key === 'Escape' && document.querySelector('.veil') && !dialog.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (dialog.value) closeDialog();
    else if (writing.value && !editor.value.back()) editor.value.done();

    return;
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    invoke('lock');
    return;
  }
}
async function receive(ev) {
  try {
    if (ev === 'lockAborted') {
      shield.value = true;
      bufferLocked.value = true;
      return;
    }
    if (ev === 'resumed') {
      shield.value = false;
      bufferLocked.value = false;
      bufferPass.value = bufferError.value = '';
      return toast('请核对尚未保存的内容。');
    }
    if (ev === 'backupError') return toast('未能生成恢复点，请检查剩余空间并手动备份。');
    if (ev === 'refresh' && !locked.value) {
      await refresh();
      reader?.refresh();
      window.dispatchEvent(new Event('album-changed'));
      return;
    }

    if (['closing', 'quit', 'lock'].includes(ev)) {
      if (ev === 'lock') {
        document.querySelector('.weatherGrid:popover-open')?.hidePopover();
        shield.value = true;
      }
      await flush();
      if (!quick && view.value !== 'error' && !locked.value && view.value !== 'loading') {
        clearTimeout(memTimer);
        memTimer = undefined;
        await savePrefs();
      }
      if (ev === 'lock') {
        tip.value = '';
        await invoke(quick ? 'quickLocked' : 'lockReady');
        return;
      }
      await invoke('close', ev === 'quit');
    }
  } catch (e) {
    await invoke('failClose');
    locked.value = false;
    report(e);
  }
}
window.journal.receive(receive);
window.addEventListener('keydown', shortcuts);
let returnFocus;
watch(
  dialog,
  async (current, previous) => {
    if (current && !previous) returnFocus = document.activeElement;
    await nextTick();
    if (dialog.value !== current || shield.value) return;
    if (current) {
      const panel = document.querySelector('#app .veil .panel');
      const target =
        panel?.querySelector('input[type="password"], .push:not(.primary):not([disabled])') ||
        panel?.querySelector('button');
      target?.focus({ preventScroll: true });
    } else if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  },
  { flush: 'sync' },
);
window.addEventListener('unhandledrejection', (e) => report(e.reason));
watch(
  [dialog, shield],
  () => {
    const surface = document.getElementById('reader');
    if (surface) surface.inert = !!dialog.value || shield.value;
  },
  { flush: 'sync' },
);
const attaching = ref(false);
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer.types.includes('Files') && !locked.value && !status.value.guest) {
    attaching.value = !!document.querySelector('form.diary-form');
    dragging.value = true;
    clearTimeout(dragTimer);
    dragTimer = setTimeout(() => (dragging.value = false), 220);
  }
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragging.value = false;
  if (status.value.guest) return toast('只读浏览中，请登录后添加照片。');
  if (
    [...document.querySelectorAll('.el-overlay [role=dialog]')].some((el) => el.getClientRects().length)
  )
    return;
  if (!dialog.value && !shield.value && !locked.value && document.querySelector('form.diary-form')) {
    dragging.value = false;
    window.dispatchEvent(
      new CustomEvent('journal-attach', { detail: Array.from(e.dataTransfer.files) }),
    );
  } else drop(e.dataTransfer.files);
});
onMounted(async () => {
  await start();
  await nextTick();
  if (locked.value) {
    await Promise.allSettled(
      [...document.querySelectorAll('.painting img')].map((img) => img.decode()),
    );
  }
  // Let Chromium lay out the reader, lock screen or editor before revealing it.
  requestAnimationFrame(() => requestAnimationFrame(() => window.journal.ready()));
});
</script>
<template>
  <main
    :class="{
      overlayHost: view === 'journey' && !locked,
      dark: locked || view === 'error' ? loginNight : dark,
      quick,
      reduced,
      'no-turn': !prefs.turns,
    }"
    :style="{ '--size': (prefs.size || 18) + 'px' }"
  >
    <section v-if="view === 'loading'" class="opening-book" role="status">
      <BookOpen aria-hidden="true" /> 正在打开年鉴…
    </section>
    <section v-else-if="locked || view === 'error'" class="lockscreen">
      <LakeScene
        :day-image="lightImage"
        :night-image="lockImage"
        :night="loginNight"
        :still="stillLake"
        :guide="!guided && !quick && locked" @dismiss="dismissGuide"
        @change="setLight"
      />
      <div class="unlock">
        <div class="brand"><BookOpen />MyLife</div>
        <template v-if="view === 'error'"
          ><h2>年鉴暂时未打开</h2>
          <p>{{ status.failure || problem }}</p>
          <button @click="invoke('folder')">查看资料目录</button
          ><button @click="pickRestore">打开以前存的副本</button></template
        >
        <WriterLogin
          v-else-if="status.writeGate"
          :status="status"
          @status="status = $event"
          @open="openBook"
        />
        <form v-else-if="!quick" @submit.prevent="enter">
          <h2>{{ recovery ? '找回年鉴' : '你的私人年鉴' }}</h2>
          <PasswordField
            autofocus
            v-model="unlockPass"
            :aria-label="recovery ? '备用码' : '年鉴密码'"
            :placeholder="recovery ? '输入备用码' : '输入年鉴密码'"
            autocomplete="off"
          />
          <template v-if="recovery"
            ><PasswordField
              autocomplete="new-password"
              aria-label="新密码"
              v-model="resetPass"
              placeholder="新密码"
            /><PasswordField
              autocomplete="new-password"
              aria-label="再次输入新密码"
              v-model="resetAgain"
              placeholder="再输入一次新密码"
            /><small>新备用码</small><code>{{ key }}</code
            ><label><input type="checkbox" v-model="checked" />已单独保存新备用码</label></template
          >
          <p v-if="problem" role="alert">{{ problem }}</p>
          <button class="primary" :disabled="attempt || (recovery && (!key || !checked))">
            {{ attempt ? '正在核对…' : recovery ? '重设密码并打开' : '打开年鉴' }}
          </button>
          <button type="button" @click="beginRecovery" :disabled="attempt">
            {{ recovery ? '返回密码解锁' : '忘记密码？' }}
          </button>
        </form>
        <details v-if="!quick && !status.writeGate && view !== 'error'">
          <summary>其他选项</summary>
          <button @click="pickRestore">打开以前存的副本</button>
        </details>
      </div>
    </section>
    <template v-else-if="view !== 'loading'">
      <section v-if="writing" class="writing">
        <Editor
          :dark="dark"
          :scene="prefs.scene"
          :weather-motion="!reduced && prefs.weather"
          :caret="prefs.caret"
          :key="editing.id"
          :initial="editing"
          :first="false"
          ref="editor"
          @saved="saved"
          @finish="finish"
          @busy="busy = $event"
          @error="toast"
        />
      </section>
      <input
        hidden
        type="file"
        ref="upload"
        accept="image/jpeg,image/png,image/webp"
        multiple
        @change="
          drop($event.target.files);
          $event.target.value = '';
        "
      />
    </template>
    <Settings
      v-if="dialog === 'settings'"
      :initial="settingsTab"
      :night="dark"
      :settings="prefs"
      :status="status"
      @save="applyPrefs"
      @close="closeDialog"
      @trash="
        closeDialog();
        reader.router.push('/manage/deleted-records');
      "
      @status="status = $event"
      @restore="pickRestore"
      @export="exportFiles()"
      @notify="toast"
    />
    <div v-else-if="dialog" class="veil" @click.self="dialog !== 'import' && closeDialog()">
      <section
        class="panel"
        :class="[dialog]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        :aria-describedby="dialog === 'confirm' ? 'decision-detail' : undefined"
      >
        <button
          class="exit"
          title="关闭"
          aria-label="关闭"
          @click="closeDialog"
          :disabled="waiting || attempt"
        >
          <X />
        </button>
        <WriterLogin
          v-if="dialog === 'signin'"
          :status="status"
          @status="status = $event"
          @open="openBook"
        />
        <template v-if="dialog === 'confirm'">
          <h2 id="dialog-title" class="task-title"><component :is="confirm.icon" aria-hidden="true" />{{ confirm.title }}</h2>
          <p id="decision-detail">{{ confirm.message }}</p>
          <div class="flex decision-actions">
            <button class="outline push" @click="closeDialog">取消</button>
            <button class="primary" @click="confirmAction">{{ confirm.label }}</button>
          </div>
        </template>
        <PhotoBatch
          v-if="dialog === 'import'"
          v-model="imports"
          :busy="waiting"
          :progress="progress"
          @apply="submitImport"
        />
        <form v-if="dialog === 'restore'" @submit.prevent="enter">
          <h2 id="dialog-title" class="task-title"><ArchiveRestore aria-hidden="true" />打开以前存的副本</h2>
          <p>核对通过后，将复制并打开这份年鉴。当前年鉴会保留在原处。</p>
          <div class="restore-location">
            <FileText aria-hidden="true" />
            <div><strong>{{ restoreInfo.file.split(/[\\/]/).pop() }}</strong><p class="pathtext">{{ restoreInfo.file }}</p></div>
          </div>
          <template v-if="restoreInfo.protected"
            ><PasswordField
              v-model="unlockPass"
              :placeholder="recovery ? '备份备用码' : '备份时的密码'"
              :aria-label="recovery ? '备份备用码' : '备份时的密码'"
              :disabled="attempt"
            /><label
              ><input
                type="checkbox"
                v-model="recovery"
                :disabled="attempt"
                @change="
                  unlockPass = '';
                  problem = '';
                "
              />使用备用码</label
            ></template
          >
          <p v-if="problem" class="error" role="alert"><AlertCircle :size="16" /> {{ problem }}</p>
          <div class="flex decision-actions">
            <button type="button" class="outline push" :disabled="attempt" @click="closeDialog">取消</button>
            <button class="primary" :disabled="attempt">{{ attempt ? '正在核验…' : '核对备份' }}</button>
          </div>
        </form>
      </section>
    </div>
    <div v-if="tip && !shield && !(dialog === 'confirm' && undoNotice)" class="toast" role="status">
      <span>{{ tip }}</span>
      <button v-if="batch && undoNotice && !dialog" @click="undoBatch"><Undo2 :size="16" />撤销本批</button>
    </div>
    <div v-if="dragging" class="dragging">
      松开以{{ writing || attaching ? '添加照片' : '按日期导入' }}
    </div>
    <div class="shield" v-if="shield">
      <form
        class="unlock"
        @submit.prevent="
          invoke('resumeBuffer', bufferPass).catch(() => (bufferError = '密码不正确，请重试。'))
        "
        v-if="bufferLocked && !quick"
      >
        <h2>年鉴已遮蔽</h2>
        <p>锁定前有内容未存完，输入密码继续处理。</p>
        <PasswordField autocomplete="off" placeholder="年鉴密码" v-model="bufferPass" />
        <p>{{ bufferError }}</p>
        <button class="primary">继续</button>
      </form>
      <span v-else>{{ bufferLocked ? '请在主窗口解锁' : '正在锁定年鉴…' }}</span>
    </div>
  </main>
</template>
