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
    await snap('home');
    await go('/timeline?center=2026-01-01&scale=0.52');
    await snap('years');
    const years = await p
      .locator('.journey-node.year')
      .evaluateAll((ns) => ns.map((n) => n.getAttribute('aria-label')));
    console.log(years);
    assert.ok(years.length > 1 && years.every((t) => !t?.match(/202[7-9]|203/)));
    const area = await p.locator('.journey-viewport').boundingBox();
    const excerpt = await p.locator('.year-excerpt').boundingBox();
    const x = area.x + area.width / 2,
      y = excerpt.y + excerpt.height / 2;
    assert.ok(
      await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.year-excerpt'), [x, y]),
    );
    const center = () =>
      p.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('center'));
    const before = await center();
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 170, y, { steps: 9 });
    await p.mouse.move(x - 92, y, { steps: 6 });
    await wait(180);
    await p.mouse.up();
    await wait(620);
    console.log('boundary reverse', before, await center());
    assert.ok((await center()) < before);
    await p.mouse.move(x, area.y + area.height * 0.16);
    await p.mouse.down();
    await p.mouse.move(x + 102, area.y + area.height * 0.16, { steps: 8 });
    await wait(120);
    await p.mouse.up();
    await wait(550);
    assert.ok((await center()) < '2025-06-01');
    await p.mouse.wheel(0, -157);
    await wait(950);
    assert.ok(
      await p.evaluate(() => +new URLSearchParams(location.hash.split('?')[1]).get('scale') > 0.52),
    );
    await go('/timeline/year/2026/month/6?center=2026-06-24&scale=90');
    await snap('rain');
    assert.ok(await p.locator('.weather-glass.rain').count());
    await go('/timeline/day/2025-08-21');
    await snap('day');
    assert.match(await p.locator('.folio-number').innerText(), /1390/);
    await click('.page-turn.next');
    await wait(800);
    assert.ok(p.url().includes('08-22'));
    await go('/manage/library?view=catalog');
    await snap('library');
    await click('button:has-text("简洁")');
    await snap('simple');
    await go('/search?q=阴影');
    await snap('search');
    assert.deepEqual(
      (await p.locator('.type-filter label').allInnerTexts()).map((t) => t.trim()),
      ['全部', '日记', '事件', '照片'],
    );
    assert.match(await p.locator('.search-results').innerText(), /阴影/);
    await go('/manage/albums');
    await snap('album');
    await click('.media-card');
    await p.waitForSelector('.detail-img');
    await wait(300);
    await snap('photo');
    await click('.photo-day');
    await p.waitForSelector('.day-content');
    assert.ok(p.url().includes('/timeline/day/2026-06-24'));
    await wait(550);
    await go('/account/settings');
    await snap('settings');
    await click('button:has-text("长卷风景")');
    await p.waitForSelector('.scene-picker');
    assert.equal(await p.locator('.scene-picker > label').count(), 4);
    await click('.scene-picker label:has-text("湖畔")');
    for (const [w, h] of [
      [1138, 628],
      [1010, 612],
      [680, 480],
      [620, 416],
      [1536, 794],
    ]) {
      await size(w, h);
      await snap('scene-' + w);
      const layout = await p.evaluate(() => {
        const el = document.querySelector('.settings-layout');
        return {
          body: document.documentElement.scrollHeight - innerHeight,
          inside: el.scrollHeight - el.clientHeight,
          last: document.querySelector('.motion-row').getBoundingClientRect().bottom - innerHeight,
        };
      });
      console.log('fit', w, h, layout);
      assert.ok(layout.body <= 0 && layout.inside <= 0 && layout.last <= 0, JSON.stringify(layout));
    }
    await size(1138, 628);
    await click('.scene-picker label:has-text("花下石阶")');
    await go('/manage/library?view=split');
    await snap('read-1138');
    assert.ok(
      await p
        .locator('.library-reading')
        .first()
        .evaluate((el) => el.scrollHeight <= el.clientHeight),
    );
    await go('/manage/library/diary/new');
    await snap('write');
    await size(680, 480);
    await snap('small-editor');
    assert.ok(
      await p.locator('.diary-form').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
    );
    await go('/timeline/day/2025-08-21');
    await snap('small-reader');
    assert.ok(
      await p.evaluate(
        () => document.querySelector('.page-nav').getBoundingClientRect().bottom <= innerHeight + 2,
      ),
    );
    await size(1010, 612);
    await snap('mid-reader');
    await size(1360, 800);
    await snap('wide-reader');
    // Native Windows maximize may surface even an offscreen test window.
    if (process.argv.includes('--window-controls')) {
      await size(1138, 660);
      await go('/search');
      const mode = async (maximized) => {
        await app.evaluate(({ BrowserWindow }, maximized) => {
          const win = BrowserWindow.getAllWindows()[0];
          if (maximized) win.maximize();
          else win.unmaximize();
        }, maximized);
        await wait(800);
        assert.equal(
          await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized()),
          maximized,
        );
        return p.evaluate(() => {
          const bar = document.querySelector('#caption');
          const page = document.querySelector('.search-page');
          const overlay = navigator.windowControlsOverlay?.getTitlebarAreaRect();
          return {
            width: innerWidth,
            height: page.offsetHeight,
            rows: Array.from(document.querySelectorAll('.hit-row'), (row) => row.innerText).join('|'),
            overflow: document.documentElement.scrollHeight - innerHeight,
            bar: bar.offsetHeight,
            overlay: overlay?.height,
            tint: bar.style.backgroundColor,
          };
        });
      };
      for (let i = 0; i < 2; i++) {
        const full = await mode(true);
        if (!i) await snap('max');
        const restored = await mode(false);
        if (!i) await snap('restored');
        console.log(
          'window-fit',
          full.width,
          full.height,
          restored.width,
          restored.height,
          restored.bar,
          restored.overlay,
        );
        assert.ok(
          Math.abs(full.width - restored.width) < 9 && Math.abs(full.height - restored.height) < 9,
        );
        assert.ok(Math.abs(restored.bar - restored.overlay) <= 2);
        assert.equal(restored.overflow, 0);
        assert.ok(full.rows.length > 0);
        assert.equal(restored.rows, full.rows);
      }
    }
    await go('/account/settings');
    await click('.preferences label:has-text("浅色")');
    await wait(500);
    const tint = () => p.locator('#caption').evaluate((el) => el.style.backgroundColor);
    const light = await tint();
    await snap('frame-light');
    await click('.preferences label:has-text("深色")');
    await wait(500);
    assert.notEqual(await tint(), light);
    await snap('frame-dark');
    assert.deepEqual(errors, []);
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
  }
}
run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
