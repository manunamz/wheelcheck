import { createServer } from 'node:http';
import { readFile, readdir, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { scan as runScan, ESTIMATES } from './pipeline.js';
import { parseGiven } from './given.js';

const here = dirname(fileURLToPath(import.meta.url));
// Settings from .env, if there is one (see .env.example); the shell's own variables win.
try { process.loadEnvFile(join(here, '..', '.env')); } catch {}
const PUBLIC = join(here, '..', 'public');
const DATA = process.env.WHEELCHECK_DATA || join(here, '..', 'data', 'scans');
const PORT = Number(process.env.PORT || 4317);
const MODEL = process.env.WHEELCHECK_MODEL || '';
// Default spend limit per scan, by depth: a little above what each typically costs (quick ≈ $3, thorough ≈ $7).
// WHEELCHECK_MAX_USD sets one limit for both.
const LIMITS = process.env.WHEELCHECK_MAX_USD
  ? { quick: Number(process.env.WHEELCHECK_MAX_USD), thorough: Number(process.env.WHEELCHECK_MAX_USD) }
  : { quick: 5, thorough: 8 };

// Engine: the Claude API when a key is configured, else the local Claude Code CLI.
const engineName = process.env.WHEELCHECK_ENGINE || (process.env.ANTHROPIC_API_KEY ? 'api' : 'cli');
if (!['api', 'cli', 'fake'].includes(engineName)) throw new Error(`WHEELCHECK_ENGINE must be api, cli or fake, not ${engineName}`);
const engine = await import(`./engines/${engineName}.js`);

await mkdir(DATA, { recursive: true });

// id -> { scan, listeners:Set<res>, controller }
const live = new Map();

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const ID = /^[0-9a-f]{8}$/;

// Writes are serialized per scan and atomic, so concurrent checkpoints can't interleave.
const writes = new Map();
function save(scan) {
  const file = join(DATA, `${scan.id}.json`);
  const next = (writes.get(scan.id) ?? Promise.resolve()).then(async () => {
    await writeFile(`${file}.tmp`, JSON.stringify(scan, null, 2));
    await rename(`${file}.tmp`, file);
  });
  writes.set(scan.id, next.catch(() => {}));
  return next;
}
const load = async (id) => JSON.parse(await readFile(join(DATA, `${id}.json`), 'utf8'));
const get = async (id) => live.get(id)?.scan ?? (await load(id).catch(() => null));

// A scan saved as running with no live process was cut off by a restart.
for (const f of (await readdir(DATA)).filter((f) => f.endsWith('.json'))) {
  const scan = await load(f.slice(0, -5)).catch(() => null);
  if (scan?.status === 'running') {
    scan.status = 'interrupted';
    scan.error = 'The server stopped during this scan. Resume to continue from the last finished stage.';
    await save(scan);
  }
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return JSON.parse(body || '{}');
}

// Only this machine's browser, on this app's own origin, may use the API.
// Blocks other websites (CSRF) and DNS-rebinding hosts from starting paid scans.
const LOCAL_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
function allowed(req) {
  if (!LOCAL_HOSTS.has(req.headers.host)) return false;
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.origin;
  if (origin && !LOCAL_HOSTS.has(origin.replace(/^https?:\/\//, ''))) return false;
  // A JSON body can't be sent cross-site without a CORS preflight, which this server never grants.
  if (req.method === 'POST' || req.method === 'PATCH') return (req.headers['content-type'] ?? '').startsWith('application/json');
  return true;
}

function start(scan) {
  const controller = new AbortController();
  const entry = { scan, listeners: new Set(), controller };
  live.set(scan.id, entry);
  scan.status = 'running';
  scan.error = undefined;

  const emit = (event) => {
    event.at = Date.now();
    scan.events.push(event);
    for (const res of entry.listeners) res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  runScan(scan, {
    engine, model: MODEL, maxUsd: scan.maxUsd, emit, signal: controller.signal, checkpoint: () => save(scan),
    checkLinks: engineName !== 'fake',
  })
    .then((out) => {
      Object.assign(scan, out, { status: 'done' });
    })
    .catch((err) => {
      scan.status = controller.signal.aborted ? 'cancelled' : 'failed';
      scan.error = err.message;
    })
    .finally(async () => {
      scan.finishedAt = Date.now();
      await save(scan).catch((err) => console.error(`save ${scan.id}:`, err.message));
      live.delete(scan.id);
      emit({ type: 'end', status: scan.status, error: scan.error });
      for (const res of entry.listeners) res.end();
    });
}

const summary = ({ id, idea, status, createdAt, report, costUsd, plan, decision }) => ({
  id, idea, status, createdAt, costUsd, decision,
  title: report?.title ?? plan?.title,
  exists: report?.exists?.band ?? report?.exists?.score,
  mode: report?.mode?.move,
});

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const isApi = url.pathname.startsWith('/api/');
  if (isApi && !allowed(req)) return send(res, 403, { error: 'forbidden' });
  const [, , resource, id, action] = url.pathname.split('/');
  const key = `${req.method} ${resource ?? ''}${id ? '/:id' : ''}${action ? `/${action}` : ''}`;
  if (isApi && id && !ID.test(id)) return send(res, 404, { error: 'not found' });

  if (isApi) switch (key) {
    case 'GET info':
      return send(res, 200, { engine: engineName, model: MODEL || 'default', estimates: ESTIMATES, limits: LIMITS });

    case 'GET scans': {
      const files = (await readdir(DATA)).filter((f) => f.endsWith('.json'));
      const scans = await Promise.all(files.map((f) => get(f.slice(0, -5))));
      return send(res, 200, scans.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt).map(summary));
    }

    case 'POST scans': {
      const { idea, domain = 'auto', depth = 'quick', intake = {}, known = [], maxUsd } = await readBody(req);
      if (!idea?.trim()) return send(res, 400, { error: 'idea is required' });
      const scan = {
        id: randomUUID().slice(0, 8), idea: idea.trim(), domain, depth, intake, known: parseGiven(known),
        maxUsd: Math.min(Number(maxUsd) || LIMITS[depth] || LIMITS.quick, 50),
        engine: engineName, status: 'running', createdAt: Date.now(), events: [], costUsd: 0,
      };
      await save(scan);
      start(scan);
      return send(res, 201, { id: scan.id });
    }

    case 'GET scans/:id': {
      const scan = await get(id);
      return scan ? send(res, 200, scan) : send(res, 404, { error: 'not found' });
    }

    // Follow-up answer, decision, outcome note, per-finding marks.
    case 'PATCH scans/:id': {
      const scan = await get(id);
      if (!scan) return send(res, 404, { error: 'not found' });
      const body = await readBody(req);
      for (const k of ['followUp', 'decision', 'outcome', 'marks']) if (k in body) scan[k] = body[k];
      if ('outcome' in body) scan.outcomeAt = Date.now();
      await save(scan);
      return send(res, 200, summary(scan));
    }

    case 'DELETE scans/:id': {
      if (live.has(id)) return send(res, 409, { error: 'cancel it first' });
      await rm(join(DATA, `${id}.json`), { force: true });
      return send(res, 200, { ok: true });
    }

    case 'POST scans/:id/cancel':
      live.get(id)?.controller.abort();
      return send(res, 200, { ok: true });

    // Continue an interrupted/failed/cancelled scan from its last finished stage,
    // or retry the researchers that failed in a finished one.
    case 'POST scans/:id/resume': {
      const scan = await get(id);
      if (!scan) return send(res, 404, { error: 'not found' });
      const failedAngles = scan.research?.some((r) => r?.error);
      if (live.has(id) || (scan.status === 'done' && !failedAngles)) return send(res, 409, { error: `scan is ${scan.status}` });
      delete scan.report;  // re-synthesize with the retried researchers
      const { maxUsd } = await readBody(req);
      if (maxUsd) scan.maxUsd = Math.min(Number(maxUsd), 50);
      start(scan);
      return send(res, 200, { id });
    }

    case 'GET scans/:id/events': {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      const entry = live.get(id);
      if (!entry) {
        const scan = await get(id);
        return res.end(`data: ${JSON.stringify({ type: 'end', status: scan?.status ?? 'missing' })}\n\n`);
      }
      // Replay the backlog so a late subscriber sees the whole run.
      for (const event of entry.scan.events) res.write(`data: ${JSON.stringify(event)}\n\n`);
      entry.listeners.add(res);
      req.on('close', () => entry.listeners.delete(res));
      return;
    }

    default:
      return send(res, 404, { error: 'not found' });
  }

  // Static
  const path = url.pathname === '/' || url.pathname.startsWith('/s/') ? '/index.html' : url.pathname;
  if (path.includes('..')) return send(res, 400, { error: 'bad path' });
  try {
    const body = await readFile(join(PUBLIC, path));
    res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    send(res, 404, { error: 'not found' });
  }
}

createServer((req, res) => handle(req, res).catch((err) => send(res, 500, { error: err.message })))
  .on('error', (err) => {
    if (err.code !== 'EADDRINUSE') throw err;
    console.error(`Port ${PORT} is already in use. Is wheelcheck (or something else) already running there?\nStop it, or start on another port: PORT=4330 yarn start`);
    process.exit(1);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`wheelcheck → http://localhost:${PORT}  (engine: ${engineName}, spend limit: $${LIMITS.quick} quick / $${LIMITS.thorough} thorough)`));
