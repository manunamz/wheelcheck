// Drives the app in Chromium on the fake engine, at phone and desktop sizes. Run with `yarn test:e2e`.
// SHOTS=dir saves a screenshot of each step.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const PORT = 4318;
const base = `http://localhost:${PORT}`;
const data = mkdtempSync(join(tmpdir(), 'wheelcheck-e2e-'));
const SHOTS = process.env.SHOTS;
let server;
let browser;

before(async () => {
  server = spawn('node', ['src/server.js'], {
    env: { ...process.env, PORT, WHEELCHECK_ENGINE: 'fake', WHEELCHECK_DATA: data, WHEELCHECK_FAKE_MS: '150' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => server.stdout.once('data', r));
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); rmSync(data, { recursive: true, force: true }); });

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1280, height: 800 } },
};

async function open(size) {
  const ctx = await browser.newContext({ ...SIZES[size], permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  return { page, errors, shot: (name) => SHOTS && page.screenshot({ path: join(SHOTS, `${size}-${name}.png`), fullPage: true }) };
}

const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

for (const size of ['phone', 'desktop']) {
  test(`${size}: ask, watch, read the findings, decide`, async () => {
    const { page, errors, shot } = await open(size);
    const tap = (sel) => (size === 'phone' ? page.tap(sel) : page.click(sel));

    await page.waitForSelector('#compose');
    assert.ok(await noSideScroll(page), 'no sideways scroll on the form');
    await shot('compose');
    await page.fill('textarea[name=idea]', `a ${size} test idea`);
    await tap('.seg[data-name=worth] [data-v=learn]');
    await tap('.seg[data-name=audience] [data-v=customers]');
    await page.fill('input[name=spendNote]', 'six Saturdays and $250 for parts');
    await page.fill('textarea[name=known]', 'github.com/someone/thing');
    await tap('#compose [type=submit]');

    await page.waitForSelector('.lanes .lane');
    await shot('running');
    await page.waitForSelector('#tab .grid tbody tr', { timeout: 15000 });
    assert.ok(await noSideScroll(page), 'no sideways scroll on the results');
    assert.match(await page.textContent('.strip'), /exists/);
    assert.ok(await page.$('#tab .ages .age-row .age-bar'), 'the ages chart renders');
    assert.ok(await page.$('#tab .grid .t-yours'), 'the given repo is in the list');
    assert.ok(await page.$('#tab .coverage .cov tbody .cv'), 'the coverage grid renders');
    await shot('findings');

    // A finding: a bottom sheet on the phone, the right pane on desktop.
    await tap('#tab .grid tbody tr:nth-child(2)');
    await page.waitForSelector('#detail .finding h2');
    if (size === 'phone') assert.ok(await page.evaluate(() => document.body.classList.contains('sheet')), 'sheet opens');
    await tap('#detail [data-mark=knew]');
    await page.waitForSelector('#tab .grid tbody tr .mk');
    await shot('finding');
    if (size === 'phone') {
      await tap('#detail .sheet-close');
      assert.ok(!(await page.evaluate(() => document.body.classList.contains('sheet'))), 'sheet closes');
    }

    await tap('.tabs [data-tab=verdict]');
    await page.waitForSelector('.verdict .v');
    await tap('#followup [data-v=no]');
    await page.waitForSelector('.relabel');
    await page.selectOption('#decision-sel', 'use');
    await shot('verdict');

    await tap('.tabs [data-tab=trail]');
    await page.waitForSelector('.trail .queries code');
    assert.match(await page.textContent('.trail dl'), /can spend, in their words\s*six Saturdays and \$250 for parts/);

    // Share falls back to the clipboard where there is no share sheet.
    await page.evaluate(() => { delete Navigator.prototype.share; });
    await tap('#share-btn');
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Checked with wheelcheck/);

    // Scans list: a drawer on the phone, always visible on desktop.
    if (size === 'phone') {
      assert.ok(!(await page.isVisible('#scans .hist')) || !(await page.evaluate(() => document.body.classList.contains('drawer'))));
      await tap('#scans-btn');
      await page.waitForFunction(() => document.body.classList.contains('drawer'));
      await page.waitForTimeout(300);
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `${size}-drawer.png`) });
    }
    assert.match(await page.textContent('#history'), /use/);
    await shot('scans');

    // Theme toggle cycles and is remembered.
    if (size === 'phone') await page.evaluate(() => document.body.classList.remove('drawer'));
    await tap('#theme-btn');
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    assert.equal(theme, 'light');
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');

    assert.deepEqual(errors, []);
  });
}

test('desktop keys: j/k move, x marks, 2 opens the verdict, n starts over', async () => {
  const { page, errors } = await open('desktop');
  await page.fill('textarea[name=idea]', 'keyboard idea');
  await page.keyboard.press('Meta+Enter');
  await page.waitForSelector('#tab .grid tbody tr', { timeout: 15000 });
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  assert.equal(await page.locator('#tab .grid tbody tr.sel').count(), 1);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#tab .grid tbody tr')].findIndex((r) => r.classList.contains('sel'))), 2);
  await page.keyboard.press('x');
  await page.waitForSelector('#tab .grid tbody tr.sel .mk');
  await page.keyboard.press('2');
  await page.waitForSelector('.verdict');
  await page.keyboard.press('n');
  await page.waitForSelector('#compose');
  assert.deepEqual(errors, []);
});
