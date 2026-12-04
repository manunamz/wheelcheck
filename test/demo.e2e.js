// The static demo (what Netlify serves), in Chromium at phone and desktop sizes: dummy scans load,
// a new scan replays the recording, marks stay after a reload, and scan links open directly.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { serveDemo } from '../demo/serve.js';
import { seeded } from '../demo/ideas.js';

const PORT = 4320;
const out = mkdtempSync(join(tmpdir(), 'wheelcheck-demo-e2e-'));
let demo, browser;

before(async () => {
  demo = await serveDemo({ port: PORT, out: join(out, 'dist'), quiet: true });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); demo?.stop(); rmSync(out, { recursive: true, force: true }); });

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 } },
};
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test('desktop: dummy scans, a replayed scan, marks kept after reload', async () => {
  const page = await browser.newPage(SIZES.desktop);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(demo.url);
  await page.waitForSelector('#history .hist');
  assert.equal(await page.locator('#history .hist').count(), seeded.length);
  assert.match(await page.textContent('#engine'), /demo/);
  assert.match(await page.inputValue('textarea[name=idea]'), /voice-memo app/, 'the idea box starts on the recorded idea');

  await page.click('.hist:has-text("uptime")');
  await page.waitForSelector('#tab .coverage .cv');
  assert.ok(await page.$('#tab .ages .age-bar'));

  await page.click('header a.btn[href="/"]');
  await page.waitForSelector('#compose');
  await page.click('#compose [type=submit]');
  await page.waitForSelector('.lanes .lane');
  await page.waitForSelector('.strip', { timeout: 30000 });
  assert.match(await page.textContent('#center'), /Walk-and-talk/);

  await page.click('#tab .grid tbody tr:nth-child(1)');
  await page.click('#detail [data-mark=knew]');
  await page.waitForSelector('#tab .grid tbody tr .mk');
  await page.reload();
  await page.waitForSelector('#tab .grid tbody tr .mk');
  assert.equal(await page.locator('#history .hist').count(), seeded.length + 1);
  assert.deepEqual(errors, []);
  await page.close();
});

test('phone: scan links open directly and nothing scrolls sideways', async () => {
  const ctx = await browser.newContext(SIZES.phone);
  const page = await ctx.newPage();
  await page.goto(`${demo.url}/s/d0a10006`);
  await page.waitForSelector('.strip');
  assert.match(await page.textContent('#center'), /storybook/);
  assert.ok(await noSideScroll(page));
  await page.goto(demo.url);
  await page.waitForSelector('#compose');
  assert.ok(await noSideScroll(page));
  await ctx.close();
});
