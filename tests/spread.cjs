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

    const points = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('.paired :is(.day-leaf, .inline-editor)')]
          .filter((el) => el.offsetWidth)
          .map((el) =>
            [
              'header,.diary-heading,.event-meta',
              'h2,.writing-title',
              '.text,.prose,textarea[aria-label=正文],.event-description',
            ].flatMap((q) => {
              const box = el.querySelector(q)?.getBoundingClientRect();
              return box ? [Math.round(box.x), Math.round(box.y)] : [];
            }),
          ),
      );
    for (const day of ['2022-09-13', '2025-07-24']) {
      await go('/timeline/day/' + day);
      await visible('.day-content.paired');
      await wait(420);
      await snap('read-' + day);
      const before = await points();
      assert.deepEqual(
        before.map((row) => row.length),
        [6, 6],
      );
      console.log(day, before);
      await p.locator('.paired .edit').nth(1).click();
      await visible('.inline-editor textarea');
      await snap('right-' + day);
      assert.deepEqual(await points(), before);
      assert.equal(await p.locator('.day-record-dialog').count(), 0);
      await click('.inline-editor button:has-text("取消")');
      await gone('.inline-editor');
    }

    await go('/timeline/day/2022-09-13');
    await visible('.paired .edit');
    await wait(350);
    const eventBefore = await points();
    await click('.paired .edit');
    await visible('.event-editor textarea');
    await snap('event-inline');
    assert.deepEqual(await points(), eventBefore);
    await p.locator('.paired .edit:visible').click();
    await visible('.inline-editor .diary-form');
    await p.locator('.paired .edit:visible').click();
    await visible('.event-editor .event-description');
    await p.fill('.event-description', '第一天，领取军训服装。');
    await p.locator('.paired .edit:visible').click();
    await visible('.switch-edit');
    await click('.switch-edit button:has-text("继续编辑")');
    assert.equal(await p.inputValue('.event-description'), '第一天，领取军训服装。');
    await p.locator('.paired .edit:visible').click();
    await snap('switch-protect');
    await click('.switch-edit button:has-text("保存并切换")');
    await visible('.inline-editor .diary-form');
    await visible('.day-leaf:has-text("领取军训服装")');
    await p.locator('.paired .edit:visible').click();
    await visible('.event-editor .event-description');
    assert.equal(await p.inputValue('.event-description'), '第一天，领取军训服装。');
    await click('.event-editor button:has-text("取消")');
    await gone('.event-editor');
    await click('.book-actions .popover-trigger');
    await visible('.create-kinds .event');
    await click('.create-kinds .event');
    await visible('.day-record-dialog .event-form');
    await snap('event-form');
    await click('.day-record-dialog button:has-text("取消")');
    await gone('.day-record-dialog');
    await go('/manage/library?view=split');
    await visible('button:has-text("编辑记录")');
    await click('button:has-text("编辑记录")');
    await visible('.preview-link button');
    await snap('diary-focus');
    const body = p.locator('textarea[aria-label=正文]');
    const box = await body.boundingBox();
    assert.equal(await p.locator('.preview-rail, .timeline-preview').count(), 0);
    await click('.preview-link button');
    await click('.preview-link .open-proof');
    await visible('.timeline-preview');
    await snap('diary-preview');
    assert.deepEqual(await body.boundingBox(), box);
    await p.keyboard.press('Escape');
    await gone('.timeline-preview');
    assert.deepEqual(await body.boundingBox(), box);
    await size(780, 520);
    await click('.preview-link button');
    await click('.preview-link .open-proof');
    await visible('.timeline-preview');
    await snap('preview-small');
    await p.keyboard.press('Escape');
    await gone('.timeline-preview');
    await size(1286, 741);
    await go('/manage/albums');
    await visible('.media-card');
    await p.locator('.media-card').nth(2).click();
    await visible('.photo-day');
    await snap('photo-note');
    await click('.album-print button:has-text("翻看背面")');
    await visible('.album-print .flipped');
    await click('.album-print button:has-text("翻回正面")');
    await click('.edit-photo');
    await visible('#album-photo-description');
    await snap('photo-change');
    await click('button:has-text("取消修改")');
    await visible('.edit-photo');
    await size(720, 500);
    await snap('photo-small');
    await click('.edit-photo');
    await visible('#album-photo-description');
    await p.fill('#album-photo-description', '九月的风');
    await click('button:has-text("保存照片资料")');
    await visible('.detail-info h3:has-text("九月的风")');
    await click('.app-scroll-dialog .el-dialog__headerbtn');
    await gone('.photo-day');
    await size(1160, 680);
    await go('/account/settings');
    await click('.preferences label:has-text("浅色")');
    await wait(440);
    await go('/manage/library?view=split&types=event');
    await visible('button:has-text("编辑记录")');
    await click('button:has-text("编辑记录")');
    await visible('.event-page .event-form');
    await gone('.el-message');
    assert.equal(await p.locator('.day-record-dialog').count(), 0);
    await snap('event-library');
    await click('.event-page .preview-link button');
    await visible('.timeline-preview');
    await p.keyboard.press('Escape');
    await wait(350);
    await click('.event-page button:has-text("取消")');
    await gone('.event-page');
    await visible('button:has-text("编辑记录")');
    await click('button:has-text("编辑记录")');
    await visible('.event-page .event-description');
    await p.fill('.event-page .event-description', '那天的合影');
    await click('.event-page button:has-text("保存事件")');
    await gone('.event-page');
    await visible('.library-reading:has-text("那天的合影")');
    await go('/manage/library/diary/new');
    await visible('.diary-form');
    await snap('diary-light');
    await go('/timeline/day/2025-07-24');
    await visible('.paired .edit');
    await wait(350);
    const leftBefore = await points();
    await click('.paired .edit');
    await visible('.inline-editor .diary-form');
    await snap('left-light');
    assert.deepEqual(await points(), leftBefore);
    await click('.inline-editor button:has-text("取消")');
    await gone('.inline-editor');
    await wait(320);
    assert.deepEqual(await points(), leftBefore);
    await p.locator('.paired .edit').nth(1).click();
    await visible('.inline-editor textarea[aria-label=正文]');
    await p.fill('.inline-editor textarea[aria-label=正文]', '修改右页以后继续编辑左页。');
    await p.locator('.paired .edit:visible').click();
    await click('.switch-edit button:has-text("保存并切换")');
    await visible('.inline-editor:not(.right-leaf) .diary-form');
    await visible('.right-leaf.day-leaf:has-text("修改右页以后")');
    await click('.inline-editor button:has-text("取消")');
    await gone('.inline-editor');
    assert.deepEqual(errors, []);
    console.log('spread, diary preview, events and album regression passed');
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
