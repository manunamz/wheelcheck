// Runs wheelcheck on dummy data with no model: seven finished scans in the sidebar, and a scripted
// scan (the voice-memo idea) that replays when you start one. `yarn demo` → http://localhost:4316
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { live, seeded } from './ideas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEMO_PORT = Number(process.env.PORT || 4316);

export async function serveDemo({ port = DEMO_PORT, fakeMs = 700, quiet = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'wheelcheck-demo-'));
  const data = join(dir, 'scans');
  mkdirSync(data);
  for (const s of seeded) writeFileSync(join(data, `${s.id}.json`), JSON.stringify(s, null, 2));
  const script = join(dir, 'live.json');
  writeFileSync(script, JSON.stringify({ plan: live.plan, research: live.research, report: live.report }));

  const server = spawn('node', ['src/server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), WHEELCHECK_ENGINE: 'fake', WHEELCHECK_DATA: data, WHEELCHECK_FAKE_SCRIPT: script, WHEELCHECK_FAKE_MS: String(fakeMs) },
    stdio: ['ignore', 'pipe', quiet ? 'ignore' : 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('exit', (code) => reject(new Error(`demo server exited (${code})`)));
  });
  const stop = () => { server.kill(); rmSync(dir, { recursive: true, force: true }); };
  return { url: `http://localhost:${port}`, live, stop };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url, live: idea, stop } = await serveDemo();
  console.log(`wheelcheck demo → ${url}  (dummy data, no model; start a scan to replay “${idea.report.title}”)`);
  process.on('SIGINT', () => { stop(); process.exit(0); });
}
