// Records media/demo.mp4 and media/demo.webp from the real app on dummy data (no model, no cost).
// Needs ffmpeg and img2webp. `yarn demo:record`; KEEP=1 keeps the frames in demo/out for checking.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveDemo } from './serve.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'demo', 'out');
const media = join(root, 'media');
const FADE = 0.3;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
mkdirSync(media, { recursive: true });

// Cursor, click ripple, captions and the end card, drawn in the page since headless capture has none.
const overlay = () => {
  const css = `
    #demo-cursor { position: fixed; z-index: 99999; left: 0; top: 0; width: 22px; height: 22px; pointer-events: none; transform: translate(-3px, -2px); transition: opacity .2s; }
    .demo-ripple { position: fixed; z-index: 99998; width: 36px; height: 36px; margin: -18px 0 0 -18px; border-radius: 50%; border: 2px solid #3cc6ad; pointer-events: none; animation: demo-ripple .5s ease-out forwards; }
    @keyframes demo-ripple { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
    #demo-caption { position: fixed; z-index: 99997; left: 254px; bottom: 40px; padding: 14px 20px 16px; border-radius: 12px; pointer-events: none;
      background: rgb(15 22 28 / .92); border: 1px solid #25313b; box-shadow: 0 10px 40px rgb(0 0 0 / .45); opacity: 0; transform: translateY(8px); transition: opacity .25s, transform .25s; max-width: 560px; }
    #demo-caption.on { opacity: 1; transform: none; }
    #demo-caption b { display: block; font: 700 28px/1.15 ui-sans-serif, -apple-system, Inter, system-ui, sans-serif; color: #3cc6ad; letter-spacing: -.01em; }
    #demo-caption span { display: block; margin-top: 6px; font: 15px/1.4 ui-sans-serif, -apple-system, Inter, system-ui, sans-serif; color: #e3e9ee; }
    #demo-end { position: fixed; inset: 0; z-index: 99996; display: grid; place-items: center; background: #0f161c; opacity: 0; transition: opacity .4s; pointer-events: none; }
    #demo-end.on { opacity: 1; }
    #demo-end div { text-align: center; }
    #demo-end img { width: 120px; height: 120px; border-radius: 26px; }
    #demo-end h1 { margin: 22px 0 6px; font: 700 54px ui-monospace, Menlo, monospace; color: #3cc6ad; letter-spacing: -.03em; }
    #demo-end p { margin: 0; font: 20px ui-sans-serif, -apple-system, Inter, system-ui, sans-serif; color: #e3e9ee; }
    #demo-end small { display: block; margin-top: 14px; font: 15px ui-sans-serif, -apple-system, Inter, system-ui, sans-serif; color: #8b99a6; }`;
  addEventListener('DOMContentLoaded', () => {
    const style = Object.assign(document.createElement('style'), { textContent: css });
    const cursor = Object.assign(document.createElement('div'), { id: 'demo-cursor' });
    cursor.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2l14 9-6 1.5L8 19z" fill="#fff" stroke="#0f161c" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const caption = Object.assign(document.createElement('div'), { id: 'demo-caption' });
    const end = Object.assign(document.createElement('div'), { id: 'demo-end' });
    end.innerHTML = '<div><img src="/favicon.svg" alt=""><h1>wheelcheck</h1><p>Am I reinventing the wheel?</p><small>Software, physical products, services, and more · github.com/manunamz/wheelcheck</small></div>';
    document.body.append(style, cursor, caption, end);
    const pos = JSON.parse(sessionStorage.getItem('demo-cursor') || '[640,360]');
    cursor.style.left = `${pos[0]}px`; cursor.style.top = `${pos[1]}px`;
    addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX}px`; cursor.style.top = `${e.clientY}px`;
      sessionStorage.setItem('demo-cursor', JSON.stringify([e.clientX, e.clientY]));
    }, true);
    addEventListener('mousedown', (e) => {
      const r = Object.assign(document.createElement('div'), { className: 'demo-ripple' });
      r.style.left = `${e.clientX}px`; r.style.top = `${e.clientY}px`;
      document.body.append(r); setTimeout(() => r.remove(), 600);
    }, true);
    window.__demo = {
      caption(big, sub) { caption.innerHTML = `<b>${big}</b><span>${sub}</span>`; caption.classList.add('on'); },
      hide() { caption.classList.remove('on'); },
      end() { end.classList.add('on'); cursor.style.opacity = 0; caption.classList.remove('on'); },
    };
  });
};

const { url, stop } = await serveDemo({ quiet: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
await context.addInitScript(() => { window.__wheelcheckReplay = true; });  // film a recorded scan instead of the demo's notice
await context.addInitScript(overlay);
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

let frames = null;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  frames?.push({ data, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

const pause = (ms) => page.waitForTimeout(ms);
const shots = [];
async function shot(name, speed, fn) {
  frames = [];
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  // A tiny scroll nudge forces a first frame even on a static screen.
  await page.evaluate(() => window.scrollBy(0, 0));
  const start = Date.now() / 1000;
  await fn();
  const stopAt = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  const dir = join(out, name);
  mkdirSync(dir);
  const list = [];
  const kept = frames.filter((f) => f.t >= start - 0.5);
  kept.forEach((f, i) => {
    const file = `${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(f.data, 'base64'));
    const next = kept[i + 1]?.t ?? stopAt;
    list.push(`file '${file}'`, `duration ${Math.max(0.001, next - Math.max(f.t, start)).toFixed(3)}`);
  });
  list.push(`file '${String(kept.length - 1).padStart(5, '0')}.jpg'`);
  writeFileSync(join(dir, 'list.txt'), list.join('\n'));
  const clip = join(out, `${name}.mp4`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'),
    '-vf', `setpts=PTS/${speed},fps=30,scale=1920:1080:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', clip]);
  shots.push(clip);
  console.log(`shot ${name}: ${kept.length} frames, ${(stopAt - start).toFixed(1)}s at ${speed}x`);
}

// Move the cursor smoothly to an element and click it.
async function click(locator, { steps = 18, hold = 220 } = {}) {
  // Off-screen (the form is taller than the frame): glide it into view first.
  const visible = await locator.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  if (!visible) {
    await locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await pause(700);
  }
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
  await pause(120);
  await page.mouse.down();
  await page.mouse.up();
  await pause(hold);
}
const caption = (big, sub) => page.evaluate(([b, s]) => window.__demo.caption(b, s), [big, sub]);
const hide = () => page.evaluate(() => window.__demo.hide());

await page.goto(url);
await page.waitForSelector('#compose');
await page.mouse.move(820, 520);
await pause(400);

await shot('1-title', 1, async () => {
  await pause(500);
  await caption('wheelcheck', 'Am I reinventing the wheel?');
  await pause(2600);
});

await shot('2-ask', 1.35, async () => {
  await caption('Describe any idea', 'Software, physical products, services, and more');
  await click(page.locator('textarea[name=idea]'));
  await page.fill('textarea[name=idea]', '');
  await page.keyboard.type('A voice-memo app for walks: I ramble into my phone, and an AI turns it into a to-do list and holds calendar time for the big items.', { delay: 14 });
  await pause(300);
  await click(page.locator('.seg[data-name=worth] [data-v=use]'), { steps: 14 });
  await click(page.locator('.seg[data-name=worth] [data-v=learn]'), { steps: 10 });
  await click(page.locator('.seg[data-name=hours] [data-v=month]'), { steps: 12 });
  await click(page.locator('.seg[data-name=audience] [data-v=self]'), { steps: 12 });
  await click(page.locator('#compose [type=submit]'), { steps: 16, hold: 100 });
});

await shot('3-research', 1.25, async () => {
  await caption('Researchers fan out', 'Each searches its own angle, in parallel');
  await page.waitForSelector('.lanes .lane');
  await page.mouse.move(700, 430, { steps: 20 });
  await page.waitForSelector('.strip', { timeout: 30000 });
  await hide();
  await pause(300);
});

await shot('4-verdict', 1, async () => {
  await caption('A move, not a score', 'Bands with confidence; dealbreakers kept apart');
  await page.mouse.move(1010, 110, { steps: 24 });
  await pause(1400);
  await page.mouse.move(520, 200, { steps: 22 });
  await pause(1500);
});

await shot('5-coverage', 1, async () => {
  await caption('Am I reinventing it?', 'Each part of the idea, against the closest finds');
  await page.locator('#tab .coverage').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  await pause(700);
  const open = page.locator('#tab .cov .gap-tag').first();
  const box = await open.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 });
  await pause(1600);
  const cell = await page.locator('#tab .cov tbody tr:last-child td[data-i]').last().boundingBox();
  await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2, { steps: 18 });
  await pause(1400);
});

await shot('5-findings', 1.1, async () => {
  await caption("What's out there", 'And whether a researcher actually read the page');
  await click(page.locator('#tab .grid tbody tr').nth(1), { steps: 20, hold: 900 });
  await click(page.locator('#tab .grid tbody tr').nth(3), { steps: 14, hold: 900 });
  await click(page.locator('#detail [data-mark=knew]'), { steps: 22, hold: 900 });
});

await shot('6-test', 1.15, async () => {
  await caption('The cheapest test', 'The riskiest belief, and when to stop');
  await click(page.locator('.tabs [data-tab=verdict]'), { steps: 18, hold: 500 });
  await page.mouse.move(640, 460, { steps: 10 });
  for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, 120); await pause(90); }
  await pause(1100);
  await click(page.locator('#followup [data-v=yes]'), { steps: 24, hold: 1100 });
});

await shot('7-spread', 1.15, async () => {
  await caption('Any kind of idea', 'Dev tools, AI side projects, physical things, community needs');
  await page.mouse.move(110, 200, { steps: 20 });
  await pause(500);
  await click(page.locator('.hist', { hasText: 'uptime' }), { steps: 14, hold: 1400 });
  await click(page.locator('.hist', { hasText: 'storybook' }), { steps: 14, hold: 1500 });
});

await shot('8-end', 1, async () => {
  await page.evaluate(() => window.__demo.end());
  await pause(2800);
});

await browser.close();
stop();

// Join the shots with short crossfades, then encode to the sizes in the umbrella README.
const durations = shots.map((f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString()));
const inputs = shots.flatMap((f) => ['-i', f]);
let graph = '';
let last = '[0:v]';
let offset = 0;
for (let i = 1; i < shots.length; i++) {
  offset += durations[i - 1] - FADE;
  const label = i === shots.length - 1 ? '[v]' : `[x${i}]`;
  graph += `${last}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${label};`;
  last = label;
}
const cut = join(out, 'cut.mp4');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', graph.slice(0, -1), '-map', '[v]', '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', cut]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', cut, '-vf', 'scale=-2:1080', '-c:v', 'libx264', '-crf', '28', '-preset', 'veryslow', '-tune', 'animation',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(media, 'demo.mp4')]);
const pngs = join(out, 'webp');
mkdirSync(pngs);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(media, 'demo.mp4'), '-vf', 'fps=10,scale=720:-1:flags=lanczos', join(pngs, '%05d.png')]);
const files = execFileSync('ls', [pngs]).toString().trim().split('\n').map((f) => join(pngs, f));
execFileSync('img2webp', ['-loop', '0', '-lossy', '-q', '55', '-m', '6', '-d', '100', ...files, '-o', join(media, 'demo.webp')]);

const total = durations.reduce((a, b) => a + b, 0) - FADE * (shots.length - 1);
console.log(`demo.mp4 ${total.toFixed(1)}s → media/`);
if (!process.env.KEEP) rmSync(out, { recursive: true, force: true });
