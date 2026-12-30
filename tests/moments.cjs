const assert = require('node:assert/strict');
const withSample = require('./sample-window.cjs');
withSample(async ({ p, loc, click, go, wait, theme, home, esc, snap, size }) => {
  const check = async (name, selector) => {
    const bounds = await snap(name, selector);
    assert.equal(bounds[6], 0, name + ' 横向溢出');
    assert.equal(bounds[7], 0, name + ' 纵向溢出');
  };
  await theme('深色');
  await go(home);
  await click('.year-excerpt');
  await check('v7-year', '.el-dialog__body');
  await size(620, 445);
  await check('v7-year-sm', '.el-dialog__body');
  await click('.memory .print');
  await check('v7-zoom', '.image-viewport');
  await esc();
  assert.equal(await p.locator('.memory').count(), 1);
  await esc();
  await go('/timeline?center=2024-05-18&scale=6');
  await wait(600);
  await click('button:has-text("翻阅这个月")');
  await check('v7-month-sm', '.el-dialog__body');
  await click('.memory .review-line button');
  await check('v7-writing', '.el-dialog__body');
  await click('.review-sheet footer button:has-text("取消")');
  await size(1180, 740);
  await check('v7-month', '.el-dialog__body');
  await esc();
  await go('/timeline/day/2022-09-13');
  await size(620, 445);
  await click('.book-actions .popover-trigger');
  await click('.create-kinds button:has-text("事件")');
  await check('v7-event-sm', '.el-dialog__body');
  await p.fill('.event-form .writing-title', '第一次参加校运会');
  await p.fill(
    '.event-description',
    '跑道边全是给队友加油的同学，最后一棒冲过终点的时候，大家都笑了。',
  );
  await click('.event-links .stage-select .el-select');
  await check('v7-stage', '.el-dialog__body');
  await click('.stage-scope-menu .el-select-dropdown__item:visible');
  await click('.related-record .el-select');
  await check('v7-list', '.el-dialog__body');
  assert.match(await loc('.record-choice:visible').innerText(), /事件当天/);
  await click('.related-pages button:has-text("下一页")');
  assert.match(await loc('.related-pages').innerText(), /2 \/ /);
  await p.fill('.related-record input', '不存在的示例记录xyz');
  await p.waitForSelector(
    '.related-menu:visible :text("没有匹配的记录"), .related-menu:visible :text("暂无可关联的记录")',
  );
  await p.fill('.related-record input', '2022-09-13');
  await click('.record-choice:has-text("事件当天")');
  await check('v7-filled', '.el-dialog__body');
  await click('.event-sheet .proof');
  await check('v7-preview', '.el-dialog:has(.timeline-preview) .el-dialog__body');
  await esc();
  await p.setInputFiles('.event-sheet input[type=file]', 'assets/lake-journal-morning.webp');
  await wait(500);
  await check('v7-pics', '.el-dialog__body');
  await size(1200, 730);
  await check('v7-event', '.el-dialog__body');
  await p.locator('.event-description').press('Control+Enter');
  await wait(900);
  await snap('v7-save', 'body');
  await click('.day-leaf:has-text("第一次参加校运会") .edit');
  assert.equal(await p.inputValue('.event-editor .writing-title'), '第一次参加校运会');
  assert.match(await p.inputValue('.event-description'), /最后一棒/);
  assert.equal(await p.locator('.event-editor .attached-item').count(), 1);
  await click('.event-editor .event-links summary');
  await wait(400);
  assert.match(await loc('.event-editor .chosen-record').innerText(), /到晚上才知道白天有多晒/);
  await click('.event-editor button:has-text("取消")');
  await theme('浅色');
  await go(home);
  await click('.year-excerpt');
  await check('v7-light', '.el-dialog__body');
  await esc();
  await go('/timeline/day/2022-09-13');
  await click('.book-actions .popover-trigger');
  await click('.create-kinds button:has-text("事件")');
  await check('v7-light-event', '.el-dialog__body');
  await click('.event-sheet button:has-text("取消")');
})
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
