const assert = require('node:assert/strict');
const fs = require('node:fs');
const withSample = require('./sample-window.cjs');

withSample(async ({ p, app, loc, click, size, snap, go, home, theme, esc, wait }) => {
  await theme('深色');
  await go('/manage/stages');
  await click('button:has-text("新建阶段")');
  await p.fill('.stage-editor input[placeholder="给这段时光起个名字"]', '大学时光');
  await click('.stage-editor .date-trigger');
  await p.fill('.date-panel input[aria-label="手动输入开始日期"]', '20220901');
  await click('.apply-date');
  await click('.el-dialog button:has-text("保存阶段")');
  await p.waitForSelector('.chapter-copy h2');
  await wait(2700);
  await go('/manage/library?view=split');
  await click('#catalog-actions a:has-text("写日记")');
  await snap('v9-new', '.diary-form .manuscript-content');
  assert(await loc('.draft-row').isVisible());
  await loc('.diary-form .writing-title').fill('冬天的第一场雪');
  await loc('textarea[aria-label="正文"]').fill('回宿舍的路上，雪落在了围巾上。');
  await click('.focus-toggle');
  assert(!(await loc('#record-catalog').isVisible()));
  await snap('v9-focus', '.manuscript-content');
  await click('.focus-toggle');
  assert(await loc('#record-catalog').isVisible());
  assert.equal(await loc('.diary-form .writing-title').inputValue(), '冬天的第一场雪');
  await click('.writing-tools .tag-tool .popover-trigger');
  await loc('input[aria-label="标签"]').fill('校园');
  await p.keyboard.press('Enter');
  await click('.stage-tool .popover-trigger');
  await click('.stage-tool .el-select');
  await click('.stage-option:visible');
  assert.match(await loc('.stage-tool .popover-trigger').innerText(), /大学时光/);
  await loc('.diary-form input[type=file]').setInputFiles('assets/scenes/steps/autumn-day.webp');
  await p.waitForSelector('.attached-item img');
  await click('.diary-form button[type=submit]');
  await click('button:has-text("编辑记录")');
  assert.equal(await loc('.diary-form .writing-title').inputValue(), '冬天的第一场雪');
  assert.match(await loc('.stage-tool .popover-trigger').innerText(), /大学时光/);
  assert.match(await loc('.tag-tool').innerText(), /校园/);
  assert(await loc('.attached-item img').isVisible());
  await wait(2500);
  await snap('v9-edit', '.diary-form .manuscript-content');
  await click('.preview-link .popover-trigger');
  await snap('v9-more');
  await click('.history-link');
  await p.waitForSelector('.history-pages, .history-state');
  await esc();
  await click('.diary-form button:has-text("取消")');
  await go('/manage/library?view=split&types=event');
  await click('button:has-text("编辑记录")');
  await snap('v9-event', '.event-form .manuscript-content');
  await size(620, 445);
  await snap('v9-event-small', '.event-form .manuscript-content');
  assert(!(await loc('#record-catalog').isVisible()));
  await size(1280, 740);
  assert(await loc('#record-catalog').isVisible());
  await click('.event-form button:has-text("取消")');
  await click('#catalog-actions .create-event');
  await snap('v9-event-new', '.manuscript-content');
  await loc('.event-form .writing-title').fill('初雪');
  await loc('.event-description').fill('一起堆雪人');
  await click('.event-links .related-record .el-select');
  await click('.record-choice:visible');
  await click('.event-form button[type=submit]');
  await click('button:has-text("编辑记录")');
  assert.equal(await loc('.event-form .writing-title').inputValue(), '初雪');
  await p.waitForSelector('.chosen-record');
  await click('.event-form button:has-text("取消")');
  await go(home);
  await size(880, 580);
  await click('.journey-actions .quick-note[title="随手记"]');
  const q = app.windows().find(w => w.url().endsWith('#quick')) || await app.waitForEvent('window', {timeout:5000});
  await q.waitForSelector('.editor.quick');
  await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()
    .find(w => w.webContents.getURL().endsWith('#quick')).setContentSize(465, 335));
  await wait(420);
  const heights = await q.evaluate(() => [
    navigator.windowControlsOverlay.getTitlebarAreaRect().height,
    document.querySelector('#caption').getBoundingClientRect().bottom,
    document.querySelector('.editor.quick').getBoundingClientRect().top,
  ]);
  assert(heights[0] > 0 && Math.max(...heights) - Math.min(...heights) <= 1, String(heights));
  const data = await app.evaluate(async ({BrowserWindow}) =>
    (await BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('#quick')).webContents.capturePage()).toPNG().toString('base64'));
  fs.writeFileSync('build/panel-v9-quick.png', Buffer.from(data, 'base64'));
  console.log('Record editors and quick caption passed', heights);
}).then(() => process.exit(0)).catch(e => {console.error(e); process.exit(1)});
