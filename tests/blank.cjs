const { _electron } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function run() {
  const src = fs.readFileSync('build/latest.txt', 'utf8').trim();
  const test = fs.mkdtempSync(path.resolve('build/empty-check-'));
  fs.cpSync(src, test, { recursive: true });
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

    const visible = (s) => p.waitForSelector(s);
    const press = (s) => p.getByRole('button', { name: s, exact: true }).first().click();
    await visible('.yearbook-opening .cover');
    await size(1152, 660);
    await click('.cover');
    await wait(3200);
    await go('/manage/library?view=catalog');
    await visible('.blank-page');
    await snap('blank-light');
    await go('/account/settings');
    await click('.preferences label:has-text("深色")');
    await wait(530);
    await go('/manage/library?view=catalog');
    await visible('.frontispiece img');
    await snap('blank-records');
    await size(720, 500);
    await visible('.blank-page .primary-link');
    await snap('blank-compact');
    assert.ok(await p.locator('.blank-page .primary-link').evaluate(el =>
      el.getBoundingClientRect().bottom <= el.closest('.index-scroll').getBoundingClientRect().bottom + 1));
    await size(1152, 660);
    await click('.lookup button:has-text("搜全书")');
    await visible('.still-lake');
    await snap('blank-search');
    assert.equal(await p.locator('.finder footer').count(), 0);
    await p.keyboard.press('Escape');
    await wait(400);
    await go('/manage/library?view=split');
    await snap('blank-simple');
    await go('/timeline/day/2099-12-31');
    await visible('.blank-page');
    await snap('blank-future');
    await press('回到今天');
    await wait(600);
    assert.ok(!p.url().includes('2099-12-31'));
    await go('/timeline/day/2022-09-12');
    await snap('blank-day');
    await press('写下这一天');
    await wait(600);
    await snap('blank-write');
    assert.match(p.url(), /2022-09-12/);
    assert.deepEqual(errors, []);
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
