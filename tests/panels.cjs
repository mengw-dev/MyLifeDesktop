const withSample = require('./sample-window.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function checkSettingsAndReviews({ p, click, loc, size, wait, go, home, theme, snap, esc }) {
  const fitsInside = async (selector) => {
    const inside = await loc(selector).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left >= 0 &&
        r.right <= innerWidth + 1 &&
        r.top >= 0 &&
        r.bottom <= innerHeight + 1 &&
        el.scrollWidth <= el.clientWidth + 1 &&
        el.scrollHeight <= el.clientHeight + 1
      );
    });
    assert.ok(inside, selector);
  };
  await size(1280, 740);
  await go(home);
  await theme('深色');
  await snap('v2-preferences', '.settings-layout');
  await click('button:has-text("本机资料与隐私")');
  await snap('v2-system', '.settings-layout');
  await click('button:has-text("打开隐私设置")');
  await snap('v2-privacy', '.settings');
  await click('.password-modes button:has-text("阅读也需密码")');
  await snap('v2-private-full', '.settings');
  await click('.settingtabs button:has-text("资料")');
  await snap('v2-storage', '.settings');
  await click('.settingtabs button:has-text("桌面")');
  await snap('v2-desktop', '.settings');
  await click('.desktop-tools input');
  await p.locator('.desktop-tools input').nth(1).click();
  await p.waitForSelector('.desktop-tools select');
  await size(620, 445);
  await snap('v2-desktop-small', '.settings');
  await fitsInside('.settings');
  await fitsInside('.settingsAction button');
  await click('.settingtabs button:has-text("资料")');
  await snap('v2-storage-small', '.settings');
  await click('.vault-path summary');
  await snap('v2-path', '.settings-content');
  await fitsInside('.settings-heading');
  assert.ok(await loc('.vault-path details').evaluate((el) => el.open));
  await click('button[aria-label="关闭设置"]');
  await size(1200, 720);
  await go(home);
  await theme('浅色');
  await click('button:has-text("本机资料与隐私")');
  await click('button:has-text("打开资料设置")');
  await snap('v2-storage-light', '.settings');
  await click('button[aria-label="关闭设置"]');
  await go('/manage/albums');
  await loc('#app input[type=file][multiple]').setInputFiles([
    'assets/scenes/steps/autumn-day.webp',
    'assets/scenes/steps/winter-night.webp',
  ]);
  await snap('v2-bulk', '.panel.import');
  await p.fill('#batch-day', '2024-01-12');
  await click('button:has-text("补齐空白日期")');
  await snap('v2-bulk-fill', '.panel.import');
  assert.match(await loc('.import-summary').innerText(), /将导入 2 张/);
  await click('button:has-text("撤回补填")');
  await size(620, 445);
  await snap('v2-bulk-small', '.panel.import');
  await fitsInside('.panel.import');
  assert.ok(await loc('.import-summary button').isDisabled());
  await esc();
  await p.waitForSelector('.panel.import', { state: 'hidden' });
  await size(1280, 740);
  await go(home);
  await theme('深色');
  await click('.preference-tabs button:has-text("阅读")');
  await snap('v2-reading', '.settings-layout');
  await click('.preference-tabs button:has-text("开卷")');
  await snap('v2-opening', '.settings-layout');
  await click('.opening-preference .el-select');
  await click('.el-select-dropdown__item:has-text("固定到某个年份")');
  await snap('v2-year-entry', '.settings-layout');

  await go(home);
  await p.keyboard.press('Control+g');
  await p.waitForSelector('.date-panel');
  await snap('v2-jump', '.date-panel');
  assert.ok(await loc('.date-edit input').evaluate((el) => el === document.activeElement));
  await p.keyboard.type('20240231');
  await snap('v2-jump-error', '.date-panel');
  assert.ok(await loc('.date-panel .apply-date').isDisabled());
  await p.fill('.date-panel input[aria-label="手动输入打开日期"]', '20240518');
  await p.keyboard.press('Enter');
  await wait(750);
  assert.ok(p.url().endsWith('/timeline/day/2024-05-18'));
  await size(620, 445);
  await p.keyboard.press('Control+g');
  await p.waitForSelector('.date-panel');
  await p.fill('.date-panel input[aria-label="手动输入打开日期"]', '20240915');
  await snap('v2-jump-small', '.el-dialog__body');
  await fitsInside('.el-dialog__body');
  await p.keyboard.press('Escape');
  await wait(500);
  assert.ok(p.url().endsWith('/timeline/day/2024-05-18'));
  await size(1280, 740);
  await go(home);
  await theme('深色');
  await click('.preference-tabs button:has-text("开卷")');
  await click('button:has-text("封面与扉页")');
  await snap('v2-cv-editor', '.cover-editor');
  await size(620, 445);
  await snap('v2-cv-small', '.el-dialog__body');
  await fitsInside('.el-dialog__body');
  await p.keyboard.press('Escape');
  await wait(550);
  await size(1200, 720);
  await go('/manage/months?year=2024&month=5');
  await click('.review-actions button:has-text("编辑回顾")');
  await click('.review-sheet button:has-text("从相册选")');
  await p.waitForSelector('.photo-option');
  await snap('v2-cv-pick', '.el-dialog:has(.photo-option) .el-dialog__body');
  await click('.photo-option');
  await size(620, 445);
  await snap('v2-cv-pick-small', '.el-dialog:has(.photo-option) .el-dialog__body');
  await click('.photo-pagination button[aria-label="下一页"]');
  await snap('v2-cv-page2', '.photo-grid');
  await p.fill('.cover-search input', 'no-match-000');
  await snap('v2-cv-empty', '.no-cover');
  await p.keyboard.press('Escape');
  await wait(400);
  assert.equal(await p.locator('.photo-option').count(), 8);
  await p.fill('.cover-search input', '2024-05');
  await snap('v2-cv-found', '.photo-grid');
  await click('.photo-option');
  await fitsInside('.el-dialog:has(.photo-option) .el-dialog__body');
  assert.equal(await p.locator('.photo-option[aria-pressed=true] .chosen').count(), 1);
  await esc();
  await click('.review-sheet footer button:has-text("取消")');
  await size(1280, 740);
  await go(home);
  await theme('深色');
  await go('/manage/months?year=2024&month=5');
  await click('.review-period-bar .date-button');
  await snap('v2-yr-month', '.el-dialog__body');
  await p.keyboard.press('Escape');
  await wait(460);
  await go('/manage/years?year=2025');
  await click('.review-period-bar .date-button');
  await snap('v2-yr-year', '.el-dialog__body');
  await p.keyboard.press('Escape');
  await wait(450);
  await click('.review-actions button:has-text("编辑回顾")');
  await click('.pick-moments');
  await snap('v2-yr-pick', '.el-dialog__body');
  await click('.candidate-highlights button:has-text("添加")');
  await click('.picker-actions button:has-text("照片")');
  await size(620, 445);
  await snap('v2-yr-photo', '.el-dialog__body');
  await click('.candidate-highlights button:has-text("添加")');
  await snap('v2-yr-two', '.el-dialog__body');
  await fitsInside('.el-dialog:has(.highlight-editor) .el-dialog__body');
  const selectedTitles = () => p.locator('.selected-highlights .item-name span').allTextContents();
  const before = await selectedTitles();
  assert.equal(before.length, 2);
  await click('.selected-highlights button[title="下移"]');
  assert.deepEqual(await selectedTitles(), before.reverse());
  await click('.selected-highlights button:has-text("移除")');
  await click('.selected-highlights button:has-text("移除")');
  await click('button:has-text("完成挑选")');
  await wait(420);
  await click('.review-sheet footer button:has-text("取消")');
  await go(home);
}
async function run({ app, p, wait, loc, click, size, go, theme, snap, home, trigger, esc }) {
  const panel = async (name) => {
    const [w, h, x, y, width, height, dx, dy] = await snap(name);
    assert.ok(x >= 0 && y > 0 && x + width <= w && y + height <= h && dx === 0 && dy <= 1, name);
    return y;
  };
  await theme('深色');
  await go(home);
  await click(trigger);
  const y = await panel('options-night');
  assert.ok(y >= (await loc(trigger).evaluate((el) => el.getBoundingClientRect().bottom)));
  await click('.segments button:has-text("日记")');
  assert.equal(await loc('.segments [aria-pressed=true]').innerText(), '日记');
  await panel('options-diary');
  await click('.stage-select .el-select__wrapper');
  await p.waitForSelector('.stage-scope-menu');
  await esc();
  assert.ok(await loc('.popover-panel').isVisible());
  await click('.segments button:has-text("事件")');
  await click('.pick-date');
  await p.waitForSelector('.picker .day-dot.hollow');
  await click('.picker button[aria-label="下个月"]');
  await p.waitForSelector('.picker .days .day-dot:not(.hollow)');
  await panel('options-calendar');
  await esc();
  assert.ok(await loc('.pick-date').evaluate((el) => el === document.activeElement));
  await click('.help');
  assert.ok(Math.abs((await panel('options-help')) - y) < 3);
  await esc();
  assert.ok(await loc('.help').evaluate((el) => el === document.activeElement));
  await click('.segments button:has-text("全部")');
  await click('.journey-options .reading-mode button:has-text("简洁")');
  assert.equal(await loc('.journey-options .reading-mode [aria-pressed=true]').innerText(), '简洁');
  await click('.journey-options .reading-mode button:has-text("书页")');
  const motion = loc('.scene-motion');
  if (await motion.isEnabled()) {
    const before = await motion.getAttribute('aria-checked');
    await click('.scene-motion');
    assert.notEqual(await motion.getAttribute('aria-checked'), before);
    await click('.scene-motion');
  }
  await click('.destinations .events');
  await p.waitForSelector('.el-dialog .summary-row');
  await esc();
  await click(trigger);
  await click('.pick-date');
  await click('[data-date="2024-05-13"]');
  await p.waitForSelector('.journey-viewport[data-level=day]');
  await wait(820);
  assert.equal(await loc(trigger).getAttribute('aria-expanded'), 'false');
  await go('/timeline/day/2022-09-13');
  await click('.book-actions .popover-trigger');
  await panel('day-add');
  assert.equal(await p.locator('.create-kinds button').count(), 2);
  await esc();
  await click('.book-actions .popover-trigger:has-text("筛选")');
  await panel('day-filter');
  await click('.timeline-filter.menu .event');
  await p.waitForFunction(() => location.hash.includes('types=event'));
  await click('.calendar-nav .date-trigger');
  await p.waitForSelector('.date-panel .day-dot.hollow');
  await snap('day-calendar', '.el-dialog');
  await esc();
  await click('[aria-label="跳至年鉴页码"]');
  await p.fill('.jump-form input', '0');
  await snap('v5-jump-invalid', '.jump-form');
  assert.ok(await loc('.jump-form button').isDisabled());
  await p.fill('.jump-form input', '10');
  assert.ok(await loc('.jump-form button').isEnabled());
  await snap('day-jump', '.el-dialog');
  assert.equal(await loc('.jump-form progress').getAttribute('value'), '10');
  assert.ok(await loc('.jump-form time').isVisible());
  await esc();
  await go('/manage/library');
  await click('.chapter-menu .popover-trigger');
  await click('.chapters .chapter:has-text("2024")');
  await panel('library-months');
  await esc();
  await click('.index-pager .popover-trigger');
  await p.fill('.index-pager input', '0');
  await p.waitForSelector('.ordinal-field [role=status]');
  assert.ok(await loc('.index-pager form button').isDisabled());
  await p.fill('.index-pager input', '123');
  await panel('library-number');
  await click('.index-pager form button');
  await wait(520);
  assert.ok(!(await loc('.index-pager form').isVisible()));
  await click('.organize .popover-trigger');
  await panel('library-menu');
  await click('button:has-text("我的折页")');
  const jumpYear = loc('select[aria-label="跳至折页年份"]');
  await jumpYear.selectOption('2024');
  await wait(430);
  assert.ok(await loc('.el-dialog__body:has(.fold)').evaluate((el) => el.scrollTop > 0));
  await snap('library-folds', '.el-dialog');
  await esc();
  await click('.scope-trigger');
  await snap('library-scope', '.el-dialog');
  await p.fill('#search-from', '2026-02-31');
  assert.ok(await loc('button[form="library-scope"]').isDisabled());
  await p.fill('#search-from', '20240301');
  assert.equal(await loc('#search-from').inputValue(), '2024-03-01');
  await snap('library-calendar', '.el-dialog');
  await click('.presets button:has-text("本年")');
  await click('.no-stage button');
  await p.waitForSelector('.stage-editor');
  await snap('library-stage', '.el-dialog');
  await p.fill('.stage-editor input[placeholder="给这段时光起个名字"]', '第一学期');
  await click('.stage-editor .date-trigger');
  await p.fill('.date-panel input[aria-label="手动输入开始日期"]', '20220901');
  await click('.apply-date');
  await wait(400);
  await click('button:has-text("保存阶段")');
  await p.waitForSelector('.chapter-copy h2:has-text("第一学期")');
  await click('.chapter .more');
  await snap('library-stage-menu', '.action-menu');
  await esc();
  await go(home);
  await click(trigger);
  await click('.stage-select .el-select__wrapper');
  await click('.stage-scope-menu .el-select-dropdown__item:has-text("第一学期")');
  await p.waitForFunction(() => location.hash.includes('stageId='));
  await panel('options-stage');
  await esc();

  await go('/manage/albums');
  await click('.album-actions button:has-text("添加照片")');
  const upload = loc('.upload-body input[type=file]');
  await snap('photo-empty', '.el-dialog');
  await upload.setInputFiles({
    name: 'test.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('invalid'),
  });
  await p.waitForSelector('.upload-error');
  assert.ok(await loc('.el-dialog__footer .el-button--primary').isDisabled());
  await upload.setInputFiles('assets/scenes/steps/spring-day.webp');
  await p.waitForSelector('.upload-preview img');
  await p.fill('#photo-description', '春天的山路');
  await click('#photo-taken-date');
  await p.fill('.date-panel input[aria-label="手动输入拍摄日期"]', '20260515');
  await click('.apply-date');
  await wait(410);
  await snap('photo-add', '.el-dialog');
  assert.ok(
    await loc('.el-dialog__body:has(.upload-body)').evaluate(
      (el) => el.scrollHeight <= el.clientHeight + 1,
    ),
  );
  await click('.el-dialog button:has-text("添加到相册")');
  await p.waitForSelector('.upload-body', { state: 'hidden' });
  await wait(500);
  await click('.album-grid .media-card:has-text("春天的山路")');
  await click('.detail-info summary');
  await snap('photo-file-new', '.el-dialog');
  await click('.edit-photo');
  await snap('photo-change-new', '.el-dialog');
  assert.ok(await loc('.el-dialog__footer .el-button--primary').isDisabled());
  await p.fill('#album-photo-description', '新的相册描述');
  await click('button:has-text("保存照片资料")');
  await p.waitForSelector('.detail-info h3:has-text("新的相册描述")');
  await esc();
  await go(home);
  await p.keyboard.press('Control+f');
  await wait(400);
  await click('.finder .kinds button:has-text("日期与阶段")');
  await snap('search-range', '.el-dialog');
  for (const [label, date] of [
    ['开始日期', '20240611'],
    ['结束日期', '20240401'],
  ]) {
    await click('.finder .range .date-trigger[aria-label^="' + label + '"]');
    await p.fill('.date-panel input[aria-label="手动输入' + label + '"]', date);
    await click('.apply-date');
    await wait(440);
  }
  await click('button:has-text("交换日期")');
  await p.waitForSelector('.finder .result-row');
  await snap('search-dates', '.el-dialog');
  await click('.finder .range button:has-text("清除")');
  await click('.finder .kinds button:has-text("照片")');
  await p.fill('.finder-line input', '新的相册描述');
  await p.waitForSelector('.finder .hit');
  await click('.finder .hit');
  await p.waitForSelector('.finder article img');
  await esc();
  await checkSettingsAndReviews({ p, click, loc, size, wait, go, home, theme, snap, esc });
  await size(920, 585);
  await theme('浅色');
  await go(home);
  await click(trigger);
  await panel('options-light');
  await esc();
  await size(620, 445);
  await click(trigger);
  await panel('options-compact');
  await click('.help');
  await panel('help-compact');
  await click('button[aria-label="返回浏览选项"]');
  await esc();
  await theme('深色');
  await go(home);
  await click('.journey-actions .quick-note');
  const q =
    app.windows().find((win) => win.url().endsWith('#quick')) ||
    (await app.waitForEvent('window', { timeout: 3000 }));
  await q.waitForSelector('.editor.quick');
  await wait(600);
  assert.ok(await q.locator('main.dark.quick').isVisible());
  fs.writeFileSync(
    'build/panel-quick-night.png',
    Buffer.from(
      await app.evaluate(async ({ BrowserWindow }) =>
        (
          await BrowserWindow.getAllWindows()
            .find((win) => win.webContents.getURL().endsWith('#quick'))
            .webContents.capturePage()
        )
          .toPNG()
          .toString('base64'),
      ),
      'base64',
    ),
  );
}
withSample(run)
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
