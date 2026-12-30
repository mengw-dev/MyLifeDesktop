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

    const inspect = async (name) => {
      await visible('.review-sheet textarea');
      await snap(name);
      const geometry = await p.locator('.review-sheet').evaluate((el) => {
        const save = el.querySelector('[type=submit]').getBoundingClientRect();
        const scroll = el.querySelector('.sheet-scroll');
        const b = el.getBoundingClientRect();
        return [
          innerWidth,
          innerHeight,
          Math.round(b.width),
          Math.round(b.height),
          scroll.scrollHeight - scroll.clientHeight,
          Math.round(save.bottom),
          el
            .querySelector('[type=submit]')
            .contains(document.elementFromPoint(save.x + 8, save.y + 10)),
        ];
      });
      console.log('layout', geometry.join(' '));
      if (!geometry[6]) errors.push(name + ' save hidden');
      if (geometry[4] > 1) errors.push(name + ' form overflow');
    };
    await go('/timeline?center=2024-05-18&scale=0.72');
    await click('.year-excerpt');
    await click('.review-line button');
    await inspect('year-write');
    await size(680, 480);
    await inspect('year-small');
    await click('.pick-moments');
    await visible('.candidate-highlights');
    await click('.candidate-highlights button:has-text("添加")');
    await visible('.selected-highlights li');
    await snap('year-pick');
    await click('.selected-highlights button:has-text("移除")');
    await click('button:has-text("完成挑选")');
    await wait(380);
    await click('.review-sheet footer button:has-text("取消")');
    await visible('.journey-viewport');
    await size(1160, 640);
    await go('/timeline?center=2024-05-18&scale=6');
    await click('button:has-text("翻阅这个月")');
    await click('.memory .review-line button');
    await size(680, 480);
    await inspect('month-small');
    await size(1160, 640);
    await inspect('month-write');
    await click('.review-sheet .proof');
    await visible('.el-dialog:has-text("长卷预览") .el-dialog__headerbtn');
    await p.keyboard.press('Escape');
    await wait(440);
    await visible('.memory .month-editor');
    await p.fill('.review-fields textarea', '这一月的微光。');
    await click('.review-sheet footer button:has-text("取消")');
    await click('.el-message-box button:has-text("继续编辑")');
    await wait(410);
    assert.equal(await p.inputValue('.review-fields textarea'), '这一月的微光。');
    await p.locator('.review-fields textarea').press('Control+s');
    await gone('.review-fields textarea');
    await wait(400);
    const saved = await p.evaluate(async () =>
      (await window.journal.invoke('state')).reviews.some((r) =>
        JSON.stringify(r).includes('这一月的微光。'),
      ),
    );
    if (!saved) errors.push('month not persisted');
    if (await p.locator('.memory-body').isVisible()) await click('.el-dialog__headerbtn');
    await wait(400);
    await go('/manage/months?year=2024&month=5');
    await click('.review-actions button:has-text("编辑回顾")');
    await inspect('month-record');
    await click('.review-sheet footer button:has-text("取消")');
    await go('/manage/years?year=2025');
    await click('.review-actions button:has-text("编辑回顾")');
    await size(1520, 800);
    await inspect('year-record');
    await click('.review-sheet footer button:has-text("取消")');
    await go('/manage/albums');
    await snap('gallery-night');
    await size(1160, 640);
    await snap('gallery-normal');
    assert.ok(await p.locator('.album-grid').evaluate(el=>el.scrollHeight-el.clientHeight<=2));
    await size(1520, 800);
    await go('/account/settings');
    await click('.preferences label:has-text("浅色")');
    await wait(450);
    await click('button:has-text("本机资料与隐私")');
    await click('button:has-text("打开资料设置")');
    await visible('.panel.settings');
    await snap('local-settings');
    if (await p.locator('#app main.dark').count()) errors.push('light settings');
    await click('button[aria-label="关闭设置"]');
    await go('/manage/albums');
    await snap('gallery-day');
    const checkAlbum = async () => {
      assert.equal(await p.locator('.media-card').count(), 8);
      assert.doesNotMatch(await p.innerText('.album-grid'), /\.webp/i);
      const extra = await p.locator('.album-grid').evaluate((el) => el.scrollHeight - el.clientHeight);
      console.log('album overflow', extra);
      if (extra > 2) errors.push('album overflow ' + extra);
    };
    await checkAlbum();
    await click('.album-search .book');
    await visible('.finder .hit');
    await snap('finder-light');
    await p.fill('.finder input', '不存在的日记-abc135');
    await visible('.still-lake button');
    await snap('search-miss');
    await click('.still-lake button');
    await visible('.finder .hit');
    assert.equal(await p.inputValue('.finder input'), '');
    await click('.finder .result-photo');
    await visible('.finder article img');
    assert.match(await p.innerText('.finder footer'), /在相册中打开/);
    await click('.finder footer .quiet-button');
    assert.ok(
      await p
        .locator('.result-photo')
        .first()
        .evaluate((el) => el === document.activeElement),
    );
    assert.equal(await p.locator('.finder .hit').count(), 24);
    await p.locator('.finder .hits').evaluate((el) => (el.scrollTop = el.scrollHeight));
    await visible('.finder .hit >> nth=25');
    await click('.finder .kinds button:has-text("照片")');
    await snap('finder-photos');
    await p.fill('.finder input', '校门');
    await click('.finder .hit');
    await visible('.finder article');
    await p.keyboard.press('Escape');
    await gone('.finder');
    await go('/manage/library');
    await snap('local-search');
    await p.fill('.lookup input', '校门');
    await click('.lookup .book');
    await visible('.finder .hit');
    assert.equal(await p.inputValue('.finder input'), '校门');
    await click('.finder .kinds button:has-text("日期与阶段")');
    await snap('finder-filter');
    await p.keyboard.press('Escape');
    await gone('.finder');
    assert.equal(await p.inputValue('.lookup input'), '校门');
    await go('/manage/albums');
    await size(680, 480);
    await snap('gallery-small');
    await checkAlbum();
    await click('.album-search .book');
    await visible('.finder .hit');
    await snap('finder-small');
    await p.keyboard.press('Escape');
    await gone('.finder');
    await go('/manage/years?year=2025');
    await click('.review-actions button:has-text("编辑回顾")');
    await inspect('year-light-small');
    await click('.review-sheet button:has-text("从相册选")');
    await visible('.photo-option');
    await click('.photo-option');
    await click('button:has-text("设为封面")');
    await wait(420);
    await p.fill('.review-sheet textarea', '春夏秋冬。'.repeat(950));
    await inspect('year-long');
    await p.locator('.review-sheet textarea').press('Control+Enter');
    await visible('.review-summary');
    assert.equal((await p.innerText('.review-summary')).length, 4750);
    assert.deepEqual(errors, []);
    console.log('Review and album checks passed');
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
