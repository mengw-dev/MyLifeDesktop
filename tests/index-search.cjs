const withSample = require('./sample-window.cjs');
const assert = require('node:assert/strict');
withSample(async ({ p, loc, click, go, wait, theme, home, esc, snap, size }) => {
  const fit = async (name, s = '.el-dialog__body') => {
    const bounds = await snap(name, s);
    assert.equal(bounds[6], 0, name + ' 横向溢出');
    assert.equal(bounds[7], 0, name + ' 纵向溢出');
  };
  await theme('深色');
  await go('/search?types=media');
  const hit = '.result-hit[data-hit^=media]';
  const id = (await loc(hit).getAttribute('data-hit')).slice(6);
  await click(hit);
  assert.ok(await loc('.photo-index img').evaluate((el) => el.naturalWidth > 0));
  await fit('v8-photo');
  await size(620, 445);
  await fit('v8-sm');
  await click('.photo-frame');
  await fit('v8-zoom', '.image-viewport');
  await esc();
  await click('.photo-text summary');
  await fit('v8-files');
  assert.match(await loc('.photo-text details').innerText(), /webp/i);
  await click('.linked-entry');
  await p.waitForSelector('.day-leaf');
  assert.match(p.url(), /timeline\/day\/.*source=search/);
  await go('/search?types=media');
  await click(hit);
  await click('.album-link');
  await p.waitForSelector('.detail-info');
  assert.ok(p.url().includes('photo=' + id));
  await fit('v8-album');
  await click('.album-print .flip-button');
  await fit('v8-back');
  await click('.album-print .flip-button');
  await click('.edit-photo');
  await fit('v8-editor');
  await click('button:has-text("取消修改")');
  await p.waitForSelector('.detail-info');
  await esc();
  await go('/search?types=media');
  await click('.scope-trigger');
  const start = '#search-from',
    end = '#search-to',
    apply = 'button[form="search-scope"]';
  await p.fill(start, '20240930');
  await fit('v8-calendar');
  assert.equal(await p.inputValue(start), '2024-09-30');
  await p.fill(end, '20230229');
  assert.ok(await loc(apply).isDisabled());
  await p.fill(end, '20240229');
  assert.ok(await loc(apply).isDisabled());
  await fit('v8-swap');
  await click('.warning button');
  assert.equal(await p.inputValue(start), '2024-02-29');
  assert.equal(await p.inputValue(end), '2024-09-30');
  await fit('v8-ok');
  await click(apply);
  assert.match(p.url(), /from=2024-02-29/);
  assert.match(p.url(), /to=2024-09-30/);
  await click('.scope-trigger');
  await click('button:has-text("重置")');
  assert.equal(await p.inputValue(start), '');
  await esc();
  await click('.scope-trigger');
  assert.equal(await p.inputValue(start), '2024-02-29');
  await esc();
  await go('/manage/library');
  await click('.scope-trigger');
  await p.fill(start, '20240901');
  await click('[data-date="2024-09-08"]');
  await click('[data-date="2024-09-30"]');
  assert.equal(await p.inputValue(start), '2024-09-08');
  assert.equal(await p.inputValue(end), '2024-09-30');
  await fit('v8-library');
  await click('.presets button:has-text("近30天")');
  assert.equal(
    Date.parse(await p.inputValue(end)) - Date.parse(await p.inputValue(start)),
    29 * 86400000,
  );
  await esc();
  await size(1220, 760);
  await theme('浅色');
  await go('/search?types=media');
  await click(hit);
  await fit('v8-light-photo');
  await esc();
  await click('.scope-trigger');
  await p.fill(start, '20240910');
  await p.fill(end, '20240924');
  await fit('v8-light-range');
})
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
