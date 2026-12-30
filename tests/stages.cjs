const assert = require('node:assert/strict');
const withSample = require('./sample-window.cjs');
async function stages({ p, go, click, loc, size, snap, theme, esc, wait, home, trigger }) {
  const fit = async (name) => {
    const box = await snap(name, '.el-dialog:has(.stage-editor) .el-dialog__body');
    assert.ok(box[6] <= 1 && box[7] <= 1, name);
  };
  await theme('深色');
  await go('/manage/stages');
  await click('button:has-text("新建阶段")');
  await fit('v5-stage');
  await size(620, 445);
  await fit('v5-stage-sm');
  await click('.el-dialog button:has-text("保存阶段")');
  await fit('v5-stage-err');
  assert.equal(await p.locator('.stage-editor .el-form-item__error').count(), 2);
  await p.fill('.stage-editor input[placeholder="给这段时光起个名字"]', '大一 · 第一个学期');
  await click('.stage-editor .date-trigger');
  await p.fill('.date-panel input[aria-label="手动输入开始日期"]', '20220901');
  await click('.apply-date');
  await wait(430);
  await p.fill(
    '.stage-editor textarea',
    '九月，从家到学校。\n沿着操场走了好几圈，记住了图书馆和食堂的位置。',
  );
  await click('.stage-cover button:has-text("从相册选")');
  await p.fill('.cover-search input', '2022-09');
  await p.waitForSelector('.photo-option');
  await click('.photo-option');
  await snap('v5-album', '.el-dialog:has(.photo-option) .el-dialog__body');
  await click('.el-dialog button:has-text("设为封面")');
  await wait(410);
  await fit('v5-filled');
  await click('.el-dialog button:has-text("保存阶段")');
  await p.waitForSelector('.chapter-copy h2');
  await wait(2700);
  await snap('v5-list', '.stage-grid');
  await click('.chapter .more');
  await click('.action-menu :text("编辑")');
  await fit('v5-edit');
  const source = await loc('.stage-cover img').getAttribute('src');
  assert.ok(source);
  const notes =
    '报到第一天，绕着校园走了一大圈。\n第二天和室友一起去图书馆。\n操场旁的树还很绿。\n傍晚收到了家里寄来的包裹。\n十月，第一次参加校运会。';
  await p.fill('.stage-editor textarea', notes);
  await click('.el-dialog button:has-text("取消")');
  await snap('v5-discard', '.el-message-box');
  await esc();
  assert.equal(await loc('.stage-editor textarea').inputValue(), notes);
  await click('.el-dialog button:has-text("保存阶段")');
  await p.waitForSelector('.chapter-copy button:has-text("展开介绍")');
  await click('.chapter-copy button:has-text("展开介绍")');
  assert.equal(await loc('.chapter-copy button').getAttribute('aria-expanded'), 'true');
  await click('.chapter-copy button:has-text("收起介绍")');
  await size(1280, 740);
  await go(home);
  await wait(1400);
  await click(trigger);
  await click('.stage-select .el-select__wrapper');
  await p.waitForSelector('.stage-option');
  await snap('v5-scope', '.stage-scope-menu');
  assert.match(await loc('.stage-option').innerText(), /2022-09-01/);
  await click('.stage-option');
  await p.waitForFunction(() => location.hash.includes('stageId='));
  await esc();
  await theme('浅色');
  await go('/manage/stages');
  await snap('v5-list-light', '.stage-grid');
  await click('.chapter .more');
  await click('.action-menu :text("编辑")');
  await fit('v5-edit-light');
  assert.equal(await loc('.stage-editor textarea').inputValue(), notes);
  assert.equal(await loc('.stage-cover img').getAttribute('src'), source);
  await click('.stage-cover button:has-text("从相册选")');
  await p.waitForSelector('.photo-option');
  await click('.photo-option');
  await esc();
  assert.equal(await loc('.stage-cover img').getAttribute('src'), source);
  await click('.stage-cover .remove-photo');
  assert.ok(await loc('.stage-cover .empty-print').isVisible());
  await click('.el-dialog button:has-text("取消")');
  await click('.el-message-box .danger-confirm');
  await p.waitForSelector('.stage-editor', { state: 'hidden' });
  assert.ok(await loc('.chapter img').isVisible());
}
withSample(stages)
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
