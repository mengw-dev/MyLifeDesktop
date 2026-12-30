const { _electron } = require('playwright-core');
const path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os');
const assert = require('node:assert/strict');
const source = fs.readFileSync('build/portable-tested.txt', 'utf8');
const target = fs.mkdtempSync(path.join(os.tmpdir(), 'MyLife-搬家测试-'));
const recovery = fs.readFileSync(path.join(source, 'test-only.key'), 'utf8');
const copy = path.join(target, '转移后的年鉴');
const backup = path.join(target, '整本备份.mylife');
const executablePath = path.join(copy, 'MyLife.exe');
fs.cpSync(source, copy, {
  recursive: true,
  filter: (p) => !['test-only.key', 'preview-cache'].includes(path.basename(p)),
});
let app, page;
const errors = [];
async function launch() {
  app = await _electron.launch({
    executablePath,
    args: ['--preview-hidden', '--force-device-scale-factor=1'],
    timeout: 15000,
  });
  page = await app.firstWindow({ timeout: 12000 });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('network');
  });
  page.setDefaultTimeout(7000);
  await app.evaluate(
    ({ dialog, powerMonitor }, opts) => {
      powerMonitor.getSystemIdleTime = () => 0;
      dialog.showSaveDialog = async () => ({ filePath: opts.backup, canceled: false });
      dialog.showOpenDialog = async (_win, o) => ({
        filePaths: [o.properties.includes('openDirectory') ? opts.target : opts.backup],
        canceled: false,
      });
      dialog.showMessageBox = async () => ({ response: 1 });
    },
    { target, backup },
  );
}
const visible = (sel) => page.waitForSelector(sel);
const click = (sel) =>
  page
    .locator(sel)
    .first()
    .evaluate((b) => b.click());
const button = (t) => click('button:has-text("' + t + '")');
const invoke = (op, x) => page.evaluate(([name, value]) => window.journal.invoke(name, value), [op, x]);
const wait = (t) => page.waitForTimeout(t);
const shot = async (name) => {
  await wait(590);
  const data = await app.evaluate(async ({ BrowserWindow }) =>
    (await BrowserWindow.getAllWindows().at(-1).webContents.capturePage()).toPNG().toString('base64'),
  );
  fs.writeFileSync('build/' + name + '.png', Buffer.from(data, 'base64'));
};
async function quit() {
  const exit = app.waitForEvent('close', { timeout: 8500 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => {});
  await exit;
  app = null;
}
async function unlock(pass) {
  await visible('.unlock input');
  await page.fill('.unlock input', pass);
  await click('.unlock .primary');
}
async function run() {
  await launch();
  await visible('.unlock input');
  assert.equal((await invoke('status')).locked, true);
  await button('忘记密码');
  await page.fill('.unlock input:first-of-type', recovery);
  await page.fill('.unlock [placeholder^="新密码"]', '438');
  await page.fill('.unlock [placeholder^="再输入"]', '438');
  await click('.unlock [type=checkbox]');
  await click('.unlock .primary');
  await visible('.journey-viewport');
  assert.equal((await invoke('check')).photos, 1);
  console.log('moved to', path.parse(target).root, 'reset from recovery OK');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(680, 500));
  await shot('narrow');
  const go = async (path) => {
    await page.evaluate(
      (path) =>
        document.querySelector('#reader').__vue_app__.config.globalProperties.$router.push(path),
      path,
    );
    await wait(500);
  };
  await go('/timeline/day/' + (await invoke('state')).items[0].date);
  await visible('.day-content');
  await shot('narrowbook');
  await go('/timeline');
  const ready = app.waitForEvent('window', { timeout: 5000 });
  await button('随手记');
  const quick = await ready;
  await quick.fill('.bodyfield', '纸条随手记', { timeout: 5000 });
  await quick
    .locator('.edfoot .primary')
    .evaluate((b) => b.click())
    .catch(() => {});
  await wait(650);
  assert.equal((await invoke('check')).entries, 2);
  await go('/manage/years');
  await button('写下本年回顾');
  await page.fill('textarea[placeholder^="这一年"]', '这一年，走过许多地方。');
  await button('保存回顾');
  await wait(350);
  assert.equal((await invoke('state')).reviews.length, 1);
  await go('/account/settings');
  await button('开卷');
  await button('封面与扉页');
  await page.locator('.cover-editor input').first().fill('一卷小事');
  await click('.cover-editor .primary-link');
  await wait(300);
  assert.equal((await invoke('state')).settings.title, '一卷小事');
  assert.equal((await invoke('check')).photos, 1);
  await invoke('backup');
  assert.ok(fs.statSync(backup).size > 100000);
  const dir = await invoke('export', null);
  assert.equal(fs.readdirSync(path.join(dir, '照片')).length, 1);
  const html = fs.readFileSync(path.join(dir, '翻阅年鉴.html'), 'utf8');
  assert.ok(html.includes('这一年') && html.includes('纸条随手记') && html.includes('一卷小事'));
  console.log('quick, cover, review, backup, export OK');
  await go('/manage/albums');
  // JPEG with EXIF DateTimeOriginal. Other photos lack a camera timestamp.
  const raw = fs.readFileSync('assets/scenes/lake-day.jpg');
  const tiff = Buffer.from(
    '49492a0008000000010069870400010000001a00000000000000010003900200140000002c00000000000000',
    'hex',
  );
  const metadata = Buffer.concat([
    Buffer.from('457869660000', 'hex'),
    tiff,
    Buffer.from('2005:01:03 23:59:00\0'),
  ]);
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(metadata.length + 2, 2);
  const dated = {
    name: '2005.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([raw.subarray(0, 2), header, metadata, raw.subarray(2)]),
  };
  const batch = await page.evaluate(() =>
    Array.from({ length: 47 }, (_, i) => {
      const c = document.createElement('canvas');
      c.width = 120;
      c.height = 90;
      const ctx = c.getContext('2d');
      ctx.fillStyle = 'rgb(' + i * 5 + ',64,45)';
      ctx.fillRect(0, 0, 120, 90);
      return c.toDataURL('image/png').split(',')[1];
    }),
  );
  const input = batch.map((b, i) => ({
    name: '雪花❄' + i + '.png',
    mimeType: 'image/png',
    buffer: Buffer.from(b, 'base64'),
  }));
  input.push(dated, input[0], {
    name: 'bad.png',
    mimeType: 'image/png',
    buffer: Buffer.from('invalid'),
  });
  await page.setInputFiles('main > input[type=file]', input);
  await visible('.import');
  await page.waitForFunction(() => document.querySelectorAll('.queue .rowitem').length === 50);
  await page.waitForFunction(
    () => document.querySelector('.queue input[type=date]')?.value === '2005-01-03',
    null,
    { timeout: 4500 },
  );
  await page.fill('#batch-day', '2013-09-17');
  await button('补齐空白日期');
  await visible('button:has-text("撤回补填")');
  assert.equal(
    await page
      .locator('.queue input[type=date]')
      .evaluateAll((inputs) => inputs.filter((el) => el.value === '2013-09-17').length),
    47,
  );
  assert.equal(
    await page
      .locator('.queue input[type=date]')
      .evaluateAll((inputs) => inputs.filter((el) => el.value === '2005-01-03').length),
    1,
  );
  assert.equal(
    await page
      .locator('.queue input[type=date]')
      .evaluateAll((inputs) => inputs.filter((el) => !el.value).length),
    1,
  );
  await button('撤回补填');
  await visible('#batch-day');
  await shot('import-fill');
  console.log('bulk photo dates, preserved EXIF and skipped duplicate OK');
  await page.evaluate(() =>
    document.querySelectorAll('.queue input[type=date]').forEach((d, i) => {
      if (d.value) return;
      d.value = i % 2 ? '2005-01-03' : '2025-02-14';
      d.dispatchEvent(new Event('input', { bubbles: true }));
    }),
  );
  await button('确认导入');
  await visible('#app .toast button');
  await wait(500);
  assert.deepEqual(await invoke('check'), { photos: 49, entries: 4 });
  await button('撤销本批');
  await click('.confirm .primary');
  await wait(450);
  let data = await invoke('state');
  assert.equal(data.items.filter((e) => e.deleted).length, 2);
  await go('/manage/deleted-records');
  await click('.trash-list button:has-text("恢复")');
  await wait(200);
  data = await invoke('state');
  assert.equal(data.items.filter((e) => e.deleted).length, 1);

  console.log('import batch with duplicates and invalid image, undo and recover OK');
  await invoke('restorePick');
  await invoke('restore', { password: '438' }).catch(() => {});
  await unlock('438');
  await visible('.journey-viewport');
  assert.deepEqual(await invoke('check'), { photos: 1, entries: 2 });
  assert.equal(
    fs.readdirSync(path.join(copy, '年鉴资料')).filter((s) => s.endsWith('.mylife')).length,
    2,
  );
  await button('写一笔');
  await page.fill('textarea[aria-label=正文]', '在最后一行关掉窗口');
  await quit();
  await launch();
  await unlock('438');
  await visible('.journey-viewport');
  await button('继续书写');
  await visible('textarea[aria-label=正文]');
  assert.equal(await page.inputValue('textarea[aria-label=正文]'), '在最后一行关掉窗口');
  assert.equal((await invoke('check')).entries, 2);
  await quit();
  assert.deepEqual(errors, []);
  console.log('backup restored into new copy, immediate close, resume and offline checks OK');
}
run()
  .then(() => {
    fs.rmSync(target, { force: true, recursive: true, maxRetries: 4 });
    process.exit(0);
  })
  .catch(async (e) => {
    console.error(e, errors);
    if (page && !page.isClosed())
      console.log((await page.locator('body').innerText({ timeout: 2000 })).slice(-420));
    if (app) await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    process.exit(1);
  });
