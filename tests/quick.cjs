const fs = require('node:fs');
const assert = require('node:assert/strict');
const withSample = require('./sample-window.cjs');
async function controls({ p, app, go, click, loc, theme, home, trigger, size, wait, snap, esc }) {
  await theme('深色');
  await go(home);
  await size(620, 445);
  await click(trigger);
  await click('.help');
  const fit = async (name) => {
    const [, h, , y, , height, dx, dy] = await snap(name);
    assert.ok(y + height <= h + 1 && dx <= 1 && dy <= 1, name);
  };
  await fit('v6-help');
  await esc();
  await click('.pick-date');
  const input = '.picker-actions input';
  await p.fill(input, '20260229');
  await fit('v6-invalid');
  assert.ok(await loc('.go-date').isDisabled());
  await click('.picker .month-name button');
  await p.fill(input, '2024/02/29');
  assert.ok(await loc('.picker [data-date="2024-02-29"][aria-pressed=true]').isVisible());
  await p.fill(input, '20260331');
  await fit('v6-go');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => location.hash.includes('center=2026-03-31'));
  await size(1280, 740);
  await go(home);
  await click('.journey-actions .quick-note[title="随手记"]');
  const q =
    app.windows().find((w) => w.url().endsWith('#quick')) ||
    (await app.waitForEvent('window', { timeout: 5000 }));
  q.setDefaultTimeout(4500);
  await q.waitForSelector('.editor.quick');
  const qsize = async (w, h) => {
    await app.evaluate(
      ({ BrowserWindow }, wh) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#quick'))
          .setContentSize(...wh),
      [w, h],
    );
    await wait(500);
  };
  const qsnap = async (name) => {
    await wait(380);
    const box = await q.evaluate(() => {
      const panel = document.querySelector('.editor.quick'),
        foot = panel.querySelector('.edfoot'),
        body = panel.querySelector('.bodyfield');
      return [
        innerWidth,
        innerHeight,
        panel.scrollWidth - panel.clientWidth,
        panel.scrollHeight - panel.clientHeight,
        foot.getBoundingClientRect().bottom,
        body.getBoundingClientRect().top,
        body.parentElement.clientHeight,
      ];
    });
    console.log(name, box.join(' '));
    const data = await app.evaluate(async ({ BrowserWindow }) =>
      (
        await BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#quick'))
          .webContents.capturePage()
      )
        .toPNG()
        .toString('base64'),
    );
    fs.writeFileSync('build/panel-' + name + '.png', Buffer.from(data, 'base64'));
    return box;
  };
  const qclick = async (sel) => {
    await q.locator(sel).first().click();
    await wait(300);
  };
  const putPhotos = async () => {
    await q.setInputFiles('.quick .edfoot input[type=file]', [
      'assets/scenes/steps/spring-day.webp',
      'assets/scenes/steps/autumn-day.webp',
      'assets/scenes/steps/winter-night.webp',
    ]);
    await q.waitForSelector('.mini-photo img');
    await wait(970);
  };

  const errors = [];
  q.on('pageerror', (e) => errors.push(e.message));
  q.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('network');
  });
  await qsnap('v6-q');
  const text = '在路上看见一棵开花的树。';
  await q.fill('.bodyfield', text);
  await putPhotos();
  await qsnap('v6-pics');
  await qclick('.mini-photo');
  await q.fill('.caption input', '路边的花');
  await qsnap('v6-caption');
  await qsize(365, 255);
  await qsnap('v6-small-photo');
  await qclick('.quick-photo .remove');
  await qsnap('v6-confirm');
  await q.keyboard.press('Escape');
  await q.waitForSelector('.caption input');
  await qclick('.tools button:has-text("后移")');
  assert.equal(await q.inputValue('.caption input'), '路边的花');
  await qclick('[aria-label="下一张"]');
  await qclick('.tools .remove');
  await qclick('.remove-question .remove');
  await q.waitForSelector('.bodyfield');
  assert.equal(await q.locator('.mini-photo').count(), 2);
  await qclick('.mini-photo');
  const pick = q.waitForEvent('filechooser');
  await qclick('.tools button:has-text("替换")');
  const chooser = await pick;
  assert.ok(!chooser.isMultiple());
  await chooser.setFiles('assets/scenes/steps/summer-day.webp');
  await q.waitForSelector('.quick-photo img[alt="summer-day.webp"]');
  await q.keyboard.press('Escape');
  const [, h, dx, dy, bottom] = await qsnap('v6-sm');
  assert.ok(dx <= 1 && dy <= 1 && bottom <= h + 1);
  await qclick('.quick-date');
  await q.fill('.month-name input', '2026');
  await q.locator('.month-name input').press('Enter');
  await qclick('.month-name button');
  await qsnap('v6-month');
  await qclick('.months button:has-text("3 月")');
  await qsnap('v6-date');
  const fits = () =>
    q
      .locator('.quick-calendar')
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1);
  assert.ok(await fits());
  await qsize(466, 335);
  await qsnap('v6-calendar');
  assert.ok(await fits());
  await qclick('[data-date="2026-03-31"]');
  await qclick('.quick-flag');
  await q.waitForSelector('.saved:has-text("已存到本机")');
  assert.equal(await q.inputValue('.bodyfield'), text);
  await qsnap('v6-saved');
  const closing = q.waitForEvent('close');
  await q
    .locator('.bodyfield')
    .press('Control+Enter')
    .catch(() => {});
  await closing;
  const records = await p.evaluate(
    async (t) => (await window.journal.invoke('state')).items.filter((row) => row.text === t),
    text,
  );
  assert.equal(records.length, 1);
  const [entry] = records;
  assert.equal(entry.date, '2026-03-31');
  assert.ok(entry.star);
  assert.deepEqual(
    entry.photos.map((photo) => photo.name),
    ['summer-day.webp', 'spring-day.webp'],
  );
  assert.equal(entry.photos[1].caption, '路边的花');
  assert.deepEqual(errors, []);
  await theme('浅色');
  await go(home);
  await click(trigger);
  await click('.help');
  await fit('v6-help-light');
  await esc();
  await click('.pick-date');
  await p.fill(input, '20240229');
  await fit('v6-leap');
  await esc();
  await esc();
}
withSample(controls)
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
