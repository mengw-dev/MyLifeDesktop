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
    await p.waitForSelector('.day-photo img');
    const state = await p.evaluate(() => window.journal.invoke('state'));
    assert.equal(state.items.length, 1480);
    assert.equal(new Set(state.items.map((e) => e.date)).size, 1390);
    assert.equal(state.reviews.length, 51);
    assert.equal((await p.evaluate(() => window.journal.invoke('check'))).photos, 280);
    await wait(750);

    const visible = (selector) => p.waitForSelector(selector);
    const gone = (selector) => p.waitForSelector(selector, { state: 'hidden' });
    await go('/timeline?center=2024-05-18&scale=0.72');
    await visible('.year-excerpt');
    await snap('annual-home');
    const camera = () =>
      p.locator('.journey-viewport').evaluate((n) => [n.dataset.center, Number(n.dataset.scale)]);
    const current = () => p.evaluate(() => location.hash);
    const from = await camera();
    await click('.year-excerpt');
    await visible('.memory .review-line');
    await snap('annual-preview');
    await click('.review-line button');
    await visible('.review-fields textarea');
    await click('button:has-text("取消")');
    await visible('.year-excerpt');
    assert.deepEqual(await camera(), from);
    await go('/timeline?center=2024-05-18&scale=6');
    await click('button:has-text("翻阅这个月")');
    await visible('.memory .fragment');
    await snap('monthly-preview');
    await click('.memory .dialog-actions button');
    await wait(1100);
    assert.equal(await p.locator('.journey-viewport').getAttribute('data-level'), 'day');
    await go('/timeline/day/2022-09-13');
    await visible('.day-content.paired');
    await snap('paired');
    const top = await p.evaluate(() =>
      [...document.querySelectorAll('#reader .day-heading time,#reader .paired .day-leaf header')].map(
        (el) => el.getBoundingClientRect().top,
      ),
    );
    console.log('day & headers', top);
    assert.ok(top[2] < top[1] - 24);
    await p.keyboard.press('Control+f');
    await visible('.finder input');
    await wait(330);
    console.log('focus', await p.evaluate(() => document.activeElement.outerHTML.slice(0, 130)));
    await p.keyboard.type('2022-09');
    assert.equal(await p.inputValue('.finder input'), '2022-09');
    await p.fill('.finder input', '校门');
    await visible('.finder .hit');
    await snap('quick-find');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await visible('.finder article');
    await click('.finder footer .quiet-button');
    assert.ok(
      await p
        .locator('.finder .hit')
        .nth(1)
        .evaluate((el) => document.activeElement === el),
    );
    await click('.finder .hit');
    await visible('.finder article');
    await p.keyboard.press('Escape');
    await gone('.finder');
    assert.match(await current(), /2022-09-13/);
    await go('/timeline?center=2024-05-18&scale=6');
    await click('.write-today');
    await visible('.writing-sheet textarea[aria-label=正文]');
    await snap('fresh');
    assert.equal(await p.locator('.writing-sheet .date-trigger').count(), 1);
    const field = 'textarea[aria-label=正文]';
    assert.equal(await p.inputValue(field), '');
    await p.fill(field, '走过河边，那些树还在。');
    await p.keyboard.press('Control+f');
    await visible('.finder input');
    await p.fill('.finder input', '校门');
    await click('.finder .hit');
    await click('.app-scroll-dialog .el-dialog__headerbtn');
    await gone('.finder');
    assert.equal(await p.inputValue(field), '走过河边，那些树还在。');
    await p.waitForSelector('.kept-note:has-text("保留")');
    await p.reload();
    await visible('.write-today:has-text("继续书写")');
    await click('.write-today');
    await visible(field);
    assert.equal(await p.inputValue(field), '走过河边，那些树还在。');
    await size(680, 480);
    await snap('fresh-small');
    assert.ok(
      await p.locator('.empty-photos .add-photo button').evaluate((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.bottom < innerHeight &&
          document.elementFromPoint(box.x + 10, box.y + 12)?.closest('button') === el
        );
      }),
    );
    await p.keyboard.press('Control+s');
    await visible('#reader .day-content:has-text("那些树还在")');
    await size(1160, 680);
    await go('/timeline/day/2022-09-13');
    await click('.book-actions .popover-trigger');
    await click('.create-kinds .diary');
    await visible('.writing-sheet');
    assert.equal(await p.inputValue(field), '');
    await p.fill(field, '同一天下午，后来我又走过操场。');
    await p.keyboard.press('Control+s');
    await visible('#reader .day-content:has-text("同一天下午")');
    const entries = (await p.evaluate(() => window.journal.invoke('state'))).items.filter(
      (e) => e.date === '2022-09-13',
    );
    assert.equal(entries.length, 3);
    await go('/manage/library?view=split');
    await click('.catalog-records .reading-row >> nth=8');
    await wait(450);
    const savedLibrary = await current();
    const listTop = () => p.locator('.catalog-records').evaluate((el) => el.scrollTop);
    await p.locator('.catalog-records').evaluate((el) => (el.scrollTop = 330));
    const savedOffset = await listTop();
    await p.keyboard.press('Control+f');
    await visible('.finder input');
    await p.waitForFunction(() => document.activeElement?.matches('.finder input'));
    await p.keyboard.press('Escape');
    await gone('.finder');
    await p.fill('.lookup input', '校门');
    await p.keyboard.press('Enter');
    await wait(500);
    await p.waitForFunction(() => CSS.highlights.has('record-match'), null, { timeout: 2500 });
    await snap('library-match');
    await click('[aria-label=结束记录搜索]');
    await wait(350);
    assert.equal(await p.inputValue('.lookup input'), '');
    assert.equal(await current(), savedLibrary);
    assert.ok(Math.abs((await listTop()) - savedOffset) < 2);
    assert.ok(await p.evaluate(() => !CSS.highlights.has('record-match')));
    await go('/manage/albums?page=2&pageSize=50');
    const albumTop = await p.locator('.album-grid').evaluate((el) => (el.scrollTop = 385));
    await p.keyboard.press('Control+f');
    await visible('.finder input');
    await p.waitForFunction(() => document.activeElement?.matches('.finder input'));
    await p.keyboard.press('Escape');
    await gone('.finder');
    await p.fill('.album-search input', '校门');
    await p.keyboard.press('Enter');
    await wait(420);
    assert.match(await current(), /q=/);
    await p.keyboard.press('Escape');
    await wait(550);
    assert.match(await current(), /page=2/);
    assert.ok(Math.abs((await p.locator('.album-grid').evaluate((el) => el.scrollTop)) - albumTop) < 2);
    await click('.album-search button:has-text("搜全书")');
    await visible('.finder input');
    await p.keyboard.press('Escape');
    await gone('.finder');
    await p.locator('.media-card').nth(12).click();
    await visible('.photo-day');
    const returnAlbum = await current();
    const beforeReading = await p.locator('.album-grid').evaluate((el) => el.scrollTop);
    assert.match(returnAlbum, /photo=/);
    await click('.photo-day');
    await visible('.book-nav button:has-text("返回相册")');
    assert.match(await current(), /focusId=/);
    await click('.book-nav button:has-text("返回相册")');
    await visible('.photo-day');
    assert.equal(await current(), returnAlbum);
    await wait(380);
    assert.ok(
      Math.abs((await p.locator('.album-grid').evaluate((el) => el.scrollTop)) - beforeReading) < 2,
    );
    await click('.app-scroll-dialog .el-dialog__headerbtn');
    await gone('.photo-day');
    console.log('album to exact entry and back to photo OK');
    await go('/manage/years?year=2024');
    await visible('.review-cover img');
    await click('[aria-label=下年]');
    await wait(550);
    await snap('annual-review');
    assert.equal(await p.locator('.review-cover img').count(), 1);
    await go('/manage/months?year=2024&month=5');
    await visible('.review-cover img');
    await click('[aria-label=下月]');
    await wait(550);
    await snap('monthly-review');
    assert.equal(await p.locator('.review-cover img').count(), 1);
    await go('/timeline?center=2024-05-18&scale=0.72');
    await click('.close-book');
    await visible('.reading-mark svg');
    await wait(140);
    await snap('star');
    await visible('.yearbook-opening .cover');
    await go('/account/settings');
    await click('.preferences label:has-text("浅色")');
    await wait(410);
    await go('/timeline?center=2024-05-18&scale=0.72');
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), false);
    await click('.close-book');
    await visible('.reading-mark svg');
    await wait(140);
    await snap('star-light');
    await visible('.yearbook-opening .cover');
    assert.deepEqual(errors, []);
    console.log('desk design regression passed');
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
