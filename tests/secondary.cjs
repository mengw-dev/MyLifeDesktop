const withSample = require('./sample-window.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');

async function check({ p, click, loc, size, theme, wait, go, home, trigger, esc, snap, app }, flow) {
  const fit = async (name, selector) => {
    const [w, h, x, y, width, height, dx, dy] = await snap(name, selector);
    assert.ok(
      x >= 0 && y >= 0 && x + width <= w + 1 && y + height <= h + 1 && dx <= 1 && dy <= 1,
      name,
    );
  };
  if (flow === 'timeline') {
    await theme('深色');
    await go(home);
    await click(trigger);
    await click('.destinations .events');
    await snap('v3-events', '.el-dialog__body');
    await size(620, 445);
    await fit('v3-events-sm', '.el-dialog__body');
    assert.ok(await p.locator('.event-list a').count());
    await esc();
    await click('.memory-actions button:has-text("那年今日")');
    await snap('v3-mem', '.el-dialog__body');
    await esc();
    await size(1280, 740);
    await click('.year-excerpt');
    await snap('v3-excerpt', '.el-dialog__body');
    await esc();
    await go('/manage/library/diary/new');
    await click('.diary-form .pick');
    await snap('v3-weather', '.el-dialog__body');
    await click('.choices button:has-text("雷雨")');
    await wait(400);
    await click('.diary-form .pick');
    await snap('v3-weather-pick', '.el-dialog__body');
    await esc();
    await click('.preview-link .popover-trigger');
    await snap('v3-preview');
    await size(620, 445);
    await fit('v3-preview-sm');
    await esc();
    await click('.pick');
    await fit('v3-weather-sm', '.el-dialog__body');
    assert.equal(await loc('.choices button[aria-pressed=true]').innerText(), '雷雨');
    await click('.choices button:has-text("不记录")');
    await wait(370);
    await go(home);
    await theme('浅色');
    await size(1060, 655);
    await go(home);
    await click('.memory-actions button:has-text("那年今日")');
    await snap('v3-mem-light', '.el-dialog__body');
    await esc();
    await click(trigger);
    await click('.destinations .events');
    await snap('v3-events-light', '.el-dialog__body');
    await click('.event-list a');
    await p.waitForSelector('.reading-sheet');
  }
  if (flow === 'trash') {
    await theme('深色');
    await go('/manage/deleted-records');
    await snap('v3-trash-empty', '.trash-page');
    await go('/manage/albums');
    await loc('#app input[type=file][multiple]').setInputFiles([
      'assets/scenes/steps/autumn-day.webp',
      'assets/scenes/steps/winter-night.webp',
    ]);
    await p.waitForSelector('#batch-day');
    await p.fill('#batch-day', '2024-05-18');
    await click('button:has-text("补齐空白日期")');
    await loc('.queue input[type=date]').fill('2023-03-02');
    await click('button:has-text("确认导入")');
    await snap('v3-imported', '#app .toast');
    await click('#app .toast button:has-text("撤销本批")');
    await snap('v3-undo', '.panel.confirm');
    assert.equal(await loc('.panel.confirm h2').innerText(), '撤销本次照片导入');
    assert.equal(await loc('#app .toast').isVisible(), false);
    await click('.confirm .primary');
    await wait(520);
    await go('/manage/deleted-records');
    await snap('v3-trash', '.trash-page');
    await click('.trash-list .popover-trigger');
    await snap('v3-trash-menu');
    await click('.trash-list button:has-text("彻底删除")');
    await snap('v3-trash-confirm', '.el-message-box');
    assert.match(await loc('.el-message-box').innerText(), /202[34]-/);
    await esc();
    await size(620, 445);
    await snap('v3-trash-sm', '.trash-page');
    assert.equal(await p.locator('.trash-list li').count(), 2);
    assert.match(await loc('.trash-list').innerText(), /autumn-day.webp/);
    await click('.trash-list button:has-text("恢复")');
    await wait(400);
    await snap('v3-trash-back', '.trash-page');
    assert.equal(await p.locator('.trash-list li').count(), 1);
    await size(1200, 720);
    await go(home);
    await theme('浅色');
    await go('/manage/deleted-records');
    await snap('v3-trash-light', '.trash-page');
    await go(home);
    await theme('深色');
    await click('button:has-text("本机资料与隐私")');
    await click('button:has-text("打开资料设置")');
    await click('.settings button:has-text("导出普通文件")');
    await snap('v3-export', '.panel.confirm');
    await esc();
    await app.evaluate(({ dialog }, backup) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [backup] });
    }, path.resolve('build/大学四年-示例.mylife'));
    await click('button:has-text("打开资料设置")');
    await click('.settings button:has-text("打开以前存的副本")');
    await snap('v3-restore', '.panel.restore');
    await esc();
  }
  if (flow === 'photos') {
    await theme('深色');
    await go('/manage/albums');
    await click('.album-grid .media-card');
    await snap('v3-front', '.el-dialog__body');
    await click('.album-print .flip-button');
    await wait(550);
    await snap('v3-back', '.album-print .back');
    await click('.view-original');
    await p.waitForSelector('.viewer img');
    await snap('v3-original', '.el-dialog:has(.viewer) .el-dialog__body');
    await size(620, 445);
    await snap('v3-original-sm', '.el-dialog:has(.viewer) .el-dialog__body');
    await click('.viewer button[aria-label="放大"]');
    await snap('v3-zoom', '.image-viewport');
    const box = await loc('.image-viewport').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2 + 40, { steps: 6 });
    await p.mouse.up();
    await wait(250);
    assert.match(await loc('.viewer img').evaluate((el) => el.style.transform), /40px\) scale\(1\.5\)/);
    await click('.viewer .flip-button');
    await wait(500);
    await snap('v3-back-sm', '.viewer .back');
    await esc();
    assert.equal(await p.locator('.viewer').count(), 0);
    await click('.album-print .back a');
    await wait(700);
    assert.match(p.url(), /source=album/);
    const id = new URLSearchParams(p.url().split('?').pop()).get('focusId');
    await p.waitForSelector('.day-leaf .album button');
    if (await p.locator('.folio-number .part').count()) {
      await click('button:has-text("下一页")');
      await wait(560);
    }
    await click('.day-leaf .album button');
    await fit('v3-day-photo', '.el-dialog:has(.viewer) .el-dialog__body');
    await esc();
    await size(1280, 740);
    await go('/manage/library?view=split&item=diary-' + id);
    await click('.reading-photos button');
    await snap('v3-library-photo', '.viewer');
    await esc();
    await go('/manage/albums');
    await loc('#app input[type=file][multiple]').setInputFiles([
      'assets/scenes/steps/autumn-day.webp',
      'assets/scenes/steps/winter-night.webp',
    ]);
    await p.waitForSelector('#batch-day');
    await p.fill('#batch-day', '2021-05-18');
    await click('button:has-text("补齐空白日期")');
    await click('button:has-text("确认导入")');
    await p.waitForSelector('#app .toast button');
    await go('/timeline/day/2021-05-18');
    await click('.day-leaf .album button');
    await size(620, 445);
    await fit('v3-two', '.el-dialog:has(.viewer) .el-dialog__body');
    const first = await loc('.viewer img').getAttribute('src');
    assert.equal(await loc('#app .toast').isVisible(), false);
    await p.keyboard.press('ArrowRight');
    await snap('v3-next', '.image-viewport');
    assert.notEqual(await loc('.viewer img').getAttribute('src'), first);
    await p.keyboard.press('ArrowLeft');
    await esc();
    await wait(350);
    assert.ok(p.url().endsWith('2021-05-18'));
  }
}
async function run() {
  for (const flow of ['photos', 'timeline', 'trash']) {
    await withSample((ctx) => check(ctx, flow));
    console.log(flow, 'passed');
  }
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
