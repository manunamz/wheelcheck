// The static demo's stand-in for the server. It answers the app's /api/* calls in the browser from
// window.WHEELCHECK_DEMO (built by demo/build.js): the dummy scans, plus a recorded run that the video
// recorder replays as a new scan. What you change (marks, decisions) is kept in this browser only.
// Nothing is sent anywhere and no model is called.
(() => {
  const D = window.WHEELCHECK_DEMO;
  const rec = D.recording;
  const KEY = 'wheelcheck:demo';
  const seeded = Object.fromEntries(D.seeded.map((s) => [s.id, s]));
  let mine = { scans: {}, deleted: [] };
  try { mine = { ...mine, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} };

  // Real scans can't run here: starting one explains that instead. The video recorder sets
  // window.__wheelcheckReplay to film a recorded run of the pipeline.
  const REPO = 'https://github.com/manunamz/wheelcheck';
  if (!window.__wheelcheckReplay) {
    document.addEventListener('submit', (e) => {
      if (e.target.id !== 'compose') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      explain();
    }, true);
  }
  function explain() {
    let dlg = document.getElementById('demo-note');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'demo-note';
      dlg.innerHTML = `
        <h2>This is a demo</h2>
        <p>A real check sends AI researchers out to search the web for your idea. That needs your own Claude account or API key, so wheelcheck runs on your computer, not on this site.</p>
        <p>Here, the scans in the sidebar are made-up examples, so you can see what a result looks like. Your idea is still in the box.</p>
        <p>To check your own idea, get it from GitHub and run <code>yarn start</code>. A quick scan typically costs $3–4.</p>
        <div class="demo-note-actions">
          <a class="btn primary" href="${REPO}" target="_blank" rel="noopener">Get wheelcheck on GitHub ↗</a>
          <button class="btn" value="examples">Browse the examples</button>
        </div>`;
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) return dlg.close();  // a click on the backdrop
        if (e.target.value === 'examples') {
          dlg.close();
          document.querySelector('#history .hist')?.click();
        }
      });
      const style = document.createElement('style');
      style.textContent = `
        #demo-note { max-width: min(460px, calc(100vw - 32px)); padding: 20px 22px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--ink); }
        #demo-note::backdrop { background: rgb(0 0 0 / .45); }
        #demo-note h2 { margin: 0 0 10px; font-size: 18px; }
        #demo-note p { margin: 0 0 10px; line-height: 1.5; color: var(--muted); }
        #demo-note code { font-family: var(--mono); color: var(--ink); }
        .demo-note-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
        .demo-note-actions .btn { text-decoration: none; }`;
      document.head.append(style);
      document.body.append(dlg);
    }
    dlg.showModal();
  }

  const replayed = (s, upTo) => rec.events.filter((e) => e.t <= upTo).map((e) => ({ ...e.ev, at: s.startedAt + e.t }));

  // A scan as the server would return it now: running scans advance with the clock.
  function get(id) {
    if (mine.deleted.includes(id)) return null;
    const saved = mine.scans[id];
    if (!saved && !seeded[id]) return null;
    const s = structuredClone(saved ?? seeded[id]);
    if (s.status !== 'running') return s;
    const elapsed = Date.now() - s.startedAt;
    if (elapsed < rec.duration) return { ...s, events: replayed(s, elapsed), costUsd: costAt(elapsed) };
    const { plan, research, report, costUsd } = structuredClone(rec.scan);
    Object.assign(s, { plan, research, report, costUsd, status: 'done', finishedAt: s.startedAt + rec.duration, events: replayed(s, rec.duration) });
    mine.scans[id] = s;
    persist();
    return structuredClone(s);
  }
  const costAt = (t) => rec.events.filter((e) => e.t <= t && e.ev.type === 'cost').at(-1)?.ev.costUsd ?? 0;
  const save = (s) => { mine.scans[s.id] = s; persist(); };
  const summary = ({ id, idea, status, createdAt, report, costUsd, plan, decision }) => ({
    id, idea, status, createdAt, costUsd, decision,
    title: report?.title ?? plan?.title,
    exists: report?.exists?.band,
    mode: report?.mode?.move,
  });
  const all = () => [...new Set([...Object.keys(seeded), ...Object.keys(mine.scans)])].map(get).filter(Boolean);

  const routes = {
    'GET info': () => [200, D.info],
    'GET scans': () => [200, all().sort((a, b) => b.createdAt - a.createdAt).map(summary)],
    'POST scans': (_, b) => {
      if (!b.idea?.trim()) return [400, { error: 'idea is required' }];
      const now = Date.now();
      const s = {
        id: Math.random().toString(16).slice(2, 10), idea: b.idea.trim(), domain: b.domain ?? 'auto', depth: b.depth ?? 'quick',
        intake: b.intake ?? {}, known: [], maxUsd: Number(b.maxUsd) || 5, engine: 'demo',
        status: 'running', createdAt: now, startedAt: now, events: [], costUsd: 0,
      };
      save(s);
      return [201, { id: s.id }];
    },
    'GET scans/:id': (id) => { const s = get(id); return s ? [200, s] : [404, { error: 'not found' }]; },
    'PATCH scans/:id': (id, b) => {
      const s = get(id);
      if (!s) return [404, { error: 'not found' }];
      for (const k of ['followUp', 'decision', 'outcome', 'marks']) if (k in b) s[k] = b[k];
      if ('outcome' in b) s.outcomeAt = Date.now();
      save(s);
      return [200, summary(s)];
    },
    'DELETE scans/:id': (id) => {
      delete mine.scans[id];
      if (seeded[id]) mine.deleted.push(id);
      persist();
      return [200, { ok: true }];
    },
    'POST scans/:id/cancel': (id) => {
      const s = get(id);
      if (s?.status !== 'running') return [409, { error: 'not running' }];
      save({ ...s, status: 'cancelled', error: 'Cancelled.', finishedAt: Date.now() });
      return [200, { ok: true }];
    },
    // Resuming replays the recording from the start.
    'POST scans/:id/resume': (id) => {
      const s = get(id);
      if (!s || s.status === 'running' || s.status === 'done') return [409, { error: `scan is ${s?.status ?? 'missing'}` }];
      save({ ...s, status: 'running', error: undefined, startedAt: Date.now(), events: [], costUsd: 0 });
      return [200, { id }];
    },
  };

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
    const [, , resource, id, action] = url.pathname.split('/');
    const key = `${(init.method ?? 'GET').toUpperCase()} ${resource}${id ? '/:id' : ''}${action ? `/${action}` : ''}`;
    const [status, body] = routes[key]?.(id, init.body ? JSON.parse(init.body) : {}) ?? [404, { error: 'not found' }];
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };

  // Progress events: the backlog so far, then the rest on the recording's timing, then "end".
  window.EventSource = class {
    constructor(url) {
      this.id = new URL(url, location.href).pathname.split('/')[3];
      this.timers = [];
      setTimeout(() => this.#start());
    }
    #send(ev) { this.onmessage?.({ data: JSON.stringify(ev) }); }
    #start() {
      const s = get(this.id);
      if (s?.status !== 'running') return this.#send({ type: 'end', status: s?.status ?? 'missing' });
      this.onopen?.();
      const elapsed = Date.now() - s.startedAt;
      for (const ev of replayed(s, elapsed)) this.#send(ev);
      for (const e of rec.events.filter((e) => e.t > elapsed)) {
        this.timers.push(setTimeout(() => this.#tick(e), e.t - elapsed));
      }
      this.timers.push(setTimeout(() => this.#finish(), rec.duration - elapsed + 30));
    }
    #tick(e) {
      const s = get(this.id);
      if (s?.status !== 'running') return this.#finish();
      this.#send({ ...e.ev, at: s.startedAt + e.t });
    }
    #finish() {
      this.close();
      this.#send({ type: 'end', status: get(this.id)?.status ?? 'missing' });
    }
    close() { this.timers.forEach(clearTimeout); this.timers = []; }
  };
})();
