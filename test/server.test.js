// The server on the fake engine: guards, a full scan, failure and resume, restart recovery, the cap.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 4319;
const base = `http://localhost:${PORT}`;
const data = mkdtempSync(join(tmpdir(), 'wheelcheck-server-'));
let server;

async function start(env = {}) {
  server?.kill();
  if (server) await new Promise((r) => server.once('exit', r));
  server = spawn('node', ['src/server.js'], {
    env: { ...process.env, PORT, WHEELCHECK_ENGINE: 'fake', WHEELCHECK_DATA: data, WHEELCHECK_FAKE_MS: '0', WHEELCHECK_FAKE_FAIL: '', ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => server.stdout.once('data', r));
}
after(() => { server?.kill(); rmSync(data, { recursive: true, force: true }); });

const json = { 'content-type': 'application/json' };
const api = (path, opts = {}) => fetch(`${base}/api/${path}`, opts);
const post = (path, body, headers = {}) => api(path, { method: 'POST', headers: { ...json, ...headers }, body: JSON.stringify(body) });
const scan = (id) => api(`scans/${id}`).then((r) => r.json());
async function finish(id) {
  for (let i = 0; i < 100; i++) {
    const s = await scan(id);
    if (s.status !== 'running') return s;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('scan did not finish');
}

test('other websites cannot start scans', async () => {
  await start();
  assert.equal((await post('scans', { idea: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await api('scans', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"idea":"x"}' })).status, 403);
  // fetch won't send a custom Host header, so use a raw request (as a DNS-rebinding page would arrive).
  const status = await new Promise((resolve, reject) => {
    request({ port: PORT, path: '/api/info', headers: { host: `evil.example:${PORT}` } }, (res) => resolve(res.statusCode)).on('error', reject).end();
  });
  assert.equal(status, 403);
});

test('a scan runs to a report, with links labelled by what was opened', async () => {
  const res = await post('scans', { idea: 'a folding gear rack', intake: { audience: 'customers' } }, { origin: base });
  assert.equal(res.status, 201);
  const s = await finish((await res.json()).id);
  assert.equal(s.status, 'done');
  assert.ok(s.plan.angles.some((a) => a.name === 'Permission and safety'));
  assert.ok(s.report.landscape.length > 0);
  for (const f of s.report.landscape) {
    assert.ok(['page', 'site', 'none'].includes(f.opened));
    assert.equal(f.link, 'unchecked');
  }
  assert.ok(s.costUsd > 0);
});

test('solutions the person gives join the list, marked as theirs', async () => {
  const known = 'https://github.com/someone/thing\nexample.org/other-thing\nnot a link';
  const res = await post('scans', { idea: 'a folding gear rack', known }, { origin: base });
  const s = await finish((await res.json()).id);
  assert.equal(s.status, 'done');
  assert.deepEqual(s.known, ['https://github.com/someone/thing', 'https://example.org/other-thing']);
  const yours = s.report.landscape.filter((f) => f.tier === 'yours');
  assert.deepEqual(yours.map((f) => f.name).sort(), ['example.org/other-thing', 'someone/thing']);
  assert.equal(yours.find((f) => f.name === 'someone/thing').kind, 'open-source');
  assert.ok(!('given' in s.report), 'the synthesizer\'s notes are folded into the list');
});

test('marks, decision and outcome are saved; done scans do not resume', async () => {
  const { id } = await (await post('scans', { idea: 'patch me' })).json();
  await finish(id);
  const res = await api(`scans/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ decision: 'build', followUp: 'yes', marks: { 0: 'knew' }, outcome: 'started' }) });
  assert.equal(res.status, 200);
  const s = await scan(id);
  assert.deepEqual([s.decision, s.followUp, s.marks['0'], s.outcome], ['build', 'yes', 'knew', 'started']);
  assert.equal((await post(`scans/${id}/resume`, {})).status, 409);
  assert.equal((await api(`scans/${id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await api(`scans/${id}`)).status, 404);
});

test('failed researchers are kept as failed, and resuming retries just them', async () => {
  await start({ WHEELCHECK_FAKE_FAIL: 'research' });
  const { id } = await (await post('scans', { idea: 'everyone fails' })).json();
  const failed = await finish(id);
  assert.equal(failed.status, 'failed');
  assert.match(failed.error, /all researchers failed/);
  assert.ok(failed.plan, 'the plan was saved');

  await start();
  assert.equal((await post(`scans/${id}/resume`, {})).status, 200);
  const done = await finish(id);
  assert.equal(done.status, 'done');
  assert.ok(done.research.every((r) => !r.error));
  // Events from both runs are kept: the plan ran once, the researchers twice.
  const ran = (stage) => done.events.filter((e) => e.type === 'stage' && e.stage === stage && e.status === 'running').length;
  assert.equal(ran('plan'), 1, 'the plan was not redone');
  assert.equal(ran('research:0'), 2);
});

test('a scan saved as running is marked interrupted on restart', async () => {
  writeFileSync(join(data, 'deadbeef.json'), JSON.stringify({ id: 'deadbeef', idea: 'cut off', status: 'running', createdAt: Date.now(), events: [], costUsd: 0 }));
  await start();
  const s = await scan('deadbeef');
  assert.equal(s.status, 'interrupted');
  const events = await (await api('scans/deadbeef/events')).text();
  assert.match(events, /"type":"end","status":"interrupted"/);
});

test('a cap too low for the researchers stops before research and says so', async () => {
  const { id } = await (await post('scans', { idea: 'cheap', maxUsd: 0.5 })).json();
  const s = await finish(id);
  assert.equal(s.status, 'failed');
  assert.match(s.error, /spending cap too low/);
});
