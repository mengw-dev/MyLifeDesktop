const assert = require('node:assert/strict');
const withSample = require('./sample-window.cjs');

async function later({ p, go, click, loc, size, snap, theme, esc, wait }) {
  await theme('深色');
  await go('/timeline/day/2024-05-18');
  await click('.afterthoughts .write');
  await snap('v4-later', '.afterthoughts form');
  const note = '再回来看，仍记得第一次走进实验室时的紧张。';
  const field = '.afterthoughts textarea';
  await p.fill(field, note);
  await size(620, 445);
  await snap('v4-later-sm', '.afterthoughts form');
  const inside = await loc('.afterthoughts form').evaluate((form) => {
    const frame = form.closest('.day-scroll').getBoundingClientRect(),
      box = form.getBoundingClientRect();
    return (
      frame.top <= box.top + 1 &&
      frame.bottom >= box.bottom - 1 &&
      form.scrollWidth <= form.clientWidth + 1
    );
  });
  assert.ok(inside);
  await click('.afterthoughts form button:has-text("取消")');
  await snap('v4-discard', '.el-message-box');
  await esc();
  assert.equal(await loc(field).inputValue(), note);
  await loc(field).press('Control+Enter');
  await p.waitForSelector('.afterthoughts article');
  await snap('v4-written', '.day-scroll');
  assert.equal(await loc('.afterthoughts article p').innerText(), note);
  await click('.afterthoughts article .remove');
  await snap('v4-delete-later', '.el-message-box');
  await esc();
  await p.keyboard.press('Control+f');
  await wait(480);
  await p.fill('.finder-line input', '第一次走进实验室');
  await click('.finder .hit');
  await snap('v4-later-found', '.finder article');
  assert.ok((await loc('.finder article').innerText()).includes(note));
  assert.ok(await p.evaluate(() => CSS.highlights.has('preview-match')));
  await esc();
  await click('.afterthoughts article .remove');
  await click('.el-message-box .danger-confirm');
  await p.waitForSelector('.afterthoughts article', { state: 'detached' });
  await click('.afterthoughts .write');
  assert.equal(await loc(field).inputValue(), '');
  await p.fill(field, '待放弃的一段文字');
  await click('.afterthoughts form .quiet-button');
  await click('.el-message-box .danger-confirm');
  await click('.afterthoughts .write');
  assert.equal(await loc(field).inputValue(), '');
}
async function history({ p, go, click, loc, size, snap, theme, esc, wait }) {
  await theme('深色');
  await go('/timeline/day/2024-05-18');
  const edit = () => click('.day-leaf .edit'),
    versions = () => click('.diary-form .history-link');
  const body = '.diary-form textarea[aria-label="正文"]',
    title = '.diary-form .writing-title',
    tags = '.diary-form [aria-label="标签"]';
  await edit();
  const initial = await loc(body).inputValue(),
    initialTitle = await loc(title).inputValue();
  await versions();
  await snap('v4-empty', '.history-state');
  await esc();
  await p.fill(body, '第二次回来。');
  await p.fill(title, '第二次');
  await click('.diary-form button:has-text("保存日记")');
  await wait(750);
  await edit();
  const draft = '这一段还在写，窗外刚下过雨。';
  await p.fill(body, draft);
  await p.fill(tags, '雨天');
  await versions();
  await snap('v4-history', '.history-pages');
  assert.equal(await loc('.history-pages article p').innerText(), initial);
  await click('.versions button');
  assert.equal(await loc('.history-pages article p').innerText(), draft);
  assert.ok(await loc('.el-dialog .apply').isDisabled());
  await click('.versions button:has(time)');
  await size(620, 445);
  const bounds = await snap('v4-history-sm', '.el-dialog__body');
  assert.ok(bounds[6] <= 1 && bounds[7] <= 1);
  await click('.el-dialog .apply');
  await snap('v4-replace', '.el-message-box');
  await esc();
  assert.equal(await loc(body).inputValue(), draft);
  await click('.el-dialog .apply');
  await click('.el-message-box button.danger-confirm');
  await wait(500);
  assert.equal(await loc(body).inputValue(), initial);
  assert.equal(await loc(title).inputValue(), initialTitle);
  assert.equal(await loc(tags).inputValue(), '雨天');
  await versions();
  assert.ok(await loc('.el-dialog .apply').isDisabled());
}

async function search({ p, go, click, loc, size, snap, theme, esc, wait, home }) {
  await theme('深色');
  await go(home);
  await p.keyboard.press('Control+f');
  await wait(450);
  await click('.finder .result-row:has(.result-photo) .hit');
  const fit = async (name) => {
    const box = await snap(name, '.finder article');
    assert.ok(box[6] <= 1 && box[7] <= 1, name);
  };
  await fit('v4-preview');
  await click('.finder footer .quiet-button');
  await click('.finder .result-photo');
  await fit('v4-photo');
  await size(620, 445);
  await fit('v4-photo-sm');
  await click('.finder .kinds button:has-text("日期与阶段")');
  await fit('v4-date-sm');
  await click('.finder .print');
  await snap('v4-search-zoom', '.image-viewport');
  assert.ok(await loc('.image-viewport img').evaluate((img) => img.naturalWidth > 0));
  await esc();
  await click('.finder footer .quiet-button');
  assert.ok(await p.evaluate(() => document.activeElement?.matches('.result-photo')));
  await esc();
  await go(home);
  await theme('浅色');
  await go(home);
  await p.keyboard.press('Control+f');
  await p.fill('.finder-line input', '校门');
  await click('.finder .hit');
  await snap('v4-light-search', '.finder article');
}
async function run() {
  for (const check of [later, history, search]) {
    await withSample(check);
    console.log(check.name, 'passed');
  }
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
