const { _electron } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function run() {
  const src = fs.readFileSync('build/latest.txt', 'utf8').trim();
  const test = fs.mkdtempSync(path.resolve('build/demo-check-'));
  fs.cpSync(src, test, { recursive: true });
  fs.mkdirSync(path.join(test, '年鉴资料'));
  fs.writeFileSync(path.join(test, '体验年鉴.txt'), '独立样本');
  fs.copyFileSync('build/大学四年-示例.mylife', path.join(test, '年鉴资料', '我的年鉴.mylife'));
  require('node:child_process').execFileSync(process.execPath, [
    '--experimental-sqlite',
    'tools/prepare-demo.cjs',
    path.join(test, '年鉴资料', '我的年鉴.mylife'),
  ]);
  const app = await _electron.launch({
    executablePath: path.join(test, 'MyLife.exe'),
    args: ['--preview-hidden', '--force-device-scale-factor=1.25'],
    timeout: 15000,
  });
  try {
    const p = await app.firstWindow();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('network request');
    });
    const wait = (n) => p.waitForTimeout(n);
    const go = async (path) => {
      await p.evaluate(
        (path) =>
          document.querySelector('#reader').__vue_app__.config.globalProperties.$router.push(path),
        path,
      );
      await wait(620);
    };
    const size = async (w, h) => {
      await app.evaluate(
        ({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h),
        [w, h],
      );
      await wait(460);
    };
    const click = (s) =>
      p
        .locator(s)
        .first()
        .evaluate((b) => b.click());
    const snap = async (name) => {
      await wait(380);
      const dimensions = await p.evaluate(() => [
        innerWidth,
        innerHeight,
        document.documentElement.scrollWidth,
        location.hash,
        document.querySelector('#reader').innerText.slice(0, 78),
      ]);
      console.log(name, dimensions.join(' ').replaceAll('\n', ' '));
      assert.ok(dimensions[2] <= dimensions[0] + 1);
      const data = await app.evaluate(async ({ BrowserWindow }) =>
        (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64'),
      );
      fs.writeFileSync('build/proof-' + name + '.png', Buffer.from(data, 'base64'));
    };

    const call = (op, arg) => p.evaluate(([op, arg]) => window.journal.invoke(op, arg), [op, arg]);
    const visible = (s) => p.waitForSelector(s);
    const press = (s) => p.getByRole('button', { name: s, exact: true }).first().click();
    await visible('.sample-hint');
    await size(1152, 660);
    await visible('.orb-guide');
    if (await p.locator('.lake.night').count()) await press('切换到白天');
    else await press('我知道了');
    assert.equal(await p.locator('.orb-guide').count(),0);
    await wait(2750);
    const leaf = p.locator('.spray').nth(2);
    const start = await leaf.evaluate(el => getComputedStyle(el).transform);
    await wait(680);
    assert.notEqual(await leaf.evaluate(el => getComputedStyle(el).transform), start);
    await press('切换到夜晚');
    await wait(820);
    await snap('gate-dusk');
    await wait(1450);
    await snap('gate-night');
    await press('切换到白天');
    await snap('gate-switch');
    await wait(2400);
    await snap('gate-light');
    assert.equal((await call('status')).appearance.guided,true);
    assert.match(await p.innerText('.sample-hint'), /12345678/);
    await p.fill('.writer-login input', 'incorrect');
    await press('显示密码');
    assert.equal(await p.locator('.writer-login input').getAttribute('type'), 'text');
    await p.locator('.writer-login input').blur();
    assert.equal(await p.locator('.writer-login input').getAttribute('type'), 'password');
    await click('.writer-login .primary');
    await visible('.writer-login [role=alert]');
    await press('忘记密码？');
    await press('开始等待 24 小时');
    await visible('.writer-login [role=status]');
    const at = (await call('status')).resetAt;
    assert.ok(Math.abs(at - Date.now() - 86400000) < 8000);
    await assert.rejects(call('resetWriter', { pass: 'notyet123' }));
    await press('直接阅读');
    await visible('.day-photo img');
    assert.equal((await call('state')).items.length, 1480);
    for (const op of [
      'prefs',
      'save',
      'writer',
      'password',
      'stagePhoto',
      'metadata',
      'review',
      'removeReview',
      'purge',
      'import',
      'export',
      'quick',
      'restorePick',
      'cancelReset',
      'backup',
    ]) {
      await assert.rejects(call(op, {}), /只读浏览/);
    }
    await go('/timeline?center=2024-05-18&scale=6');
    await visible('.chapter-title h1');
    assert.equal(await p.locator('.chapter-title .book-text').count(), 0);
    await go('/timeline/day/2022-09-13');
    await visible('.day-content');
    assert.equal(await p.locator('.day-leaf .edit,.page-corner').count(), 0);
    await snap('gate-guest');
    await click('.lock-now');
    await visible('.signin');
    await p.fill('.signin input', '12345678');
    await click('.signin .primary');
    await visible('.lock-now:has-text("退出编辑")');
    assert.match(p.url(), /2022-09-13/);
    assert.equal((await call('status')).guest, false);
    await snap('gate-writing');
    await go('/timeline?center=2024-05-18&scale=6');
    await visible('.chapter-title .book-text');
    await click('.chapter-title .book-text');
    await p.fill('.letter-input', '山间的风');
    await p.keyboard.press('Enter');
    await visible('.chapter-title h1:has-text("山间的风")');
    await click('.chapter-title .book-text');
    await p.fill('.letter-input', '不保存');
    await p.keyboard.press('Escape');
    await visible('.chapter-title h1:has-text("山间的风")');
    await snap('custom-heading');
    await go('/timeline?center=2025-05-18&scale=6');
    await visible('.chapter-title h1:has-text("这一年的片段")');
    await go('/timeline?center=2024-05-18&scale=6');
    await visible('.chapter-title h1:has-text("山间的风")');
    await click('.close-book');
    await visible('.yearbook-opening .cover');
    await wait(1300);
    await click('.cover');
    await visible('.yearbook-opening .next');
    await wait(1150);
    await click('.letter h2 .book-text');
    await p.fill('.letter-input', '写给十年后的我');
    await p.keyboard.press('Enter');
    await click('.letter p .book-text');
    await p.fill('.letter-input', '旁边的山还在吗？');
    await p.keyboard.press('Escape');
    await visible('.letter p .book-text');
    assert.doesNotMatch(await p.innerText('.letter p'), /旁边的山/);
    await click('.letter p .book-text');
    await p.fill('.letter-input', '还记得那年初秋，\n一起走过的那条小路吗？');
    await p.locator('.letter-input').blur();
    await wait(500);
    const title = await p.locator('.letter h2 .book-text').boundingBox();
    const message = await p.locator('.letter p .book-text').boundingBox();
    assert.ok(title.height > 20 && message.y >= title.y + title.height);
    await snap('custom-letter');
    const saved = (await call('state')).settings;
    assert.equal(saved.reader['mylife.theme'], 'light');
    assert.equal(saved.dedicationTitle, '写给十年后的我');
    assert.equal(saved.dedication, '还记得那年初秋，\n一起走过的那条小路吗？');
    assert.equal(saved.yearTitles['year-2024'], '山间的风');
    await click('.yearbook-opening .next');
    await visible('.journey-star');
    await wait(1100);
    await snap('opening-star');
    await wait(4500);
    await go('/timeline?center=2024-05-18&scale=0.72');
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.journey-viewport').length === 1 &&
        !document.querySelector('.journey-viewport.opening'),
    );
    const rect = await p.locator('.journey-viewport').boundingBox();
    await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    const levels = new Set();
    for (const delta of [
      -230, -230, -230, -230, -230, -230, -230, -230, 230, 230, 230, 230, 230, 230, 230, 230,
    ]) {
      await p.mouse.wheel(0, delta);
      await wait(260);
      const box = await p.locator('.journey-viewport').boundingBox();
      const heading = await p.innerText('.chapter-title h1');
      assert.ok(
        Math.abs(box.height - rect.height) < 1 && Math.abs(box.y - rect.y) < 1,
        JSON.stringify({ heading, rect, box }),
      );
      if (!levels.has(heading)) {
        levels.add(heading);
        await snap('gate-zoom-' + levels.size);
      }
    }
    assert.ok(levels.size >= 3, JSON.stringify([...levels]));
    console.log('stable zoom', rect.y, rect.height, [...levels]);
    await go('/manage/albums');
    await visible('.app-header');
    await go('/account/settings');
    await click('.preferences label:has-text("深色")');
    await wait(570);
    await click('.lock-now');
    await visible('.unlock .sample-hint');
    await visible('.lake.night');
    assert.equal(await p.locator('.orb-guide').count(), 0);
    assert.equal((await call('status')).resetAt, at);
    await visible('.writer-login [role=status]');
    await p.fill('.writer-login input', '12345678');
    await click('.writer-login .primary');
    await visible('.journey-viewport');
    await go('/account/settings');
    await click('.preferences label:has-text("浅色")');
    await wait(520);
    await call('cancelReset');
    assert.equal((await call('status')).resetAt, null);
    await call('writer', { current: '12345678', pass: 'another-password' });
    await click('.lock-now');
    await visible('.unlock input');
    await visible('.lake:not(.night)');
    assert.equal(await p.locator('.sample-hint').count(), 0);
    await assert.rejects(call('unlock', { password: '12345678' }));
    await p.fill('.writer-login input', 'another-password');
    await click('.writer-login .primary');
    await visible('.journey-viewport');
    assert.deepEqual(errors, []);
    console.log('demo login, read only, reset, edition and in-place upgrade passed');
  } catch (error) {
    console.log(
      'failure',
      await (
        await app.firstWindow()
      )
        .locator('body')
        .innerText()
        .then((s) => s.slice(-490)),
    );
    throw error;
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
