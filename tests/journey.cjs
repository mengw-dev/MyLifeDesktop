const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

async function run() {
  const test = fs.mkdtempSync(path.resolve('build/书写测试-'));
  fs.cpSync(fs.readFileSync('build/latest.txt', 'utf8').trim(), test, { recursive: true });
  const app = await _electron.launch({
    executablePath: path.join(test, 'MyLife.exe'),
    args: ['--preview-hidden', '--force-device-scale-factor=1.5'],
  });
  const p = await app.firstWindow();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140));
  });
  p.setDefaultTimeout(6200);
  const click = (s) =>
    p
      .locator(s)
      .first()
      .evaluate((b) => b.click());
  const wait = (ms) => p.waitForTimeout(ms);
  const state = () => p.evaluate(() => window.journal.invoke('state'));
  const go = async (path) => {
    await p.evaluate(
      (path) =>
        document.querySelector('#reader').__vue_app__.config.globalProperties.$router.push(path),
      path,
    );
    await wait(550);
  };
  try {
    await p.waitForSelector('.yearbook-opening .cover');
    await click('.cover');
    await p.waitForSelector('.journey-viewport');
    await click('.write-today');
    await p.waitForSelector('.diary-form');
    await p.evaluate(
      async (bytes) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], '印记.png', {
            type: 'image/png',
          }),
        );
        window.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer }));
      },
      fs.readFileSync('assets/mylife.png', 'base64'),
    );
    await p.waitForSelector('.attached-item');
    await p.keyboard.press('Control+s');
    await p.waitForSelector('.day-content img');
    assert.equal((await state()).items[0].photos.length, 1);
    console.log('photo only, drop and Ctrl+S OK');
    await click('.day-content button:has-text("编辑")');
    const text = '在路边的长椅停了一会，雨快停了。'.repeat(420);
    await p.fill('textarea[aria-label=正文]', text);
    await click('.diary-form button[type=submit]');
    await p.waitForSelector('.diary-form', { state: 'detached' });
    await p.waitForSelector('.folio-number .part');
    const part = () => p.locator('.folio-number .part').innerText();
    console.log('pages', await part());
    await click('.page-turn.next');
    await wait(950);
    assert.match(await part(), /2\//);
    assert.equal((await state()).items[0].text, text);
    console.log('long text continuation OK');
    for (const [type, field] of [['event', 'input[placeholder="一件值得记住的事"]']]) {
      await go('/timeline/day/2025-09-18');
      await click('.book-actions .popover-trigger');
      await p.waitForSelector('.create-kinds');
      assert.equal(await p.locator('.create-kinds button').count(), 2);
      assert.equal(await p.locator('.create-kinds .study').count(), 0);
      await click('.create-kinds .' + type);
      await p.fill(field, '秋天的散步');
      await click('.editor-fields [type=submit]');
      await wait(750);
      assert.ok((await state()).items.some((e) => e.kind === type && e.date === '2025-09-18'));
      console.log(type, 'OK');
    }
    await go('/manage/months');
    await click('button:has-text("写下本月回顾")');
    {
      await p.fill('.month-editor textarea', '这一个月走过的地方');
      await click('.month-editor [type=submit]');
      await wait(680);
      assert.ok((await state()).reviews.some((e) => e.text.includes('走过的地方')));
      console.log('month review OK');
    }
    const legacyId = await p.evaluate(async () => {
      const id = crypto.randomUUID();
      await window.journal.invoke('save', {
        entry: {
          id,
          rev: 0,
          date: '2025-06-02',
          kind: 'study',
          tags: '学习记录',
          title: '旧日札记',
          text: '原文',
          understanding: '旧理解',
          questions: '旧问题',
          weather: '',
          photos: [],
          later: [],
        },
        files: [],
        snapshot: false,
      });
      return id;
    });
    await p.reload();
    await p.waitForSelector('.journey-viewport');
    await go('/timeline/day/2025-06-02');
    await p.waitForSelector('#reader .day-content:has-text("旧日札记")')
    const leaf = await p.locator('#reader .day-content:has-text("旧日札记")').innerText();
    for (const word of ['原文', '旧理解', '旧问题', '生活日记']) assert.ok(leaf.includes(word), leaf);
    assert.ok(!leaf.includes('学习记录'));
    assert.equal((await state()).items.find((e) => e.id === legacyId).kind, 'study');
    console.log('legacy study shown as diary without rewriting OK');
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(errors, (await p.locator('body').innerText()).slice(-280));
    throw e;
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
