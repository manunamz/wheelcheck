// The static demo (what Netlify serves), in Chromium at phone and desktop sizes: dummy scans load,
// starting a scan explains the demo and replays a chosen example, marks stay after a reload, and
// scan links open directly.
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

test('desktop: starting a scan explains the demo and offers a replay of an example', async () => {
  const page = await browser.newPage(SIZES.desktop);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(demo.url);
  await page.waitForSelector('#history .hist');
  assert.equal(await page.locator('#history .hist').count(), seeded.length);
  assert.match(await page.textContent('#engine'), /demo/);

  await page.fill('textarea[name=idea]', 'my own idea');
  await page.click('#compose [type=submit]');
  await page.waitForSelector('#demo-note[open]');
  assert.equal(await page.getAttribute('#demo-note a', 'href'), 'https://github.com/manunamz/wheelcheck');
  assert.equal(await page.locator('#history .hist').count(), seeded.length, 'no scan was started');
  assert.equal(await page.locator('#demo-note .demo-pick').count(), seeded.length);
  await page.click('#demo-note .demo-pick[value="d0a10002"]');
  await page.waitForSelector('.lanes .lane');
  assert.equal(await page.locator('.lanes .lane').count(), seeded[0].plan.angles.length, 'one lane per angle of the example');
  await page.waitForSelector('.strip', { timeout: 30000 });
  assert.match(await page.textContent('#center'), /uptime monitor/);
  await page.waitForSelector('#tab .coverage .cv');
  assert.ok(await page.$('#tab .ages .age-bar'));

  await page.click('#tab .grid tbody tr:nth-child(1)');
  await page.click('#detail [data-mark=knew]');
  await page.waitForSelector('#tab .grid tbody tr .mk');
  await page.reload();
  await page.waitForSelector('#tab .grid tbody tr .mk');
  assert.deepEqual(errors, []);
  await page.close();
});

test('with the recorder’s flag, a new scan replays the recorded run', async () => {
  const ctx = await browser.newContext(SIZES.desktop);
  await ctx.addInitScript(() => { window.__wheelcheckReplay = true; });
  const page = await ctx.newPage();
  await page.goto(demo.url);
  await page.waitForSelector('#compose');
  await page.fill('textarea[name=idea]', 'a voice-memo app for walks');
  await page.click('#compose [type=submit]');
  await page.waitForSelector('.lanes .lane');
  await page.waitForSelector('.strip', { timeout: 30000 });
  assert.match(await page.textContent('#center'), /Walk-and-talk/);
  await ctx.close();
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
