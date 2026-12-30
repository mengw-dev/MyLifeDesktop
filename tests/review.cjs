const { _electron } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function run() {
  const src = fs.readFileSync('build/latest.txt', 'utf8').trim();
  const test = fs.mkdtempSync(path.resolve('build/review-check-'));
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
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.setBackgroundThrottling(false),
    );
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

    const visible = (selector) => p.waitForSelector(selector);
    const press = async (text) => {
      await p
        .getByRole('button', { name: text, exact: true })
        .first()
        .evaluate((el) => el.click());
      await wait(430);
    };
    await visible('.writer-login input');
    await size(1160, 680);
    await size(900, 744);
    await visible('.spray img');
    if (await p.locator('.lake.night').count()) await press('切换到白天');
    else await press('我知道了');
    await visible('.lake:not(.switching)');
    await wait(360);
    // 只比较枝叶，不把天空中独立的星光和萤火当成背景位移。
    await p.addStyleTag({content:'.lake .mote, .lake .stars {visibility:hidden}'});
    // 两个风摆极值。取同一组叶片、缝隙、山脊的小块来对比，只测树冠所在区域。
    async function frame(phase) {
      await p.evaluate(async (value) => {
        for (const el of document.querySelectorAll('.spray')) {
          const a = el.getAnimations()[0],
            t = a.effect.getTiming();
          a.pause();
          a.currentTime = t.delay + t.duration * value;
        }
        const leaves = [...document.querySelectorAll('.spray')];
        await Promise.all(leaves.map((el) => el.getAnimations()[0].ready));
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, phase);
      // 隐藏窗口首次 capturePage 会取到合成器的上一帧，先请求一次重绘。
      await wait(380);
      await app.evaluate(async ({ BrowserWindow }) => {
        await BrowserWindow.getAllWindows()[0].webContents.capturePage();
      });
      await wait(520);
      const png = await app.evaluate(async ({ BrowserWindow }) =>
        (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64'),
      );
      fs.writeFileSync(
        'build/proof-branches-' +
          ((await p.locator('.lake.night').count()) ? 'night' : 'day') +
          '-' +
          phase +
          '.png',
        Buffer.from(png, 'base64'),
      );
      return require('sharp')(Buffer.from(png, 'base64'))
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    }
    for (const light of ['day', 'night']) {
      if (light === 'night') {
        await press('切换到夜晚');
        await visible('.lake.night:not(.switching)');
        await wait(350);
      }
      const a = await frame(0.54),
        b = await frame(0.78);
      assert.equal(await p.locator('.spray').count(), 5);
      assert.ok(Math.abs(a.info.width - 902) <= 2 && Math.abs(a.info.height - 746) <= 2);
      const changed = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++)
          for (let i = x; i < x + w; i++) {
            const k = 3 * (j * a.info.width + i);
            if ([0, 1, 2].reduce((sum, c) => sum + Math.abs(a.data[k + c] - b.data[k + c]), 0) > 9) n++;
          }
        return n;
      };
      const movement = [
        [310, 40],
        [360, 123],
        [510, 180],
        [675, 220],
        [843, 219],
      ].map(([x, y]) => changed(x, y, 56, 55));
      const sky = [
        [305, 74],
        [362, 145],
        [515, 194],
        [673, 267],
        [841, 237],
      ].map(([x, y]) => changed(x, y, 6, 5));
      console.log('branches and gaps', a.info.width, a.info.height, movement, sky);
      assert.ok(movement.every((n) => n > 140));
      assert.ok(sky.every((n) => n <= 2));
    }
    await press('切换到白天');
    await visible('.lake:not(.switching)');
    await p.fill('.writer-login input', '12345678');
    await click('.writer-login .primary');
    await visible('.app-header');
    await wait(700);
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), false);
    await size(960, 510);
    await go('/manage/library?view=split&focusDate=2026-06-24');
    const reading = p.locator('.library-reading');
    const offset = () => reading.evaluate((el) => el.scrollTop);
    await reading.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await wait(400);
    const before = await offset();
    assert.ok(before > 20);
    await press('编辑记录');
    await visible('.diary-form');
    await click('.diary-form button:has-text("取消")');
    await visible('.library-reading');
    await wait(620);
    console.log('return to text', before, await offset());
    assert.ok(Math.abs(before - (await offset())) < 2);
    await press('编辑记录');
    await visible('.diary-form');
    const title = p.locator('.diary-form [aria-label="日记标题"]');
    await title.fill('校门外还有一段路 · 修改');
    await title.press('Control+s');
    await visible('.library-reading');
    await wait(700);
    console.log('return after save', before, await offset());
    assert.match(await p.innerText('.reading-header'), /修改/);
    assert.ok(Math.abs(before - (await offset())) < 2);
    // 对角线同宽高比缩放，卡片仍共用上下边线，正文换行不变。
    await size(1320, 730);
    await press('编辑记录');
    await visible('.diary-form');
    const geometry = () =>
      p.evaluate(() => {
        const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
        const list = rect('.catalog'),
          editor = rect('.sheet'),
          footer = rect('.form-actions');
        const content = document.querySelector('.manuscript-content');
        return {
          width: innerWidth,
          ratio: list.width / editor.width,
          top: list.top - editor.top,
          bottom: list.bottom - editor.bottom,
          footer: footer.bottom,
          scroll: content.scrollHeight - content.clientHeight,
          lines: rect('textarea[aria-label=正文]').height,
        };
      });
    const big = await geometry();
    await size(990, 548);
    const small = await geometry();
    console.log('proportional',big,small);
    for (const view of [big, small]) {
      assert.ok(Math.abs(view.top) < 1 && Math.abs(view.bottom) < 1);
      assert.ok(view.scroll <= 1);
    }
    assert.ok(Math.abs(big.width - small.width) < 6 && Math.abs(big.ratio - small.ratio) < 0.006);
    assert.ok(Math.abs(big.lines - small.lines) < 3);
    await p.fill('.diary-form textarea[aria-label=正文]', '这段文字用于测试滚动。'.repeat(450));
    await p.locator('.manuscript-content').evaluate((el) => (el.scrollTop = el.scrollHeight));
    const long = await geometry();
    assert.ok(long.scroll > 300 && Math.abs(long.footer - small.footer) < 1);
    await p.fill('.diary-form textarea[aria-label=正文]', '');
    await click('.diary-form button:has-text("取消")');
    await visible('.el-message-box');
    await click('.el-message-box .el-button--primary');
    await visible('.library-reading');
    await size(1320, 730);
    await click('.batch-number');
    await p.fill('#record-jump input', '101');
    await press('跳转');
    assert.match(p.url(), /page=6/);
    await click('.scope-trigger');
    await press('近30天');
    await press('应用筛选');
    const query = new URLSearchParams(p.url().split('?')[1]);
    assert.equal(Date.parse(query.get('to')) - Date.parse(query.get('from')), 29 * 86400000);
    await go('/timeline/day/2024-03-27');
    await click('.calendar-nav .date-trigger');
    await visible('.date-panel .day-dot');
    await press('取消');
    await go('/manage/months?year=2017&month=04');
    await press('写下本月回顾');
    const input = p.locator('.sheet-title input');
    const save = p.locator('.review-sheet footer .primary-link');
    assert.ok(await save.isDisabled());
    await input.fill('月度回顾验证');
    assert.ok(await save.isEnabled());
    await save.evaluate((el) => el.click());
    await visible('.review-title');
    await press('编辑回顾');
    assert.ok(await save.isDisabled());
    await input.fill('');
    await input.press('Control+s');
    await wait(400);
    assert.ok(await save.isDisabled());
    await input.fill('月度回顾验证');
    await press('取消');
    assert.equal(await p.innerText('.review-title'), '月度回顾验证');
    await click('.review-actions button:has-text("删除回顾")');
    await visible('.el-message-box');
    await click('.el-message-box button:has-text("删除回顾")');
    await visible('.review-body.is-empty');
    await go('/manage/years?year=2024');
    await click('a:has-text("翻看本年记录")');
    await visible('.tool-heading');
    assert.match(await p.innerText('.tool-heading'), /2024年记录/);
    await press('返回年度回顾');
    assert.match(p.url(), /years.*year=2024/);
    assert.deepEqual(errors, []);
    console.log('review regression passed');
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
