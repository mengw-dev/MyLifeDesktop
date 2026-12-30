const { _electron } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
module.exports = async function withSample(check) {
  const test = fs.mkdtempSync(path.resolve('build/panels-'));
  let app;
  try {
    fs.cpSync(fs.readFileSync('build/latest.txt', 'utf8').trim(), test, { recursive: true });
    fs.mkdirSync(path.join(test, '年鉴资料'));
    fs.writeFileSync(path.join(test, '体验年鉴.txt'), '独立样本');
    fs.copyFileSync('build/大学四年-示例.mylife', path.join(test, '年鉴资料', '我的年鉴.mylife'));
    app = await _electron.launch({
      executablePath: path.join(test, 'MyLife.exe'),
      args: ['--preview-hidden', '--force-device-scale-factor=1.25'],
      timeout: 18000,
    });
    const p = await app.firstWindow(),
      errors = [];
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('联网请求');
    });
    const wait = (n) => p.waitForTimeout(n),
      loc = (s) => p.locator(s).first(),
      click = async (s) => {
        await loc(s).click();
        await wait(230);
      };
    const size = async (w, h) => {
      await app.evaluate(
        ({ BrowserWindow }, wh) => BrowserWindow.getAllWindows()[0].setContentSize(...wh),
        [w, h],
      );
      await wait(500);
    };
    const go = async (url) => {
      await p.evaluate(
        (url) =>
          document.querySelector('#reader').__vue_app__.config.globalProperties.$router.push(url),
        url,
      );
      await wait(620);
    };
    const theme = async (name) => {
      await go('/account/settings');
      await click('.preferences label:has-text("' + name + '")');
      await wait(350);
    };
    const snap = async (name, s = '.popover-panel') => {
      await wait(420);
      const bounds = await loc(s).evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [
          innerWidth,
          innerHeight,
          x,
          y,
          width,
          height,
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight,
          el.scrollTop,
        ].map(Math.round);
      });
      console.log(name, bounds.join(' '));
      const data = await app.evaluate(async ({ BrowserWindow }) =>
        (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64'),
      );
      fs.writeFileSync('build/panel-' + name + '.png', Buffer.from(data, 'base64'));
      return bounds;
    };
    await p.waitForSelector('.day-photo img');
    const home = '/timeline?center=2024-05-18&scale=0.72',
      trigger = '.journey-actions .popover-trigger';
    await size(1280, 740);
    const esc = async () => {
      await p.keyboard.press('Escape');
      await wait(370);
    };
    await check({ app, p, wait, loc, click, size, go, theme, snap, home, trigger, esc });
    assert.deepEqual(errors, []);
  } catch (error) {
    if (app) console.log((await (await app.firstWindow()).locator('body').innerText()).slice(-500));
    throw error;
  } finally {
    if (app) await app.close().catch(() => {});
    fs.rmSync(test, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }
};
