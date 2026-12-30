const { _electron } = require('playwright-core'),
  path = require('path'),
  fs = require('fs'),
  assert = require('node:assert/strict');
const packaged = process.argv.includes('--portable');
const target = packaged ? fs.mkdtempSync(path.resolve('build/测试副本-')) : '';
if (packaged) fs.cpSync(fs.readFileSync('build/latest.txt', 'utf8'), target, { recursive: true });
const root = path.resolve('build');
const executablePath = packaged
  ? path.join(target, 'MyLife.exe')
  : path.resolve('build/runtime/electron.exe');
async function run() {
  const app = await _electron.launch({
    executablePath,
    args: [...(packaged ? [] : ['.']), '--preview-hidden', '--force-device-scale-factor=1'],
    timeout: 15000,
  });
  const errors = [];
  app.process().stderr.on('data', (d) => console.log(d.toString().slice(0, 500)));
  app.on('window', (w) => w.on('crash', () => console.log('crash')));
  try {
    await app.evaluate(({ powerMonitor }) => {
      powerMonitor.getSystemIdleTime = () => 0;
    });
    const page = await app.firstWindow({ timeout: 12000 });
    page.setDefaultTimeout(7000);
    page.on('console', (m) => console.log(m.type(), m.text().slice(0, 470)));
    page.on('pageerror', (e) => errors.push(e.message));
    const wait = (n) => page.waitForTimeout(n);
    const visible = (selector) => page.waitForSelector(selector);
    const click = (selector) =>
      page
        .locator(selector)
        .first()
        .evaluate((b) => b.click());
    const button = (t) => click('button:has-text("' + t + '")');
    const shot = async (name) => {
      await wait(360);
      const data = await app.evaluate(async ({ BrowserWindow }) =>
        (await BrowserWindow.getAllWindows().at(-1).webContents.capturePage())
          .toPNG()
          .toString('base64'),
      );
      fs.writeFileSync(path.join(root, name + '.png'), Buffer.from(data, 'base64'));
    };
    const check = async () => {
      const s = await page.evaluate(() => window.journal.invoke('check'));
      console.log(s);
      return s;
    };
    await visible('.yearbook-opening .cover');
    await shot('welcome');
    await click('.cover-write');
    await visible('textarea[aria-label=正文]');
    await wait(200);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), '正文');
    await page.fill('textarea[aria-label=正文]', '走在树木的阴影中。');
    await page.fill('.writing-title', '不通勤以后也想出门走一段');
    await page.fill('input[aria-label=标签]', '夏天');
    await page
      .locator('.diary-form input[type=file]')
      .first()
      .setInputFiles('assets/scenes/lake-day.jpg');
    await page.waitForSelector('.attached-item', { state: 'attached' });
    await shot('editor');
    await click('.diary-form [type=submit]');
    await page.waitForSelector('.diary-form', { state: 'detached' });
    const state = () => page.evaluate(() => window.journal.invoke('state'));
    const [row] = (await state()).items;
    assert.equal(row.tags, '夏天');
    assert.equal(row.photos.length, 1);
    const go = async (path) => {
      await page.evaluate(
        (path) =>
          document.querySelector('#reader').__vue_app__.config.globalProperties.$router.push(path),
        path,
      );
      await wait(450);
    };
    await go('/timeline/day/' + row.date);
    await visible('.day-content img');
    await shot('book');
    await button('写下「后来」');
    await page.fill('textarea[aria-label=后来]', '后来我又走过了这里。');
    await button('保存后来');
    await wait(500);
    assert.equal((await state()).items[0].later[0].text, '后来我又走过了这里。');
    await click('[aria-label="折起这一页"]');
    await wait(400);
    assert.ok((await state()).items[0].star);
    await click('header [aria-label="装帧与设置"]');
    await button('本机资料与隐私');
    await button('打开隐私设置');
    await visible('.settings');
    await page.focus('[aria-label="关闭设置"]');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('.panel.settings')));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.settings', { state: 'detached' });
    await button('打开隐私设置');
    await visible('.settings');
    assert.equal((await page.evaluate(() => window.journal.invoke('status'))).demo, false);
    await shot('proof-password-modes');
    await page.fill('[aria-label="新密码"]', '35');
    await page.fill('[aria-label="再次输入新密码"]', '35');
    await button('保存编辑密码');
    await visible('.lock-now');
    await click('.lock-now');
    await visible('.writer-login input');
    assert.equal(await page.locator('.sample-hint').count(), 0);
    await shot('proof-personal-login');
    await page.fill('.writer-login input', '35');
    await click('.writer-login .primary');
    await visible('.journey-viewport');
    await click('header [aria-label="装帧与设置"]');
    await button('本机资料与隐私');
    await button('打开隐私设置');
    await visible('.settings');
    await page.fill('[aria-label="当前密码"]', '35');
    await button('关闭密码保护…');
    await button('确认关闭密码保护');
    await page.waitForSelector('.settings', { state: 'detached' });
    await button('打开隐私设置');
    await visible('.settings');
    await button('阅读也需密码');
    await page.fill('[placeholder^="新密码"]', 'testing-phrase');
    await page.fill('[placeholder^="再次输入"]', 'incorrect-confirmation');
    await button('生成离线备用码');
    await visible('.settings [role=alert]');
    assert.match(await page.innerText('.settings [role=alert]'), /不一致/);
    assert.equal(await page.locator('.settings code').count(), 0);
    await page.fill('[placeholder^="再次输入"]', 'testing-phrase');
    await button('生成离线备用码');
    await visible('code');
    const recovery = await page.locator('code').innerText();
    if (packaged) fs.writeFileSync(path.join(target, 'test-only.key'), recovery);
    await click('.settings input[type=checkbox]');
    await button('设置年鉴密码');
    await page.waitForSelector('.settings', { state: 'detached' });
    await visible('.lock-now');
    await click('.lock-now');
    await visible('.unlock input');
    await wait(500);
    await page.fill('.unlock input', 'testing-phrase');
    await click('.unlock .primary');
    await visible('.journey-viewport');
    assert.equal((await check()).photos, 1);

    // Lock while a search preview is open over an unsaved page.
    await click('.write-today');
    const bodyField = 'textarea[aria-label=正文]';
    await visible(bodyField);
    await page.fill(bodyField, '锁定前正在写的这一句。');
    await page.keyboard.press('Control+f');
    await visible('.finder input');
    await page.fill('.finder input', '不通勤');
    await click('.finder .hit');
    await visible('.finder article');
    await page.keyboard.press('Control+l');
    await visible('.unlock input');
    assert.equal(await page.locator('.finder, .diary-form, .library-reading').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /不通勤|正在写的这一句/);
    await page.fill('.unlock input', 'testing-phrase');
    await click('.unlock .primary');
    await visible('.write-today:has-text("继续书写")');
    await click('.write-today');
    await visible(bodyField);
    assert.equal(await page.inputValue(bodyField), '锁定前正在写的这一句。');
    assert.equal((await state()).items.length, 1);
    console.log('lock during preview and draft recovery OK');
    await click('.diary-form button:has-text("取消")');
    await visible('.el-message-box .keep-current');
    await wait(320);
    assert.ok(await page.evaluate(() => document.activeElement.matches('.keep-current')));
    await page.keyboard.press('Enter');
    await page.waitForSelector('.el-message-box', { state: 'hidden' });
    assert.equal(await page.inputValue(bodyField), '锁定前正在写的这一句。');
    await click('.diary-form button:has-text("取消")');
    await click('.el-message-box button:has-text("放弃修改")');
    await visible('.write-today:has-text("写一笔")');
    console.log('safe default and explicit discard OK');
    console.log('errors', errors);
    assert.deepEqual(errors, []);
    if (packaged) {
      // Flush pending settings changes through the real window-close path before copying.
      const exit = app.waitForEvent('close', { timeout: 8500 });
      await app
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
        .catch(() => {});
      await exit;
      fs.writeFileSync('build/portable-tested.txt', target);
    }
  } catch (e) {
    console.error('errors', errors);
    const p = app.windows()[0];
    if (p) console.log((await p.locator('body').innerText()).slice(-140));
    throw e;
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
  }
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
