// No model: fills each stage's schema with placeholder values. For tests and interface work.
// WHEELCHECK_FAKE_MS slows each call down; WHEELCHECK_FAKE_FAIL=research makes every researcher fail.
// WHEELCHECK_FAKE_SCRIPT=file.json replays a scripted scan instead ({ plan, research: [...], report }),
// with each researcher's queries and opened pages streamed as activity. Used for the demo video.
import { readFileSync } from 'node:fs';

export const name = 'fake';

const script = process.env.WHEELCHECK_FAKE_SCRIPT ? JSON.parse(readFileSync(process.env.WHEELCHECK_FAKE_SCRIPT, 'utf8')) : null;
let researcher = 0;

export async function run({ schema, web, onEvent, signal }) {
  const ms = Number(process.env.WHEELCHECK_FAKE_MS || 0);
  if (script) return replay(schema, ms, onEvent, signal);
  if (web) {
    if (process.env.WHEELCHECK_FAKE_FAIL === 'research') throw new Error('fake researcher failure');
    onEvent?.({ kind: 'search', text: 'fake search for prior art' });
    await sleep(ms / 2, signal);
    onEvent?.({ kind: 'fetch', text: 'https://example.com/one' });
  }
  await sleep(ms, signal);
  return { data: fill(schema), costUsd: 0.01 };
}

async function replay(schema, ms, onEvent, signal) {
  const props = schema.properties;
  if (props.angles) {
    researcher = 0;
    await sleep(ms, signal);
    return { data: script.plan, costUsd: 0.06 };
  }
  if (props.findings) {
    const r = script.research[researcher++ % script.research.length];
    const opened = r.findings.filter((f) => f.seen === 'page' && f.url).map((f) => f.url);
    const steps = Math.max(r.queries.length, opened.length);
    for (let i = 0; i < steps; i++) {
      // Stagger the researchers a little so they don't move in lockstep.
      await sleep(ms * (0.6 + ((researcher * 7 + i * 3) % 5) / 10), signal);
      if (r.queries[i]) onEvent?.({ kind: 'search', text: r.queries[i] });
      if (opened[i]) onEvent?.({ kind: 'fetch', text: opened[i] });
    }
    const { angle, ...data } = r;
    return { data, costUsd: 0.78 };
  }
  await sleep(ms * 2, signal);
  return { data: structuredClone(script.report), costUsd: 0.31 };
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('cancelled'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('cancelled')); }, { once: true });
  });
}

// Deterministic: enums take the middle value, arrays get three items.
let n = 0;
function fill(s, key = '') {
  if (s.enum) return s.enum[Math.floor(s.enum.length / 2)];
  if (s.type === 'object') return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, fill(v, k)]));
  if (s.type === 'array') return [0, 1, 2].map(() => fill(s.items, key));
  if (key === 'since') return 2004 + (n++ * 7) % 21;
  if (key === 'until') return 0;
  if (s.type === 'integer') return 30 + (n++ * 23) % 70;
  if (s.type === 'boolean') return key === 'applicable';
  if (key === 'url') return n++ % 2 ? 'https://example.com/one' : 'https://example.org/two';
  return `${key} ${++n}`;
}
