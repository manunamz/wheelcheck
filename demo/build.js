// Builds the static demo into dist/: the app, the dummy scans, and a recorded run of the pipeline for
// each (on the fake engine, so no model and no cost) that the site can replay. demo/shim.js stands in
// for the server; starting a scan of your own explains that real checks run locally.
// `yarn build`; Netlify publishes dist/.
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { live, seeded } from './ideas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// One run of the real pipeline per example, on the fake engine, timed so the replay looks like the
// real thing. Runs go fast (fakeMs) and their timing is stretched by `stretch` afterwards.
async function record(example, { fakeMs, stretch }) {
  const dir = await mkdtemp(join(tmpdir(), 'wheelcheck-build-'));
  const script = join(dir, 'script.json');
  await writeFile(script, JSON.stringify({ plan: example.plan, research: example.research, report: example.report }));
  process.env.WHEELCHECK_FAKE_SCRIPT = script;
  process.env.WHEELCHECK_FAKE_MS = String(fakeMs);
  // The fake engine reads its script once per import, so each example imports a fresh copy.
  const engine = await import(`../src/engines/fake.js?${example.id}`);
  const { scan: run } = await import('../src/pipeline.js');

  const scan = { id: example.id, idea: example.idea, domain: example.domain, depth: 'quick', intake: example.intake, known: [], maxUsd: 5, events: [], costUsd: 0 };
  const events = [];
  const t0 = Date.now();
  const emit = (ev) => { events.push({ t: (Date.now() - t0) * stretch, ev }); };
  await run(scan, { engine, maxUsd: scan.maxUsd, emit, checkpoint: async () => {}, checkLinks: false, lookup: false });
  const duration = (Date.now() - t0) * stretch;
  await rm(dir, { recursive: true, force: true });

  // Match the example as saved: its own angles (the planner may add extra ones) and its total cost.
  const angles = example.plan.angles.length;
  const costs = events.filter((e) => e.ev.type === 'cost');
  const scale = example.costUsd / (costs.at(-1)?.ev.costUsd || 1);
  const kept = events.filter(({ ev }) => !(Number(/^research:(\d+)$/.exec(ev.stage ?? '')?.[1]) >= angles)).map(({ t, ev }) => ({
    t: Math.round(t),
    ev: ev.type === 'plan' ? { ...ev, plan: example.plan } : ev.type === 'cost' ? { ...ev, costUsd: Math.round(ev.costUsd * scale * 100) / 100 } : ev,
  }));
  return { duration: Math.round(duration), events: kept };
}

export async function build({ out = join(root, 'dist'), fakeMs = 100, stretch = 15, quiet = false } = {}) {
  const { ESTIMATES } = await import('../src/pipeline.js');
  const recordings = {};
  for (const example of [live, ...seeded]) recordings[example.id] = await record(example, { fakeMs, stretch });
  const data = {
    info: { engine: 'demo', model: '', estimates: ESTIMATES, limits: { quick: 5, thorough: 8 } },
    seeded,
    live,
    recordings,
  };

  await rm(out, { recursive: true, force: true });
  await cp(join(root, 'public'), out, { recursive: true });
  await cp(join(root, 'demo', 'shim.js'), join(out, 'demo-shim.js'));
  await writeFile(join(out, 'demo-data.js'), `window.WHEELCHECK_DEMO = ${JSON.stringify(data)};\n`);
  const index = await readFile(join(out, 'index.html'), 'utf8');
  const tag = '<script type="module" src="/app.js"></script>';
  if (!index.includes(tag)) throw new Error('index.html no longer loads /app.js the way the demo build expects');
  await writeFile(join(out, 'index.html'), index.replace(tag, `<script src="/demo-data.js"></script>\n  <script src="/demo-shim.js"></script>\n  ${tag}`));
  // Scan links (/s/<id>) are routes in the app, not files.
  await writeFile(join(out, '_redirects'), '/s/*  /index.html  200\n');
  const secs = Object.values(recordings).map((r) => r.duration / 1000);
  if (!quiet) console.log(`built the demo into ${out} (${seeded.length} scans; replays of ${Math.min(...secs).toFixed(0)}–${Math.max(...secs).toFixed(0)}s)`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build();
