// Builds the static demo into dist/: the app, the dummy scans, and a recorded run of the pipeline
// (on the fake engine, so no model and no cost) that the video recorder replays. demo/shim.js stands
// in for the server; starting a scan on the site explains that real checks run locally.
// `yarn build`; Netlify publishes dist/.
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { live, seeded } from './ideas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// One run of the real pipeline, timed, so the replay looks like the real thing.
async function record(fakeMs) {
  const dir = await mkdtemp(join(tmpdir(), 'wheelcheck-build-'));
  const script = join(dir, 'live.json');
  await writeFile(script, JSON.stringify({ plan: live.plan, research: live.research, report: live.report }));
  process.env.WHEELCHECK_FAKE_SCRIPT = script;
  process.env.WHEELCHECK_FAKE_MS = String(fakeMs);
  const engine = await import('../src/engines/fake.js');
  const { scan: run, ESTIMATES } = await import('../src/pipeline.js');

  const scan = { id: 'recording', idea: live.idea, domain: 'auto', depth: 'quick', intake: live.intake, known: [], maxUsd: 5, events: [], costUsd: 0 };
  const events = [];
  const t0 = Date.now();
  const emit = (ev) => { scan.events.push(ev); events.push({ t: Date.now() - t0, ev }); };
  const out = await run(scan, { engine, maxUsd: scan.maxUsd, emit, checkpoint: async () => {}, checkLinks: false, lookup: false });
  const duration = Date.now() - t0;
  await rm(dir, { recursive: true, force: true });
  const { plan, research, costUsd } = scan;
  return { ESTIMATES, recording: { duration, events, scan: { idea: live.idea, plan, research, report: out.report, costUsd } } };
}

export async function build({ out = join(root, 'dist'), fakeMs = 1500, quiet = false } = {}) {
  const { ESTIMATES, recording } = await record(fakeMs);
  const data = {
    info: { engine: 'demo', model: '', estimates: ESTIMATES, limits: { quick: 5, thorough: 8 } },
    seeded,
    recording,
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
  if (!quiet) console.log(`built the demo into ${out} (${seeded.length} scans, a ${(recording.duration / 1000).toFixed(1)}s replay)`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build();
