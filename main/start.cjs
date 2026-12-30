const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  globalShortcut,
  Menu,
  Tray,
  screen,
  powerMonitor,
  shell,
} = require('electron');
const path = require('node:path'),
  fs = require('node:fs');
const { caption, attachFit } = require('./window-fit.cjs');
const { Library, required } = require('./library.cjs');
const { exportBook } = require('./export.cjs');
const { recoveryCode } = require('./keys.cjs');
require('electron').protocol.registerSchemesAsPrivileged([
  { scheme: 'yearbook-image', privileges: { standard: true, secure: true } },
]);
const base = app.isPackaged
  ? path.dirname(process.execPath)
  : path.resolve(
      __dirname,
      '../build/dev',
      process.argv.includes('--preview-hidden') ? 'spec-' + process.pid : 'local',
    );
const root = path.join(base, '年鉴资料');
const test = process.argv.includes('--preview-hidden');
const demo = app.isPackaged && fs.existsSync(path.join(base, '体验年鉴.txt'));
const product = demo ? 'MyLife 体验年鉴' : 'MyLife 私人年鉴';
app.setName(product);
const profile = test
  ? path.join(base, 'preview-cache')
  : path.join(
      app.getPath('appData'),
      demo ? 'MyLife-Desktop-Sample-' + app.getVersion() : 'MyLife-Desktop',
    );
fs.mkdirSync(profile, { recursive: true });
app.setPath('userData', profile);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-http-cache');
app.commandLine.appendSwitch('disable-component-update');
app.setAppUserModelId(demo ? 'MyLife.SampleAlmanac' : 'MyLife.PrivateAlmanac');
const icon = path.resolve(__dirname, '../assets/mylife.png');
const pointer = path.join(root, '当前年鉴.txt');
// 登录前只需明暗与减少动效两项外观设置。加密年鉴未打开时使用本机上次的外观。
const appearanceFile = path.join(profile, 'login.json');
let appearance = { theme: 'system', reduce: false, guided: false };
try {
  const saved = JSON.parse(fs.readFileSync(appearanceFile, 'utf8'));
  appearance.guided = saved.guided === true;
  if (['system', 'light', 'dark'].includes(saved.theme)) appearance.theme = saved.theme;
  appearance.reduce = saved.reduce === true;
} catch {
  /* 初次运行使用年鉴主题。 */
}
function cacheAppearance(next) {
  if (Object.keys(next).every((k) => appearance[k] === next[k])) return;
  Object.assign(appearance, next);
  try {
    fs.writeFileSync(appearanceFile, JSON.stringify(appearance));
  } catch {
    /* 仅本次生效 */
  }
}
let book,
  main,
  quick,
  tray,
  quitting = false,
  guest = false,
  locked = false,
  pendingLock = false,
  masked = false,
  code,
  snapshotTimer,
  restoreFile,
  failure = '',
  shortcut = '';
const alive = (w) => w && !w.isDestroyed();
function notify(w, event) {
  if (alive(w)) w.webContents.send('notice', event);
}
function present(w) {
  if (test || !alive(w)) return;
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
}
function makeWindow(small = false) {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  let width = small ? 460 : Math.min(1240, Math.max(620, Math.round(area.width * 0.75)));
  let height = small ? 330 : Math.min(820, Math.max(445, Math.round(area.height * 0.81)));

  const sizeFile = path.join(profile, 'window.json');
  if (!test && !small && fs.existsSync(sizeFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(sizeFile, 'utf8'));
      if (
        Number.isInteger(saved.width) &&
        Number.isInteger(saved.height) &&
        saved.width >= 620 &&
        saved.height >= 445 &&
        saved.width <= area.width * 0.92 &&
        saved.height <= area.height * 0.92
      ) {
        width = saved.width;
        height = saved.height;
      }
    } catch {
      /* Use work area defaults if the optional preferences are unavailable. */
    }
  }
  const w = new BrowserWindow({
    title: product,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f5f1eb', symbolColor: '#292638', height: caption },
    backgroundColor: '#f8f5ed',
    show: false,
    skipTaskbar: test,
    icon,
    width,
    height,
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    minWidth: small ? 365 : 620,
    minHeight: small ? 255 : 445,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      offscreen: test,
      backgroundThrottling: !test,
      sandbox: true,
      partition: 'almanac',
    },
  });
  if (!small) attachFit(w, screen, product);
  else w.webContents.on('dom-ready', () => w.webContents.send('window-scale', 'MyLife · 随手记', 1));
  const protocol = w.webContents.session.protocol;
  if (!small)
    protocol.handle('yearbook-image', (request) => {
      const u = new URL(request.url);
      if (locked || pendingLock || !book?.key || !/^\/[a-f0-9]{64}$/.test(u.pathname))
        return new Response(null, { status: 403 });
      const data = book.raw(u.hostname === 'original' ? 'photo' : 'thumb', u.pathname.slice(1));
      if (!data) return new Response(null, { status: 404 });
      const type = data[0] === 255 ? 'jpeg' : data[0] === 137 ? 'png' : 'webp';
      return new Response(data, {
        headers: { 'Content-Type': 'image/' + type, 'Cache-Control': 'no-store' },
      });
    });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.webContents.on('will-attach-webview', (e) => e.preventDefault());
  w.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  w.webContents.session.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_d, cb) => cb({ cancel: true }),
  );
  w.on('page-title-updated', (e) => e.preventDefault());
  // Electron can paint a blank background before the local book has loaded.
  // Wait for Vue's first usable view. Slow disks get a visible progress page.
  let painted = false,
    contentReady = false,
    shown = false;
  function reveal() {
    if (!painted || !contentReady || shown || !alive(w)) return;
    shown = true;
    clearTimeout(slowLoad);
    present(w);
  }
  function onContent() {
    contentReady = true;
    reveal();
  }
  const slowLoad = setTimeout(onContent, 1500);
  w.once('closed', () => clearTimeout(slowLoad));
  w.once('ready-to-show', () => {
    painted = true;
    reveal();
  });
  w.webContents.ipc.once('first-page', onContent);
  if (!test && !small)
    w.on('resized', () => {
      if (w.isMaximized() || w.isFullScreen()) return;
      const [width, height] = w.getSize();
      try {
        fs.writeFileSync(sizeFile, JSON.stringify({ width, height }));
      } catch {
        /* Optional per-device setting. */
      }
    });
  w.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      notify(w, 'closing');
    }
  });
  w.loadFile(path.join(__dirname, '../dist/index.html'), { hash: small ? 'quick' : 'main' });
  return w;
}
function openQuick() {
  if (!book?.key || book.readonly || guest || locked || pendingLock || masked) {
    present(main);
    return;
  }
  if (alive(quick)) return present(quick);
  quick = makeWindow(true);
}
function dateStamp() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function setActive(file) {
  const tmp = pointer + '.tmp';
  fs.writeFileSync(tmp, path.basename(file));
  fs.renameSync(tmp, pointer);
}
function begin() {
  fs.mkdirSync(root, { recursive: true });
  const has = fs.existsSync(pointer);
  const name = has ? fs.readFileSync(pointer, 'utf8') : '我的年鉴.mylife';
  required(path.basename(name) === name && name.endsWith('.mylife'), '当前年鉴路径不正确。');
  const file = path.join(root, name);
  required(
    has || fs.existsSync(file) || !fs.readdirSync(root).some((n) => n.endsWith('.mylife')),
    '请在资料目录找回原来的年鉴。',
  );
  try {
    if (fs.existsSync(file)) fs.accessSync(file, fs.constants.W_OK);
    book = new Library(file, { create: !has });
  } catch (e) {
    if (!fs.existsSync(file)) throw e;
    book = new Library(file, { readonly: true });
  }
  if (!has && !book.readonly) setActive(file);
  if (book.writer) cacheAppearance(loginAppearance(prefs()));
  guest = false;
  locked = !book.key || !!book.writer;
  if (!locked) afterOpen();
}
function prefs() {
  return book.read('prefs', 'user') || {};
}
function desktop(settings) {
  const prev = shortcut;
  if (!settings.hotkey || settings.hotkeyName !== prev) {
    globalShortcut.unregisterAll();
    shortcut = '';
  }
  if (!shortcut && settings.hotkey && !test) {
    try {
      const key = settings.hotkeyName || 'CommandOrControl+Shift+J';
      if (globalShortcut.register(key, openQuick)) shortcut = key;
    } catch {}
  }
  if (settings.tray && !tray && !test) {
    tray = new Tray(icon);
    tray.setToolTip(product);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '打开年鉴', click: () => present(main) },
        { label: '写一笔', click: openQuick },
        {
          label: '完全退出',
          click: () => {
            present(main);
            notify(main, 'quit');
          },
        },
      ]),
    );
    tray.on('click', () => present(main));
  }
  if (!settings.tray && tray) {
    tray.destroy();
    tray = null;
  }
}
function afterOpen() {
  locked = false;
  if (!guest && !book.readonly) {
    try {
      book.purge();
    } catch (e) {
      if (!/readonly|read.only/i.test(e.message)) throw e;
      book.readonly = true;
    }
  }
  const settings = prefs();
  if (!guest) cacheAppearance(loginAppearance(settings));
  desktop(settings);
}
function backupFolder() {
  return path.join(root, '恢复点', path.basename(book.file, '.mylife'));
}
function autoBackup() {
  clearTimeout(snapshotTimer);
  if (!book?.key || book.readonly || guest || locked) return;
  const folder = backupFolder();
  const target = path.join(folder, dateStamp() + '.mylife');
  if (fs.existsSync(target)) return;
  try {
    fs.mkdirSync(folder, { recursive: true });
    book.backup(target);
    const files = fs
      .readdirSync(folder)
      .filter((n) => /^\d{4}-\d\d-\d\d\.mylife$/.test(n))
      .sort();
    for (const n of files.slice(0, -7)) fs.unlinkSync(path.join(folder, n));
  } catch {
    notify(main, 'backupError');
  }
}
function changed(w) {
  clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(autoBackup, 5000);
  if (w === quick) notify(main, 'refresh');
}
function lock() {
  if (!(book?.protected || book?.writer) || locked || !book.key || pendingLock || masked) return;
  mainReady = false;
  quickLocked = false;
  pendingLock = true;
  notify(main, 'lock');
  if (alive(quick)) notify(quick, 'lock');
}
let quitPending = false,
  quickLocked = false;
function finishLock() {
  if (!pendingLock || masked) return false;
  if (alive(quick) && !quickLocked) return false;
  if (alive(quick)) quick.destroy();
  quickLocked = false;
  if (snapshotTimer) autoBackup();
  guest = false;
  locked = true;
  pendingLock = false;
  if (book.protected) book.lock();
  code = null;
  main.reload();
  return true;
}
function loginAppearance(p) {
  return {
    theme: p.reader?.['mylife.theme'] || p.theme || 'system',
    reduce: (p.reader?.['mylife.motion.reduce'] ?? String(p.reduce)) === 'true',
  };
}
function status() {
  return {
    failure,
    locked,
    demo,
    protected: !!(book?.protected || book?.writer),
    encrypted: !!book?.protected,
    writeGate: !!book?.writer,
    guest,
    samplePassword: demo && book?.writer?.sample ? '12345678' : '',
    resetAt: book?.writer?.resetAt || null,
    appearance,
    readonly: book?.readonly,
    location: book?.file,
    shortcut,
  };
}
function exitWindow(w, force) {
  if (w === quick) {
    quick.destroy();
    quick = null;
    if (quitPending) {
      quitPending = false;
      notify(main, 'quit');
    }
    return;
  }
  if (!force && tray) {
    main.hide();
    return;
  }
  if (alive(quick)) {
    quitPending = true;
    present(quick);
    notify(quick, 'closing');
    return;
  }
  if (snapshotTimer && book?.key) autoBackup();
  quitting = true;
  app.quit();
}
let generation = 0;
function attachIPC() {
  ipcMain.on('window-colors', (event, color, symbolColor) => {
    const w = BrowserWindow.fromWebContents(event.sender);
    if (!alive(w) || (w !== main && w !== quick)) return;
    if (![color, symbolColor].every((c) => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c))) return;
    w.setTitleBarOverlay({ color, symbolColor, height: caption });
  });
  ipcMain.handle('generation', () => generation);
  ipcMain.handle('journal', async (event, op, x, sourceGeneration) => {
    required(sourceGeneration === generation, '年鉴已切换，请等待窗口刷新。');
    const w = BrowserWindow.fromWebContents(event.sender);
    required(w === main || w === quick, '未知窗口');
    if (w === quick)
      required(
        ['close', 'status', 'save', 'quickLocked', 'fallback', 'failClose', 'lock'].includes(op),
      );
    if (op === 'status') return status();
    if (op === 'loginLight') {
      required(['light', 'dark', 'guided'].includes(x));
      cacheAppearance(x === 'guided' ? { guided: true } : { theme: x, guided: true });
      return;
    }
    if (op === 'close') return exitWindow(w, x);
    if (op === 'failClose') {
      quitPending = false;
      if (pendingLock) {
        masked = true;
        notify(main, 'lockAborted');
        notify(quick, 'lockAborted');
        present(main);
      }
      pendingLock = false;
      quickLocked = false;
      return;
    }
    if (op === 'resumeBuffer' && masked) {
      if (book.writer) book.verifyWriter(x);
      else book.enter(x);
      masked = false;
      notify(main, 'resumed');
      notify(quick, 'resumed');
      return;
    }
    required(!masked, '请先解锁年鉴。');
    if (book?.writer && (locked || guest)) {
      if (op === 'requestReset') {
        book.requestReset();
        return status();
      }
      if (op === 'readOnly' && locked) {
        guest = true;
        afterOpen();
        return status();
      }
      if (op === 'unlock' || op === 'resetWriter') {
        if (op === 'resetWriter') book.resetWriter(x.pass);
        else book.verifyWriter(x.password);
        guest = false;
        afterOpen();
        return status();
      }
      // 读取模式只开放浏览所必需的操作。新增的写入接口默认不可用。
      required(
        guest && ['state', 'img', 'lock', 'lockReady'].includes(op),
        '正在只读浏览，请先登录编辑。',
      );
    }
    if (op === 'unlock') {
      required(locked && book?.protected);
      book.enter(x.password, x.recover);
      try {
        if (x.recover) {
          required(x.code === code && x.pass);
          book.changePassword({ current: x.password, recover: true, pass: x.pass, code });
          code = null;
        }
        afterOpen();
      } catch (e) {
        book.lock();
        locked = true;
        throw e;
      }
      return status();
    }
    if (op === 'code') return (code = recoveryCode());
    if (op === 'fallback') {
      const r = await dialog.showSaveDialog(w, { defaultPath: 'MyLife-未存文字.txt' });
      if (!r.canceled) fs.writeFileSync(r.filePath, String(x), { encoding: 'utf8', flag: 'wx' });
      return !r.canceled;
    }
    if (op === 'folder') {
      await shell.openPath(root);
      return;
    }
    if (op === 'restorePick') {
      required(!alive(quick), '请先收起随手记。');
      const r = await dialog.showOpenDialog(w, {
        title: '选择另一份年鉴备份',
        defaultPath: root,
        properties: ['openFile'],
        filters: [{ name: '年鉴资料', extensions: ['mylife'] }],
      });
      if (r.canceled) return;
      const file = r.filePaths[0];
      required(file !== book?.file, '这份年鉴正在使用。');
      const testBook = new Library(file, { readonly: true });
      try {
        restoreFile = file;
        return { file, protected: testBook.protected };
      } finally {
        testBook.close();
      }
    }
    if (op === 'restore') {
      required(restoreFile && !alive(quick) && !pendingLock);
      const b = new Library(restoreFile, { readonly: true });
      const dest = path.join(root, '恢复-' + Date.now() + '.mylife');
      try {
        b.enter(x.password, x.recover);
        const counts = b.verify();
        const r = await dialog.showMessageBox(w, {
          type: 'question',
          buttons: ['取消', '恢复为新副本'],
          defaultId: 0,
          message: '已核对 ' + counts.entries + ' 篇记录和 ' + counts.photos + ' 张照片',
          detail: '将切换到新副本，当前年鉴仍保存在原目录。',
        });
        if (r.response !== 1 || pendingLock || alive(quick)) return false;
        b.backup(dest);
      } finally {
        b.close();
      }
      clearTimeout(snapshotTimer);
      restoreFile = null;
      setActive(dest);
      generation++;
      book?.close();
      book = null;
      failure = '';
      begin();
      main.reload();
      return true;
    }
    required(book?.key && !locked, '请先解锁年鉴');
    switch (op) {
      case 'state':
        return book.state();
      case 'save': {
        const result = book.save(x.entry, x.files, x.snapshot);
        changed(w);
        return result;
      }
      case 'metadata':
        book.tx(() => {
          for (const e of book.list('entry')) {
            if (e.deleted || !e.photos.some((p) => p.id === x.photo.id)) continue;
            e.photos = e.photos.map((p) => (p.id === x.photo.id ? x.photo : p));
            book.write(e, [], true);
          }
        });
        changed(w);
        return;
      case 'stagePhoto':
        return book.tx(() => book.attach([{ id: x.id }], [x]));
      case 'import': {
        book.tx(() => {
          for (const e of x.entries) book.write(e, [], false);
        });
        changed(w);
        return;
      }
      case 'history':
        return book.history(x);
      case 'purge':
        book.purge(x);
        return;
      case 'removeReview':
        book.removeReview(x.id, x.version);
        changed(w);
        return;
      case 'review':
        book.review(x.review, x.files);
        changed(w);
        return;
      case 'prefs':
        book.tx(() => {
          book.attach(x.value.cover ? [x.value.cover] : [], x.files || []);
          book.put('prefs', 'user', x.value);
        });
        cacheAppearance(loginAppearance(x.value));
        desktop(x.value);
        return status();
      case 'img':
        return book.raw(x.full ? 'photo' : 'thumb', x.id);
      case 'quick':
        openQuick();
        return;
      case 'lock':
        required(book.protected || book.writer, '请先在设置的隐私页开启年鉴密码。');
        lock();
        return;
      case 'quickLocked':
        quickLocked = true;
        if (pendingLock && mainReady) finishLock();
        return;
      case 'lockReady':
        if (pendingLock) {
          mainReady = true;
          return finishLock();
        }
        return;
      case 'writer':
        required(!alive(quick) && !book.protected, '请先收起随手记。');
        if (book.writer) book.verifyWriter(x.current);
        if (x.disable) book.updateWriter(undefined);
        else book.setWriter(x.pass);
        return status();
      case 'cancelReset':
        required(book.writer?.resetAt);
        book.updateWriter({ ...book.writer, resetAt: undefined });
        return status();
      case 'password':
        required(!alive(quick), '请先收起随手记。');
        if (x.pass) required(code && x.code === code);
        book.changePassword({ ...x, recover: false });
        code = null;
        return status();
      case 'backup': {
        const r = await dialog.showSaveDialog(w, {
          title: '整本备份（包含最近删除）',
          defaultPath: '年鉴-' + dateStamp() + '.mylife',
          filters: [{ name: 'MyLife', extensions: ['mylife'] }],
        });
        if (r.canceled) return;
        book.backup(r.filePath);
        return r.filePath;
      }
      case 'export': {
        const r = await dialog.showOpenDialog(w, {
          title: '选择普通文件导出目录',
          properties: ['openDirectory', 'createDirectory'],
        });
        if (r.canceled) return;
        return exportBook(book, r.filePaths[0], x);
      }
      case 'check':
        return book.verify();
      default:
        throw Error('未知操作');
    }
  });
}
let mainReady = false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => present(main));
  app.on('before-quit', (e) => {
    if (!quitting && alive(main)) {
      e.preventDefault();
      notify(main, 'quit');
    }
  });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    book?.close();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    try {
      begin();
    } catch (e) {
      failure = '暂时无法打开年鉴，原资料已保留。' + e.message;
    }
    attachIPC();
    main = makeWindow();
    powerMonitor.on('lock-screen', lock);
    powerMonitor.on('suspend', lock);
    setInterval(() => {
      if (!book?.protected || locked || pendingLock || !book.key) return;
      const minutes = prefs().idle ?? 5;
      if (minutes && powerMonitor.getSystemIdleTime() >= minutes * 60) lock();
    }, 5000);
  });
}
