// The static demo's stand-in for the server. It answers the app's /api/* calls in the browser from
// window.WHEELCHECK_DEMO (built by demo/build.js): the example scans, and a recorded run of the
// pipeline for each that can be replayed on its original timing. What you change (marks, decisions,
// replays) is kept in this browser only. Nothing is sent anywhere and no model is called.
(() => {
  const D = window.WHEELCHECK_DEMO;
  const KEY = 'wheelcheck:demo';
  const REPO = 'https://github.com/manunamz/wheelcheck';
  const seeded = Object.fromEntries(D.seeded.map((s) => [s.id, s]));
  const examples = { ...seeded, [D.live.id]: D.live };
  let mine = { scans: {}, deleted: [] };
  try { mine = { ...mine, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} };
  const save = (s) => { mine.scans[s.id] = s; persist(); };

  // ── replays ──
  // A replaying scan carries replayOf (which example's recording) and startedAt.
  const recordingOf = (s) => D.recordings[s.replayOf];
  const replayed = (s, upTo) => recordingOf(s).events.filter((e) => e.t <= upTo).map((e) => ({ ...e.ev, at: s.startedAt + e.t }));
  const costAt = (s, t) => recordingOf(s).events.filter((e) => e.t <= t && e.ev.type === 'cost').at(-1)?.ev.costUsd ?? 0;

  function replay(exampleId, into = exampleId) {
    const base = mine.scans[into] ?? structuredClone(examples[exampleId]);
    save({ ...base, id: into, replayOf: exampleId, status: 'running', startedAt: Date.now(), error: undefined, events: [], costUsd: 0 });
  }

  // A scan as the server would return it now: a replay advances with the clock, then becomes its example.
  function get(id) {
    if (mine.deleted.includes(id)) return null;
    const saved = mine.scans[id];
    if (!saved && !seeded[id]) return null;
    const s = structuredClone(saved ?? seeded[id]);
    if (s.status !== 'running') return s;
    const elapsed = Date.now() - s.startedAt;
    if (elapsed < recordingOf(s).duration) {
      // While it replays it reads as a fresh scan (top of the list, elapsed time from now).
      const { report, research, plan, ...running } = s;
      return { ...running, createdAt: s.startedAt, events: replayed(s, elapsed), costUsd: costAt(s, elapsed) };
    }
    const { plan, research, report, costUsd } = structuredClone(examples[s.replayOf]);
    Object.assign(s, { plan, research, report, costUsd, status: 'done', finishedAt: s.startedAt + recordingOf(s).duration, events: replayed(s, Infinity) });
    save(s);
    return structuredClone(s);
  }
  const summary = ({ id, idea, status, createdAt, report, costUsd, plan, decision }) => ({
    id, idea, status, createdAt, costUsd, decision,
    title: report?.title ?? plan?.title ?? examples[mine.scans[id]?.replayOf]?.report.title,
    exists: report?.exists?.band,
    mode: report?.mode?.move,
  });
  const all = () => [...new Set([...Object.keys(seeded), ...Object.keys(mine.scans)])].map(get).filter(Boolean);

  // ── the API ──
  const routes = {
    'GET info': () => [200, D.info],
    'GET scans': () => [200, all().sort((a, b) => b.createdAt - a.createdAt).map(summary)],
    // Only the video recorder gets here (see below): it films a replay of the voice-memo example.
    'POST scans': (_, b) => {
      if (!b.idea?.trim()) return [400, { error: 'idea is required' }];
      const id = Math.random().toString(16).slice(2, 10);
      save({ ...structuredClone(D.live), id, idea: b.idea.trim(), intake: b.intake ?? {}, createdAt: Date.now(), decision: undefined, followUp: undefined });
      replay(D.live.id, id);
      return [201, { id }];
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
      save({ ...mine.scans[id], status: 'cancelled', error: 'Cancelled.', finishedAt: Date.now() });
      return [200, { ok: true }];
    },
    'POST scans/:id/resume': (id) => {
      const s = get(id);
      if (!s || s.status === 'running' || s.status === 'done') return [409, { error: `scan is ${s?.status ?? 'missing'}` }];
      replay(mine.scans[id]?.replayOf ?? id, id);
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
      const s = mine.scans[this.id];
      if (get(this.id)?.status !== 'running') return this.#send({ type: 'end', status: get(this.id)?.status ?? 'missing' });
      this.onopen?.();
      const rec = recordingOf(s);
      const elapsed = Date.now() - s.startedAt;
      for (const ev of replayed(s, elapsed)) this.#send(ev);
      for (const e of rec.events.filter((e) => e.t > elapsed)) this.timers.push(setTimeout(() => this.#tick(e), e.t - elapsed));
      this.timers.push(setTimeout(() => this.#finish(), rec.duration - elapsed + 30));
    }
    #tick(e) {
      if (get(this.id)?.status !== 'running') return this.#finish();
      this.#send({ ...e.ev, at: mine.scans[this.id].startedAt + e.t });
    }
    #finish() {
      this.close();
      this.#send({ type: 'end', status: get(this.id)?.status ?? 'missing' });
    }
    close() { this.timers.forEach(clearTimeout); this.timers = []; }
  };

  // ── your own idea ──
  // Real scans can't run here, so starting one explains that and offers a replay of an example.
  // The video recorder sets window.__wheelcheckReplay to film a replay as if it were a new scan.
  if (!window.__wheelcheckReplay) {
    document.addEventListener('submit', (e) => {
      if (e.target.id !== 'compose') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      explain();
    }, true);
    // An empty idea box would stop at the browser's "fill this in" bubble; explain instead.
    document.addEventListener('invalid', (e) => {
      if (e.target.form?.id !== 'compose') return;
      e.preventDefault();
      explain();
    }, true);
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function explain() {
    let dlg = document.getElementById('demo-note');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'demo-note';
      dlg.innerHTML = `
        <h2>This is a demo</h2>
        <p>A real check sends AI researchers out to search the web for your idea. That needs your own Claude account or API key, so wheelcheck runs on your computer, not on this site. Your idea is still in the box.</p>
        <p>To check your own idea, get it from GitHub and run <code>yarn start</code>. A quick scan typically costs $3–4.</p>
        <a class="btn primary" href="${REPO}" target="_blank" rel="noopener">Get wheelcheck on GitHub ↗</a>
        <h3>Or watch a recorded check</h3>
        <ul class="demo-picks">${D.seeded.map((s) => `
          <li><button class="demo-pick" value="${s.id}"><b>${esc(s.report.title)}</b><span>${esc(s.idea)}</span></button></li>`).join('')}
        </ul>
        <p class="demo-small">Each replays a real run of the pipeline, recorded with made-up results, then opens the example.</p>`;
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) return dlg.close();  // a click on the backdrop
        const pick = e.target.closest('.demo-pick');
        if (!pick) return;
        dlg.close();
        replay(pick.value);
        location.assign(`/s/${pick.value}#findings`);  // a fresh load, so the sidebar shows it running
      });
      const style = document.createElement('style');
      style.textContent = `
        #demo-note { width: min(520px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); padding: 20px 22px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--ink); }
        #demo-note::backdrop { background: rgb(0 0 0 / .45); }
        #demo-note h2 { margin: 0 0 10px; font-size: 18px; }
        #demo-note h3 { margin: 18px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
        #demo-note p { margin: 0 0 10px; line-height: 1.5; color: var(--muted); }
        #demo-note code { font-family: var(--mono); color: var(--ink); }
        #demo-note > .btn { display: inline-block; text-decoration: none; }
        .demo-picks { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
        .demo-pick { width: 100%; text-align: left; display: grid; gap: 1px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
        .demo-pick:hover, .demo-pick:focus-visible { background: var(--hover); border-color: var(--path); }
        .demo-pick b { font-weight: 600; }
        .demo-pick span { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #demo-note .demo-small { margin: 10px 0 0; font-size: 12px; }`;
      document.head.append(style);
      document.body.append(dlg);
    }
    dlg.showModal();
  }
})();
