const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const center = $('#center');
const detail = $('#detail');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (u) => (/^https?:\/\//i.test(u ?? '') ? u : '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const money = (n) => (n ? `$${n.toFixed(2)}` : '$0');
const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
// Settings live in one versioned record, so a format change can migrate old saves instead of wiping them.
const SETTINGS_KEY = 'wheelcheck:settings';
const SETTINGS_VERSION = 1;
const settings = loadSettings();
function loadSettings() {
  let saved = null;
  // Earlier names of the app: prior, then exist?. A record saved under exist? carries over as is.
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem('exist:settings')); } catch {}
  if (saved?.v === SETTINGS_VERSION) return saved;
  // v0: loose keys from before settings were versioned.
  const old = (k) => { try { return localStorage.getItem(`exist:${k}`) || localStorage.getItem(`prior:${k}`) || ''; } catch { return ''; } };
  return { v: SETTINGS_VERSION, theme: old('theme') || 'auto', tab: old('tab') || 'findings', context: old('context'), draft: old('draft') };
}
const store = {
  get: (k) => settings[k] ?? '',
  set: (k, v) => {
    settings[k] = v;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
  },
};
function resetSettings() {
  if (!confirm('Reset saved settings (theme, last tab, draft, “about you”)? Your scans are kept.')) return;
  try { for (const k of Object.keys(localStorage)) if (/^(wheelcheck|exist|prior):/.test(k)) localStorage.removeItem(k); } catch {}
  location.reload();
}
const api = (path, opts = {}) => fetch(`/api/${path}`, {
  ...opts,
  headers: opts.body ? { 'content-type': 'application/json' } : undefined,
  body: opts.body ? JSON.stringify(opts.body) : undefined,
}).then(async (r) => {
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || r.statusText);
  return body;
});

// ── vocabulary ───────────────────────────────────────────
const EXISTS_BANDS = ['none-found', 'traces', 'partly', 'mostly', 'thoroughly'];
const SELF_BANDS = ['no', 'lean-no', 'depends', 'lean-yes', 'yes'];
const LADDER = ['none-seen', 'complaints', 'workarounds', 'paying-for-substitutes', 'commitments'];
const LABEL = {
  'none-found': 'none found', traces: 'traces', partly: 'partly', mostly: 'mostly', thoroughly: 'thoroughly',
  no: 'no', 'lean-no': 'lean no', depends: 'depends on you', 'lean-yes': 'lean yes', yes: 'yes',
  'none-seen': 'no demand seen', complaints: 'complaints', workarounds: 'workarounds',
  'paying-for-substitutes': 'paying for substitutes', commitments: 'commitments',
};
const MODE_TEXT = {
  use: 'Use what exists', adapt: 'Adapt something', contribute: 'Contribute to something', probe: 'Probe first',
  build: 'Build it', wait: 'Wait', drop: 'Drop it',
};
const GATE_TEXT = {
  harm: 'Harm', prohibited: 'Allowed here?', 'affordable-loss': 'Affordable loss', access: 'Access / consent',
  rights: 'Rights & patents', 'hard-part': 'Hard part possible?', stewardship: 'Who keeps it alive',
  adopters: 'Adopters', want: 'Do you want the making?',
};
const SOURCE_TEXT = { seen: 'seen', user: 'you said', inferred: 'inferred', test: 'needs a test' };

// Scans from before bands (0–100 scores) are mapped onto the new shape.
function normalize(r) {
  if (typeof r.exists?.score !== 'number') return r;
  const band = (s, bands) => bands[Math.min(4, Math.floor(s / 20))];
  return {
    ...r,
    legacy: true,
    mode: { move: '', target: '', why: r.buildVsBuy ?? '' },
    exists: { ...r.exists, band: band(r.exists.score, EXISTS_BANDS), confidence: '', searched: [], blindSpots: [] },
    forSelf: { ...r.forSelf, band: band(r.forSelf.score, SELF_BANDS), confidence: '', movers: [] },
    market: { ...r.market, applicable: true, rung: '', confidence: '' },
    institution: { applicable: false },
    gates: [], flips: [], meaning: '', merged: '',
    landscape: r.landscape.map((f) => ({ opened: '', link: '', ...f })),
  };
}

// ── state ────────────────────────────────────────────────
const state = {
  scans: [],          // sidebar summaries
  scan: null,         // open scan
  tab: store.get('tab') || 'findings',
  sel: 0,             // selected finding row
  sort: { key: 'similarity', dir: -1 },
  filter: 'all',
  source: null,       // EventSource
  info: null,
};

// ── routing ──────────────────────────────────────────────
function route() {
  state.source?.close();
  state.source = null;
  document.body.classList.remove('drawer', 'sheet');
  const m = location.pathname.match(/^\/s\/(\w+)/);
  m ? openScan(m[1]) : compose();
  paintHistory();
}
function go(path) {
  if (location.pathname !== path) history.pushState(null, '', path);
  route();
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
addEventListener('popstate', route);

// ── sidebar ──────────────────────────────────────────────
async function loadHistory() {
  state.scans = await api('scans');
  paintHistory();
}
function paintHistory() {
  const q = $('#scan-filter').value.toLowerCase();
  const id = state.scan?.id;
  const rows = state.scans.filter((s) => !q || `${s.title} ${s.idea}`.toLowerCase().includes(q));
  $('#history').innerHTML = rows.length
    ? rows.map((s) => `
      <a href="/s/${s.id}" data-nav data-id="${s.id}" class="hist ${s.status} ${s.id === id ? 'active' : ''}">
        <span class="hist-title">${esc(s.title || s.idea.slice(0, 60))}</span>
        <span class="hist-meta">
          ${s.status === 'done'
            ? `<span>${esc(LABEL[s.exists] ?? (typeof s.exists === 'number' ? `${s.exists}/100` : ''))}</span>${s.mode ? `<span class="mode-dot m-${s.mode}">${esc(s.mode)}</span>` : ''}`
            : `<span class="st">${esc(s.status)}</span>`}
          ${s.decision ? `<span title="your decision">✎ ${esc(s.decision)}</span>` : ''}
          <span class="when">${ago(s.createdAt)}</span>
        </span>
      </a>`).join('')
    : `<p class="empty">${state.scans.length ? 'No match.' : 'No scans yet. Press n.'}</p>`;
}
$('#scan-filter').addEventListener('input', paintHistory);

// ── compose ──────────────────────────────────────────────
const WORTH = [
  ['use', "I'd use it"], ['learn', 'learn'], ['enjoy', 'enjoy making it'], ['someone', 'for someone'],
  ['control', 'control / privacy'], ['income', 'income'], ['public', 'public good'],
];
const HOURS = [['weekend', 'a weekend'], ['month', 'a month of evenings'], ['more', 'more']];
const MONEY = [['under100', '< $100'], ['under1k', '< $1k'], ['more', 'more']];
const AUDIENCE = [['self', 'just me'], ['known', 'people I know'], ['free', 'published free'], ['customers', 'customers'], ['org', 'an org / community']];

// Who pays for a scan, by engine. Shown with the spend limit.
const PAYS = {
  api: 'It is billed to your Anthropic API key.',
  cli: "It runs on your Claude Code login: on a Pro or Max plan it uses your plan's usage rather than adding a bill, and the dollars are an estimate at API prices.",
  fake: 'This server runs the fake engine, so nothing is spent.',
  demo: 'This is the demo: nothing is spent, and every scan replays one recorded scan of the example idea.',
};
const spendHelp = (engine) => `The most this scan may spend on Claude: the planner, the researchers searching and reading the web, and the write-up. ${PAYS[engine] ?? ''} If it's reached, the scan stops and keeps what it found; raise the limit and resume. It's checked between steps, so a scan can go over by about one researcher.`;
const PAYS_SHORT = { api: 'billed to your API key', cli: 'uses your Claude plan', fake: 'free here (fake engine)', demo: 'demo: replays a recorded scan, free' };
const limits = () => state.info?.limits ?? { quick: 5, thorough: 8 };
const DOMAIN = [['auto', 'auto'], ['software', 'software'], ['physical', 'physical'], ['service', 'service'], ['institutional', 'institutional']];
const DEPTH = [['quick', 'quick'], ['thorough', 'thorough']];
const RESEARCHERS = { quick: '3–4 researchers', thorough: '5–7 researchers' };
const PARAM_HELP = 'Everything below the idea is optional. Pick, type, or both; where they differ, your words win.';

// `required`: one option is always on, and the choice is mirrored into the hidden input of the same name.
const seg = (name, opts, multi, required) => `<div class="seg" data-name="${name}"${multi ? ` data-multi="${multi}"` : ''}${required ? ' data-required' : ''}>${
  opts.map(([v, l]) => `<button type="button" data-v="${v}">${esc(l)}</button>`).join('')}</div>`;

// One row of the parameter panel: a short key, its controls, and optionally a free-text box.
const param = (key, help, controls, note, placeholder) => `<div class="param" data-help="${esc(help)}">
  <span class="key">${esc(key)}</span>
  <div class="val">${controls}${note ? `<input name="${note}" class="note" placeholder="${esc(placeholder)}" aria-label="${esc(key)}, in your words">` : ''}</div>
</div>`;

function compose(prefill) {
  state.scan = null;
  setHints('⌘↵ start · / filter scans · esc blur');
  const est = state.info?.estimates ?? { quick: [3, 4], thorough: [6, 7.5] };
  center.innerHTML = `
    <form id="compose" class="compose">
      <div class="compose-head">
        <div class="compose-title">
          <h1>What do you want to make?</h1>
          <p class="works-for">Works for <b>software</b>, <b>physical products</b>, <b>services</b>, <b>institutional needs</b>, and more!</p>
        </div>
        <div class="run-box" data-help="${esc(spendHelp(state.info?.engine))}" title="${esc(spendHelp(state.info?.engine))}">
          <div class="run-row"><span class="run-key">depth</span>${seg('depth', DEPTH, 0, true)}</div>
          <div class="run-row"><label class="run-key" for="max-usd">spend limit</label>
            <span class="cap">$<input id="max-usd" name="maxUsd" type="number" min="1" max="50" step="0.5"></span></div>
          <p class="estimate" id="estimate"></p>
        </div>
      </div>
      <textarea name="idea" rows="5" required placeholder="An app, a product, a service, a need. e.g. a wall-mounted drying rack for climbing gear that folds flat."></textarea>

      <div class="params" role="group" aria-label="Parameters, all optional">
        ${param('worth it for', 'What would make it worth it? Pick up to two, or say it in your own words.', seg('worth', WORTH, 2), 'worthNote', 'learn Rust, sell 50…')}
        ${param('can lose', 'What can you spend and not get back: time, money, or both.', seg('hours', HOURS) + seg('money', MONEY), 'spendNote', '6 Saturdays, $250 parts…')}
        ${param('pushes aside', 'What would making this push aside? Time is never free.', '', 'pushAside', 'the garden, a side gig…')}
        ${param('for', 'Who is it for, and where? Decides whether the market and permission checks run.', seg('audience', AUDIENCE), 'place', 'climbing gyms in Oregon…')}
        ${param('already known', 'Solutions you already know, as links: paste or drop them, one per line. They join the list, and everything found is compared with them. GitHub repos are looked up for stars, age and licence.',
          '<textarea name="known" class="note" rows="2" placeholder="github.com/someone/thing (one per line)"></textarea>')}
        ${param('about you', 'Skills and constraints the researchers should know. Remembered on this device.', '', 'context', 'I can solder; no weekday time…')}
        <div class="params-rule"></div>
        ${param('kind', 'What kind of thing it is. Left on auto, the planner decides.', seg('domain', DOMAIN, 0, true))}
      </div>
      <div class="go-row">
        <p class="param-help" id="param-help"></p>
        <button type="submit" class="btn primary">Check <kbd>⌘↵</kbd></button>
      </div>
      <input type="hidden" name="domain"><input type="hidden" name="depth">
    </form>`;
  detail.innerHTML = `<div class="detail-empty">
    <h3>Why</h3>
    <div class="blurb">
      <p>With AI, agents, LLMs and inference reshaping how markets operate and what people are willing to pay for, we have to reassess what's worth making to begin with. Drill down to first principles and the question always comes down to: <a href="https://en.wikipedia.org/wiki/Kardashev_scale" target="_blank" rel="noopener">is this worth the energy?</a></p>
      <p>That's what this tool does. Maybe it's a product you could start a company with. Maybe it's only worth a weekend project. Maybe it's a good project for learning. Maybe there's a hole in the market for a particular niche.</p>
      <p>Lift the fog on the market landscape around an idea you're exploring.</p>
    </div>
    <h3>How it works</h3>
    <ol><li>A planner splits the search into angles.</li><li>Researchers search the web in parallel.</li>
    <li>A synthesizer weighs it up and suggests a move.</li><li>Links are checked; each finding shows whether a page was actually opened.</li></ol>
    <p>The questions are optional. Without them “for yourself” says <i>depends on you</i>.</p>
    <h3>Settings</h3>
    <div class="settings">
      <label>Theme ${seg('theme', [['auto', 'system'], ['light', 'light'], ['dark', 'dark']])}</label>
      <button class="btn small" id="reset-settings">Reset saved settings</button>
    </div></div>`;
  const themeSeg = $('.seg[data-name="theme"]', detail);
  const markTheme = () => $$('button', themeSeg).forEach((b) => b.classList.toggle('on', b.dataset.v === (store.get('theme') || 'auto')));
  themeSeg.onclick = (e) => { const v = e.target.closest('button')?.dataset.v; if (v) { setTheme(v); markTheme(); } };
  markTheme();
  $('#reset-settings').onclick = resetSettings;

  const form = $('#compose');
  const segs = {};
  for (const el of $$('.seg', form)) {
    const name = el.dataset.name, multi = Number(el.dataset.multi || 0);
    segs[name] = new Set();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const set = segs[name], v = b.dataset.v;
      if (set.has(v)) { if (!('required' in el.dataset)) set.delete(v); }
      else {
        if (!multi) set.clear();
        else if (set.size >= multi) set.delete([...set][0]);
        set.add(v);
      }
      $$('button', el).forEach((x) => x.classList.toggle('on', set.has(x.dataset.v)));
      if ('required' in el.dataset) { form[name].value = v; form[name].dispatchEvent(new Event('change')); }
    });
  }
  const pick = (name, v) => $(`.seg[data-name="${name}"] button[data-v="${v}"]`, form)?.click();
  const help = $('#param-help');
  help.textContent = PARAM_HELP;
  const showHelp = (e) => { help.textContent = e.target.closest?.('[data-help]')?.dataset.help ?? PARAM_HELP; };
  form.addEventListener('focusin', showHelp);
  for (const el of $$('.params, .run-box', form)) {
    el.addEventListener('mouseover', showHelp);
    el.addEventListener('mouseleave', () => {
      help.textContent = form.contains(document.activeElement) ? (document.activeElement.closest('[data-help]')?.dataset.help ?? PARAM_HELP) : PARAM_HELP;
    });
  }
  const p = prefill ?? {};
  form.idea.value = p.idea ?? store.get('draft');
  form.context.value = p.intake?.context ?? store.get('context');
  form.known.value = (p.known ?? []).join('\n');
  // Dropped links land on their own line.
  form.known.addEventListener('drop', (e) => {
    const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    const links = text.split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
    form.known.value = [form.known.value.trim(), ...links].filter(Boolean).join('\n');
  });
  pick('domain', p.domain ?? 'auto');
  pick('depth', p.depth ?? 'quick');
  for (const [name, val] of Object.entries(p.intake ?? {})) {
    if (segs[name]) [].concat(val).forEach((v) => pick(name, v));
    else if (form[name]) form[name].value = val;
  }
  const showEst = () => {
    const [lo, hi] = est[form.depth.value];
    $('#estimate').innerHTML = `${RESEARCHERS[form.depth.value]} · ~5 min<br>typically $${lo}–${hi} · ${PAYS_SHORT[state.info?.engine] ?? ''}`;
  };
  // The limit follows the depth until you type your own.
  let ownLimit = false;
  form.maxUsd.value = limits()[form.depth.value];
  form.maxUsd.addEventListener('input', () => { ownLimit = true; });
  form.depth.addEventListener('change', () => { if (!ownLimit) form.maxUsd.value = limits()[form.depth.value]; });
  form.depth.addEventListener('change', showEst);
  showEst();
  help.textContent = PARAM_HELP;
  form.idea.addEventListener('input', () => store.set('draft', form.idea.value));
  form.idea.focus();
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const intake = {
      worth: [...segs.worth], hours: [...segs.hours][0], money: [...segs.money][0], audience: [...segs.audience][0],
      worthNote: form.worthNote.value.trim(), spendNote: form.spendNote.value.trim(),
      pushAside: form.pushAside.value.trim(), place: form.place.value.trim(), context: form.context.value.trim(),
    };
    store.set('context', intake.context);
    form.querySelector('[type=submit]').disabled = true;
    try {
      const res = await api('scans', {
        method: 'POST',
        body: { idea: form.idea.value, domain: form.domain.value, depth: form.depth.value, maxUsd: Number(form.maxUsd.value), intake, known: form.known.value },
      });
      store.set('draft', '');
      await loadHistory();
      go(`/s/${res.id}`);
    } catch (err) {
      form.querySelector('[type=submit]').disabled = false;
      toast(err.message);
    }
  });
}

// ── open scan ────────────────────────────────────────────
async function openScan(id) {
  center.innerHTML = '<p class="empty">Loading…</p>';
  detail.innerHTML = '';
  const scan = await api(`scans/${id}`).catch(() => null);
  if (!scan) { center.innerHTML = '<p class="empty">Scan not found.</p>'; return; }
  state.scan = scan;
  state.sel = 0;
  state.filter = 'all';
  const hashTab = location.hash.slice(1);
  if (['findings', 'verdict', 'trail'].includes(hashTab)) state.tab = hashTab;
  paintHistory();
  if (scan.status === 'running') return watch(scan);
  if (!scan.report) return paintStopped(scan);
  scan.report = normalize(scan.report);
  paintScan();
}

function watch(scan) {
  setHints('esc back');
  state.source = new EventSource(`/api/scans/${scan.id}/events`);
  state.source.onopen = () => { scan.events = []; };   // the server replays the full backlog on every connect
  let frame = 0;
  state.source.onmessage = (msg) => {
    const ev = JSON.parse(msg.data);
    if (ev.type === 'end') {
      // A redraw queued by the last progress event would otherwise land on top of the results.
      cancelAnimationFrame(frame);
      state.source.close();
      loadHistory();
      return openScan(scan.id);
    }
    scan.events.push(ev);
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; paintProgress(scan); });
  };
  paintProgress(scan);
}

function progressOf(scan) {
  const stages = new Map();
  let plan = scan.plan, cost = scan.costUsd ?? 0;
  for (const ev of scan.events) {
    if (ev.type === 'plan') plan = ev.plan;
    if (ev.type === 'cost') cost = ev.costUsd;
    if (ev.type === 'stage') stages.set(ev.stage, { ...stages.get(ev.stage), ...ev });
    if (ev.type === 'activity') {
      const s = stages.get(ev.stage) ?? { stage: ev.stage };
      (s.activity ??= []).push(ev);
      stages.set(ev.stage, s);
    }
  }
  return { stages, plan, cost };
}

function paintProgress(scan) {
  const { stages, plan, cost } = progressOf(scan);
  const st = (k) => stages.get(k)?.status ?? 'waiting';
  const elapsed = Math.round((Date.now() - scan.createdAt) / 1000);
  center.innerHTML = `
    <header class="scan-head">
      <div><p class="eyebrow">checking · ${money(cost)} spent of ${money(scan.maxUsd)} limit</p>
        <h1>${esc(plan?.title || 'Planning the search…')}</h1>
        <p class="sub">${esc(plan?.restatement || scan.idea)}</p></div>
      <button class="btn" id="cancel">Cancel</button>
    </header>
    <ol class="pipeline">
      <li class="${st('plan')}"><span class="dot"></span>plan</li>
      <li class="${st('research')}"><span class="dot"></span>research
        <div class="lanes">${(plan?.angles ?? []).map((a, i) => {
          const s = stages.get(`research:${i}`) ?? {};
          const acts = s.activity ?? [];
          return `<div class="lane ${s.status ?? 'waiting'}">
            <div class="lane-head"><span class="dot"></span><b>${esc(a.name)}</b>
              <span class="n">${s.status === 'done' ? `${s.count} found` : s.status === 'failed' ? 'failed' : acts.length}</span></div>
            <ul>${acts.slice(-5).map((x) => `<li class="${x.kind}">${esc(x.kind === 'fetch' ? host(x.text) || x.text : x.text)}</li>`).join('')}</ul>
          </div>`;
        }).join('')}</div></li>
      <li class="${st('synth')}"><span class="dot"></span>weigh up</li>
      <li class="${st('links')}"><span class="dot"></span>check links</li>
    </ol>`;
  detail.innerHTML = `<div class="detail-empty"><h3>Running</h3><p>${elapsed}s elapsed. Finished stages are saved as they complete, so a crash or restart can resume.</p></div>`;
  $('#cancel').onclick = () => api(`scans/${scan.id}/cancel`, { method: 'POST', body: {} });
}

function paintStopped(scan) {
  setHints('r resume · e edit & rerun · esc back');
  const done = (scan.research ?? []).filter((r) => r && !r.error).length;
  const total = scan.plan?.angles.length ?? 0;
  center.innerHTML = `
    <header class="scan-head"><div>
      <p class="eyebrow">${esc(scan.status)} · ${money(scan.costUsd)} spent</p>
      <h1>${esc(scan.plan?.title || scan.idea.slice(0, 80))}</h1>
      <p class="error">${esc(scan.error || 'No report')}</p>
      <p class="sub">${scan.plan ? `Saved: plan, ${done} of ${total} researchers.` : 'Nothing saved yet.'}</p>
    </div></header>
    <div class="actions">
      <button class="btn primary" id="resume">Resume <kbd>r</kbd></button>
      <label class="inline" title="The most this scan may spend on Claude in total, including what it has spent so far">spend limit $ <input id="resume-cap" type="number" min="1" max="50" step="0.5" value="${Math.max(scan.maxUsd ?? 8, Math.ceil((scan.costUsd ?? 0) + 4))}"></label>
      <button class="btn" id="rerun">Edit &amp; rerun <kbd>e</kbd></button>
      <button class="btn danger" id="delete">Delete</button>
    </div>`;
  $('#resume').onclick = () => resume(scan, Number($('#resume-cap').value));
  $('#rerun').onclick = () => { history.pushState(null, '', '/'); compose(scan); };
  $('#delete').onclick = () => removeScan(scan);
}

async function resume(scan, maxUsd) {
  try {
    await api(`scans/${scan.id}/resume`, { method: 'POST', body: maxUsd ? { maxUsd } : {} });
  } catch (e) {
    return toast(e.message);
  }
  loadHistory();
  openScan(scan.id);
}

async function removeScan(scan) {
  if (!confirm(`Delete “${scan.report?.title ?? scan.idea.slice(0, 40)}”?`)) return;
  await api(`scans/${scan.id}`, { method: 'DELETE' }).catch((e) => toast(e.message));
  await loadHistory();
  go('/');
}

// ── done scan ────────────────────────────────────────────
function meter(bands, value, cls) {
  const i = bands.indexOf(value);
  return `<span class="meter ${cls}" title="${esc(LABEL[value] ?? value)}">${bands.map((b, j) =>
    `<i class="${j <= i ? 'on' : ''} ${j === i ? 'cur' : ''}"></i>`).join('')}</span>`;
}
const conf = (c) => (c ? `<span class="conf c-${c}" title="confidence: ${c}">${c} conf.</span>` : '');

function paintScan() {
  const scan = state.scan, r = scan.report;
  const m = r.market;
  center.innerHTML = `
    <header class="scan-head">
      <div>
        <p class="eyebrow">${esc(r.domain)} · ${r.landscape.length} found · ${money(scan.costUsd)}${r.legacy ? ' · older scan, scores mapped to bands' : ''}</p>
        <h1>${esc(r.title)}</h1>
        <p class="headline">${esc(r.headline)}</p>
      </div>
      ${r.mode?.move ? `<div class="move m-${r.mode.move}"><span class="k">move</span><b>${esc(MODE_TEXT[r.mode.move])}</b>${r.mode.target ? `<span>${esc(r.mode.target)}</span>` : ''}</div>` : ''}
    </header>
    <div class="strip">
      <div class="cell"><span class="k">exists</span>${meter(EXISTS_BANDS, r.exists.band, 'exists')}<b>${esc(LABEL[r.exists.band])}</b>${conf(r.exists.confidence)}</div>
      <div class="cell"><span class="k">for you</span>${meter(SELF_BANDS, r.forSelf.band, 'self')}<b>${esc(LABEL[r.forSelf.band])}</b>${conf(r.forSelf.confidence)}</div>
      <div class="cell"><span class="k">market</span>${m.applicable
        ? `${m.rung ? meter(LADDER, m.rung, 'market') : ''}<b>${esc(LABEL[m.rung] ?? `${m.score}/100`)}</b>${conf(m.confidence)}`
        : '<b class="muted">not wanted</b>'}</div>
      <div class="cell gates-cell"><span class="k">gates</span>${gateSummary(r.gates)}</div>
    </div>
    <nav class="tabs">
      ${[['findings', `Findings <span class="n">${r.landscape.length}</span>`, 1], ['verdict', 'Verdict', 2], ['trail', 'Trail', 3]]
        .map(([t, l, k]) => `<button data-tab="${t}" class="${state.tab === t ? 'on' : ''}">${l} <kbd>${k}</kbd></button>`).join('')}
      <span class="spacer"></span>
      ${scan.research?.some((a) => a?.error) ? `<button class="btn small" id="retry" title="Re-run the researchers that failed, then weigh up again">Retry ${scan.research.filter((a) => a?.error).length} failed</button>` : ''}
      <button class="btn small" id="rerun">Edit &amp; rerun</button>
      <button class="btn small danger" id="delete">Delete</button>
    </nav>
    <section id="tab"></section>`;
  $$('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#rerun').onclick = () => { history.pushState(null, '', '/'); compose(scan); };
  $('#delete').onclick = () => removeScan(scan);
  if ($('#retry')) $('#retry').onclick = () => resume(scan);
  paintTab();
}

function gateSummary(gates) {
  if (!gates?.length) return '<b class="muted">—</b>';
  const n = (s) => gates.filter((g) => g.status === s).length;
  return [['blocked', 'blocked'], ['check', 'to check'], ['clear', 'clear']]
    .filter(([s]) => n(s)).map(([s, l]) => `<span class="gate-pill g-${s}">${n(s)} ${l}</span>`).join('');
}

function setTab(t) {
  state.tab = t;
  store.set('tab', t);
  history.replaceState(null, '', `${location.pathname}#${t}`);
  $$('.tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  paintTab();
}

function paintTab() {
  if (state.tab === 'verdict') return paintVerdict();
  if (state.tab === 'trail') return paintTrail();
  paintFindings();
}

// Findings table
function rows() {
  const r = state.scan.report;
  const marks = state.scan.marks ?? {};
  const [k, v] = state.filter.split(':');
  const list = r.landscape.map((f, i) => ({ ...f, i, mark: marks[i] }))
    .filter((f) => state.filter === 'all' || f[k] === v);
  const { key, dir } = state.sort;
  return list.sort((a, b) => {
    const x = a[key] ?? '', y = b[key] ?? '';
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
  });
}

const OPENED = { api: ['github', 'Details from the GitHub API'], page: ['page read', 'A researcher opened this exact page'], site: ['site read', 'A researcher opened another page on this site'], none: ['search only', 'Only seen in search results — verify it yourself'] };
const LINK = { ok: ['', 'Link works'], broken: ['broken', 'Link is broken (404 or no such host)'], unknown: ['?', "Couldn't check the link (blocked or timed out)"] };

// Coverage grid: the idea's core parts down the side, the closest findings across the top, and whether
// each one already does that part. A row nobody covers is what's left to build.
const COVER_TEXT = { yes: 'does it', partly: 'partly', no: "doesn't" };
const COVER_SCORE = { yes: 1, partly: 0.5, no: 0 };
const half = (n) => String(Math.round(n * 10) / 10);
const listNames = (xs) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
function coverageGrid(list) {
  const parts = state.scan.report.parts ?? [];
  if (!parts.length) return '';
  const all = state.scan.report.landscape;
  const cols = [...list].sort((a, b) => (b.tier === 'yours') - (a.tier === 'yours') || b.similarity - a.similarity).slice(0, 8);
  if (!cols.length) return '';
  // Best coverage of each part across everything found, not just the columns shown.
  const best = parts.map((_, k) => (all.some((f) => f.covers?.[k] === 'yes') ? 'yes' : all.some((f) => f.covers?.[k] === 'partly') ? 'partly' : 'no'));
  const score = (f) => parts.reduce((n, _, k) => n + (COVER_SCORE[f.covers?.[k]] ?? 0), 0);
  const top = Math.max(...cols.map(score));
  const leader = cols.find((f) => score(f) === top && f.tier !== 'yours') ?? cols.find((f) => score(f) === top);
  const open = parts.filter((_, k) => best[k] === 'no').map((p) => p.name);
  const thin = parts.filter((_, k) => best[k] === 'partly').map((p) => p.name);
  const takeaway = !open.length && !thin.length
    ? 'Every part already exists somewhere.'
    : [open.length ? `Nothing found does <b>${esc(listNames(open))}</b>.` : '', thin.length ? `Only partly done: ${esc(listNames(thin))}.` : ''].join(' ');
  const cell = (f, p, k) => {
    const v = f.covers?.[k];
    const label = v ? `${f.name} ${COVER_TEXT[v]}: ${p.name}` : `${f.name}: not assessed`;
    return `<td data-i="${f.i}"><span class="cv ${v ?? 'unknown'}" title="${esc(label)}" aria-label="${esc(label)}"></span></td>`;
  };
  const shown = store.get('coverage') !== false;
  return `<details class="coverage panel-fig" ${shown ? 'open' : ''}>
    <summary><b>Coverage</b> <span class="hint">which parts of the idea already exist</span>
      <span class="cv-key"><span><i class="cv yes"></i>does it</span><span><i class="cv partly"></i>partly</span><span><i class="cv no"></i>doesn't</span></span></summary>
    <p class="takeaway">${takeaway}${leader && top ? ` Most complete: <b>${esc(leader.name)}</b>, ${half(top)} of ${parts.length}.` : ''}</p>
    <div class="cov-scroll"><table class="cov">
      <thead><tr><th class="part"></th>${cols.map((f) => `<th data-i="${f.i}" class="${f === leader ? 'lead' : ''}" title="${esc(f.name)}"><span>${f.tier === 'yours' ? '<span class="t-yours">yours</span> ' : ''}${esc(f.name)}</span></th>`).join('')}</tr></thead>
      <tbody>${parts.map((p, k) => `<tr class="${best[k] === 'yes' ? '' : `gap-${best[k]}`}">
        <th class="part" title="${esc(p.detail || p.name)}">${esc(p.name)}${best[k] === 'no' ? ' <span class="gap-tag">open</span>' : best[k] === 'partly' ? ' <span class="gap-tag thin">thin</span>' : ''}</th>
        ${cols.map((f) => cell(f, p, k)).join('')}
      </tr>`).join('')}</tbody>
      <tfoot><tr><th class="part">covers</th>${cols.map((f) => `<td data-i="${f.i}" class="${f === leader ? 'lead' : ''}">${half(score(f))}<span>/${parts.length}</span></td>`).join('')}</tr></tfoot>
    </table></div>
    ${cols.length < list.length ? `<p class="hint cov-more">Showing the ${cols.length} closest of ${list.length}; the summary counts them all.</p>` : ''}
  </details>`;
}

// Ages chart: every finding's lifespan on one year axis, oldest first, so ages compare at a glance.
const LIFE = { active: 'still going', stale: 'gone quiet', ended: 'ended' };
function agesChart(list) {
  const now = new Date(state.scan.createdAt || Date.now()).getFullYear();
  const known = (y) => y >= 1800 && y <= now;
  const dated = list.filter((f) => known(f.since)).sort((a, b) => a.since - b.since || b.similarity - a.similarity);
  if (!dated.length) return '';
  const from = Math.min(dated[0].since, now - 4), span = now - from;
  const pos = (y) => ((y - from) / span) * 100;
  const step = span <= 12 ? 2 : span <= 30 ? 5 : 10;
  const ticks = [];
  // Skip ticks crowding the labelled edges (the first year and "now").
  for (let y = Math.ceil(from / step) * step; y < now; y += step) if (pos(y) > 18 && pos(y) < 85) ticks.push(y);
  const life = (f) => {
    const end = known(f.until) && f.until >= f.since ? f.until : now;
    // Gone quiet (stale) is not the same as ended, even when the bar stops short of now.
    const state = f.status === 'stale' ? 'stale' : f.status === 'dead' || end < now ? 'ended' : 'active';
    return { end, state, years: Math.max(0, end - f.since) };
  };
  const yrs = (n) => (n < 1 ? '<1 yr' : `${n} yr${n === 1 ? '' : 's'}`);
  // The age label sits after the bar; near the right edge it goes inside a wide bar, or before a short one.
  const yrsLabel = (a, b, text) => {
    if (b <= 70) return `<span class="age-yrs" style="left:${b}%">${text}</span>`;
    if (b - a >= 24) return `<span class="age-yrs in" style="right:${100 - b}%">${text}</span>`;
    return `<span class="age-yrs before" style="right:${100 - a}%">${text}</span>`;
  };
  const rows = dated.map((f) => {
    const { end, state: st, years } = life(f);
    const tip = `${f.name}: since ~${f.since}${end < now ? `, until ~${end}` : ''} · ${yrs(years)}${end < now ? '' : ' so far'}`;
    return `<button type="button" class="age-row ${st}" data-i="${f.i}" title="${esc(tip)}">
      <span class="age-name">${f.tier === 'yours' ? '<span class="t-yours">yours</span> ' : ''}${esc(f.name)}</span>
      <span class="age-plot"><span class="age-bar" style="left:${pos(f.since)}%;width:max(4px,${pos(end) - pos(f.since)}%)"></span>
        ${yrsLabel(pos(f.since), pos(end), `${yrs(years)}${st === 'ended' ? ' · ended' : st === 'stale' && end < now ? ' · then quiet' : ''}`)}</span>
    </button>`;
  }).join('');
  const lives = dated.map(life);
  const present = [...new Set(lives.map((l) => l.state))];
  const oldest = dated[0], newest = dated.at(-1);
  const ended = lives.filter((l) => l.state === 'ended').length;
  const takeaway = dated.length === 1
    ? `<b>${esc(oldest.name)}</b> has been around about ${yrs(life(oldest).years)}.`
    : `Oldest: <b>${esc(oldest.name)}</b>, ${yrs(life(oldest).years)}. Newest: <b>${esc(newest.name)}</b>, ${yrs(life(newest).years)}.${ended ? ` ${ended} ended.` : ''}`;
  const missing = list.length - dated.length;
  const open = store.get('ages') !== false;
  return `<details class="ages panel-fig" ${open ? 'open' : ''}>
    <summary><b>Ages</b> <span class="hint">how long each has existed, roughly${missing ? ` · ${missing} with no known start` : ''}</span>
      ${present.length > 1 ? `<span class="age-key">${present.map((k) => `<span class="${k}"><i></i>${LIFE[k]}</span>`).join('')}</span>` : ''}</summary>
    <p class="takeaway">${takeaway}</p>
    <div class="age-chart" style="--n:${dated.length}">
      <div class="age-grid" aria-hidden="true"><span class="age-name"></span><span class="age-plot">
        ${ticks.map((y) => `<span class="tick" style="left:${pos(y)}%"><b>${y}</b></span>`).join('')}
        <span class="tick edge" style="left:0"><b>${from}</b></span><span class="tick now" style="left:100%"><b>now</b></span></span></div>
      ${rows}
    </div>
  </details>`;
}

function paintFindings() {
  const r = state.scan.report;
  const tiers = ['yours', 'direct', 'adjacent', 'substitute'].filter((t) => t !== 'yours' || r.landscape.some((f) => f.tier === 'yours'));
  const kinds = [...new Set(r.landscape.map((f) => f.kind))];
  const list = rows();
  state.sel = Math.min(state.sel, Math.max(0, list.length - 1));
  setHints('j/k move · ↵ open link · x knew it · d not relevant · f filter · 1/2/3 tabs');
  const th = (key, label) => `<th data-sort="${key}" class="${state.sort.key === key ? (state.sort.dir > 0 ? 'asc' : 'desc') : ''}">${label}</th>`;
  $('#tab').innerHTML = `
    <div class="filters" id="filters">
      ${['all', ...tiers.map((t) => `tier:${t}`), ...kinds.map((k) => `kind:${k}`), 'opened:none']
        .map((f) => `<button class="chip ${state.filter === f ? 'on' : ''}" data-f="${f}">${f === 'all' ? 'all' : f === 'opened:none' ? 'search only' : esc(f.split(':')[1])}</button>`).join('')}
    </div>
    ${coverageGrid(list)}
    ${agesChart(list)}
    <table class="grid">
      <thead><tr>${th('similarity', 'sim')}${th('name', 'name')}${th('tier', 'tier')}${th('kind', 'kind')}${th('status', 'status')}${th('opened', 'source')}${th('pricing', 'pricing')}</tr></thead>
      <tbody>${list.map((f, j) => `
        <tr data-i="${f.i}" class="${j === state.sel ? 'sel' : ''} ${f.mark ? `mk-${f.mark}` : ''}">
          <td class="num"><span class="sim" style="--sim:${f.similarity}">${f.similarity}</span></td>
          <td class="name">${f.mark === 'knew' ? '<span class="mk" title="you knew this one">✓</span>' : ''}${esc(f.name)} <span class="host">${esc(host(f.url))}</span></td>
          <td><span class="t-${f.tier}">${esc(f.tier)}</span></td>
          <td>${esc(f.kind)}</td>
          <td><span class="s-${f.status}">${esc(f.status)}</span></td>
          <td>${f.opened ? `<span class="src o-${f.opened}" title="${OPENED[f.opened][1]}">${OPENED[f.opened][0]}</span>` : ''}${LINK[f.link]?.[0] ? ` <span class="lnk l-${f.link}" title="${LINK[f.link][1]}">${LINK[f.link][0]}</span>` : ''}</td>
          <td class="price">${esc(f.pricing === 'unknown' ? '' : f.pricing)}</td>
        </tr>`).join('')}</tbody>
    </table>
    ${r.merged ? `<p class="foot">${esc(r.merged)}</p>` : ''}`;
  $('#filters').onclick = (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.filter = b.dataset.f;
    state.sel = 0;
    paintFindings();
  };
  $('#tab .grid thead').onclick = (e) => {
    const k = e.target.closest('th')?.dataset.sort;
    if (!k) return;
    state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : (k === 'similarity' ? -1 : 1) };
    paintFindings();
  };
  for (const [sel, key] of [['.ages', 'ages'], ['.coverage', 'coverage']]) {
    const fig = $(`#tab ${sel}`);
    if (!fig) continue;
    fig.addEventListener('toggle', () => store.set(key, fig.open));
    fig.onclick = (e) => {
      const i = e.target.closest('.age-row, .cov [data-i]')?.dataset.i;
      if (i == null) return;
      state.sel = $$('#tab .grid tbody tr').findIndex((tr) => tr.dataset.i === i);
      selectRow();
      if (narrow()) document.body.classList.add('sheet');
    };
  }
  $('#tab .grid tbody').onclick = (e) => {
    const tr = e.target.closest('tr');
    if (!tr) return;
    state.sel = $$('#tab .grid tbody tr').indexOf(tr);
    selectRow();
    if (narrow()) document.body.classList.add('sheet');
  };
  selectRow(false);
}

function selectRow(scroll = true) {
  const trs = $$('#tab .grid tbody tr');
  trs.forEach((tr, j) => tr.classList.toggle('sel', j === state.sel));
  const tr = trs[state.sel];
  $$('#tab .age-row, #tab .cov [data-i]').forEach((b) => b.classList.toggle('sel', b.dataset.i === tr?.dataset.i));
  if (tr && scroll) tr.scrollIntoView({ block: 'nearest' });
  paintFindingDetail(tr ? state.scan.report.landscape[tr.dataset.i] : null, tr ? Number(tr.dataset.i) : -1);
}

function paintFindingDetail(f, i) {
  if (!f) { paintDecision(); return; }
  const url = safeUrl(f.url);
  const mark = state.scan.marks?.[i];
  const row = (k, v) => (v && v !== 'unknown' ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '');
  detail.innerHTML = `
    <div class="finding">
      <button class="btn small sheet-close" aria-label="Close">✕</button>
      <p class="eyebrow">${esc(f.tier)} · ${esc(f.kind)} · ${f.similarity}% similar</p>
      <h2>${esc(f.name)}</h2>
      ${url ? `<a class="url" href="${esc(url)}" target="_blank" rel="noopener">${esc(host(url))} ↗</a>` : ''}
      ${f.opened ? `<p class="prov o-${f.opened}">${OPENED[f.opened][1]}${f.link === 'broken' ? ' · link looks broken' : f.link === 'unknown' ? ' · link not checkable' : ''}</p>` : ''}
      <p>${esc(f.summary)}</p>
      ${f.gaps ? `<p class="misses"><b>Misses</b> ${esc(f.gaps)}</p>` : ''}
      ${f.tier !== 'yours' && f.vsGiven ? `<p class="vs"><b>vs yours</b> ${esc(f.vsGiven)}</p>` : ''}
      ${f.tier === 'yours' ? `<p class="prov">You listed this.${f.lookup && f.lookup !== 'github' ? ` ${esc(f.lookup)}.` : ''}</p>` : ''}
      <dl>${row('status', f.status)}${row('around since', f.since ? `${f.since}${f.until ? `, until ${f.until}` : ''}` : '')}${row('pricing', f.pricing)}${row('traction', f.traction)}${row('licence', f.license)}${row('took others', f.effort)}${row('why it died', f.death)}</dl>
      <div class="mark-row">
        <button class="btn small ${mark === 'knew' ? 'on' : ''}" data-mark="knew">✓ knew it <kbd>x</kbd></button>
        <button class="btn small ${mark === 'irrelevant' ? 'on' : ''}" data-mark="irrelevant">not relevant <kbd>d</kbd></button>
      </div>
    </div>
    <div id="decision"></div>`;
  $$('[data-mark]', detail).forEach((b) => b.addEventListener('click', () => toggleMark(i, b.dataset.mark)));
  $('.sheet-close', detail).onclick = () => document.body.classList.remove('sheet');
  paintDecision($('#decision'));
}

async function toggleMark(i, mark) {
  const marks = { ...(state.scan.marks ?? {}) };
  marks[i] === mark ? delete marks[i] : (marks[i] = mark);
  state.scan.marks = marks;
  await api(`scans/${state.scan.id}`, { method: 'PATCH', body: { marks } });
  paintFindings();
}

// The decision log: post-evidence follow-up, your decision, and an outcome note later.
function paintDecision(el = detail) {
  const s = state.scan, r = s.report;
  const fu = s.followUp;
  const closest = r.landscape.find((f) => f.tier === 'direct');
  let relabel = '';
  if (fu === 'no') relabel = closest ? `Then use or adapt ${closest.name}, or drop it.` : 'Then drop it, or wait and check again later.';
  if (fu === 'yes' && ['use', 'drop', 'wait'].includes(r.mode?.move)) relabel = 'Then making it is fair for its own sake. Keep it small and run the cheapest test first.';
  el.innerHTML = `
    <div class="decision">
      <h3>Your call</h3>
      <p class="q">Knowing this exists, would you still want to make it?</p>
      <div class="seg" id="followup">${['yes', 'unsure', 'no'].map((v) => `<button data-v="${v}" class="${fu === v ? 'on' : ''}">${v}</button>`).join('')}</div>
      ${relabel ? `<p class="relabel">${esc(relabel)}</p>` : ''}
      <label>Decision <select id="decision-sel">${['', 'use', 'adapt', 'contribute', 'probe', 'build', 'wait', 'drop']
        .map((v) => `<option value="${v}" ${s.decision === v ? 'selected' : ''}>${v ? MODE_TEXT[v].toLowerCase() : '—'}</option>`).join('')}</select></label>
      <label>Outcome, later <textarea id="outcome" rows="2" placeholder="A month on: started? still using? glad?">${esc(s.outcome ?? '')}</textarea></label>
      ${s.outcomeAt ? `<p class="hint">noted ${ago(s.outcomeAt)} ago</p>` : ''}
    </div>`;
  const patch = async (body) => { Object.assign(s, body); await api(`scans/${s.id}`, { method: 'PATCH', body }); loadHistory(); };
  $('#followup', el).onclick = (e) => {
    const v = e.target.closest('button')?.dataset.v;
    if (v) patch({ followUp: s.followUp === v ? null : v }).then(() => paintDecision(el));
  };
  $('#decision-sel', el).onchange = (e) => patch({ decision: e.target.value });
  $('#outcome', el).onchange = (e) => patch({ outcome: e.target.value });
}

// Verdict tab
function factors(list) {
  return list?.length ? `<ul class="factors">${list.map((f) => `<li class="${f.effect}">${esc(f.label)}${f.source ? `<span class="srctag">${SOURCE_TEXT[f.source]}</span>` : ''}</li>`).join('')}</ul>` : '';
}
function paintVerdict() {
  const r = state.scan.report;
  setHints('1/2/3 tabs · n new');
  const sect = (title, body, cls = '') => (body ? `<section class="v ${cls}"><h3>${title}</h3>${body}</section>` : '');
  const list = (xs) => (xs?.length ? `<ul class="plain">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const f = r.feasibility, inst = r.institution;
  $('#tab').innerHTML = `<div class="verdict">
    ${sect('Move', `<p>${esc(r.mode.why)}</p>`, 'wide')}
    ${r.gates?.length ? sect('Dealbreaker gates', `<ul class="gates">${r.gates.map((g) => `
      <li class="g-${g.status}"><span class="gate-pill g-${g.status}">${g.status}</span><b>${esc(GATE_TEXT[g.gate] ?? g.gate)}</b>
        <span>${esc(g.reason)}</span>${g.next ? `<span class="next">→ ${esc(g.next)}</span>` : ''}</li>`).join('')}</ul>
      <p class="hint">“clear” means only that nothing was found.</p>`, 'wide') : ''}
    ${sect('Already exists', `<p>${esc(r.exists.rationale)}</p>
      ${r.exists.searched?.length ? `<p class="kv"><span>searched</span>${esc(r.exists.searched.join(' · '))}</p>` : ''}
      ${r.exists.blindSpots?.length ? `<p class="kv"><span>blind spots</span>${esc(r.exists.blindSpots.join(' · '))}</p>` : ''}`)}
    ${sect('For you', `<p>${esc(r.forSelf.rationale)}</p>${factors(r.forSelf.factors)}
      ${r.forSelf.movers?.length ? `<ul class="movers">${r.forSelf.movers.map((m) => `<li class="${m.shift}">${m.shift === 'up' ? '↑' : '↓'} ${esc(m.answer)}</li>`).join('')}</ul>` : ''}`)}
    ${r.market.applicable ? sect('Market', `${r.market.rung ? `<div class="ladder">${LADDER.map((x) => `<span class="${LADDER.indexOf(x) <= LADDER.indexOf(r.market.rung) ? 'on' : ''}">${LABEL[x]}</span>`).join('')}</div>` : ''}
      <p>${esc(r.market.rationale)}</p>${factors(r.market.factors)}`) : ''}
    ${inst?.applicable ? sect('Institutional case', `<dl>${[['need', inst.need], ['existing', inst.existing], ['mandate', inst.mandate], ['funding', inst.funding], ['adopter', inst.adopter]]
      .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`) : ''}
    ${f ? sect('Feasibility', `<dl><dt>hard part</dt><dd>${esc(f.hardPart)} <span class="shown s-${f.shown}">shown: ${esc(f.shown)}</span></dd>
      <dt>effort</dt><dd>${esc(f.effort)}${f.referenceClass ? ` <span class="hint">(${esc(f.referenceClass)})</span>` : ''}</dd>
      <dt>upkeep</dt><dd>${esc(f.upkeep)}</dd></dl>`) : ''}
    ${r.riskiestBelief ? sect('Riskiest belief → cheapest test', `<p><b>${esc(r.riskiestBelief)}</b></p>
      <p>${esc(r.cheapestTest.test)}</p><p class="kv"><span>stop if</span>${esc(r.cheapestTest.stopRule)}</p>`) : ''}
    ${r.flips?.length ? sect('What would flip this', list(r.flips)) : ''}
    ${r.meaning ? sect('Why it matters to you', `<p class="meaning">${esc(r.meaning)}</p>`) : ''}
    ${sect('Openings', r.gaps?.length ? `<ul class="plain">${r.gaps.map((g) => `<li><b>${esc(g.gap)}</b> <span class="hint">${esc(g.evidence)}</span></li>`).join('')}</ul>` : '')}
    ${r.risks?.length ? sect('Risks', list(r.risks)) : ''}
    ${sect('Next steps', r.nextSteps?.length ? `<ol class="plain">${r.nextSteps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '')}
  </div>`;
  paintDecision();
}

// Trail tab
const INTAKE_LABELS = {
  worth: 'worth it for', worthNote: 'worth it, in their words', hours: 'time', money: 'money',
  spendNote: 'can spend, in their words', pushAside: 'pushes aside', audience: 'for', place: 'who and where', context: 'about them',
};
function paintTrail() {
  const s = state.scan;
  setHints('1/2/3 tabs · n new');
  const intake = s.intake ?? {};
  const said = Object.entries(intake).filter(([, v]) => v && (!Array.isArray(v) || v.length));
  $('#tab').innerHTML = `<div class="trail">
    <section class="v"><h3>Idea as written</h3><p class="idea">${esc(s.idea)}</p>
      ${said.length ? `<dl>${said.map(([k, v]) => `<dt>${esc(INTAKE_LABELS[k] ?? k)}</dt><dd>${esc([].concat(v).join(', '))}</dd>`).join('')}</dl>` : '<p class="hint">No intake answers.</p>'}
      ${s.known?.length ? `<h4>Already known</h4><ul class="plain">${s.known.map((u) => `<li><code>${esc(u)}</code></li>`).join('')}</ul>` : ''}</section>
    ${(s.research ?? []).map((a) => `<section class="v">
      <h3>${esc(a.angle)} <span class="hint">${a.error ? 'failed' : `${a.findings.length} findings · ${a.queries.length} searches`}</span></h3>
      ${a.error ? `<p class="error">${esc(a.error)}</p>` : ''}
      ${a.observations?.length ? `<ul class="plain">${a.observations.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
      ${a.blindSpots?.length ? `<p class="kv"><span>blind spots</span>${esc(a.blindSpots.join(' · '))}</p>` : ''}
      ${a.queries?.length ? `<p class="queries">${a.queries.map((q) => `<code>${esc(q)}</code>`).join('')}</p>` : ''}
    </section>`).join('')}
    <p class="hint">Bands are judgments from what agents could find on the open web. Check the links before betting on them.</p>
  </div>`;
  paintDecision();
}

// ── keyboard ─────────────────────────────────────────────
function setHints(t) { $('#hints').textContent = `${t} · s share · t theme`; }

const THEMES = ['auto', 'light', 'dark'];
function applyTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
function setTheme(t) {
  store.set('theme', t);
  applyTheme(t);
}
function cycleTheme() {
  const next = THEMES[(THEMES.indexOf(store.get('theme') || 'auto') + 1) % THEMES.length];
  setTheme(next);
  toast(`theme: ${next === 'auto' ? 'system' : next}`);
}
applyTheme(new URLSearchParams(location.search).get('theme') || store.get('theme') || 'auto');

// Share the open scan's bottom line: the share sheet where there is one, else the clipboard.
async function share() {
  const s = state.scan, r = s?.report;
  const title = r?.title ?? s?.plan?.title ?? 'wheelcheck';
  const text = r ? [
    r.headline,
    r.mode?.move ? `Move: ${MODE_TEXT[r.mode.move]}${r.mode.target ? ` (${r.mode.target})` : ''}` : '',
    `Exists: ${LABEL[r.exists.band] ?? r.exists.band} · For you: ${LABEL[r.forSelf.band] ?? r.forSelf.band}`,
    `Closest: ${r.landscape.slice(0, 3).map((f) => f.name).join('; ')}`,
    'Checked with wheelcheck (am I reinventing the wheel?)',
  ].filter(Boolean).join('\n') : 'wheelcheck: am I reinventing the wheel?';
  if (navigator.share) {
    try { await navigator.share({ title, text, url: location.href }); } catch {}
    return;
  }
  try {
    await navigator.clipboard.writeText(`${title}\n${text}\n${location.href}`);
    toast('Copied to clipboard');
  } catch {
    toast('Could not copy');
  }
}
const narrow = () => matchMedia('(max-width: 1099px)').matches;
$('#theme-btn').onclick = cycleTheme;
$('#share-btn').onclick = share;
$('#scans-btn').onclick = () => document.body.classList.toggle('drawer');
function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

document.addEventListener('keydown', (e) => {
  const typing = e.target.closest('input, textarea, select');
  if (e.key === 'Escape') {
    if (typing) return e.target.blur();
    if (document.body.classList.contains('sheet') || document.body.classList.contains('drawer')) {
      return document.body.classList.remove('sheet', 'drawer');
    }
    if (state.scan) return go('/');
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  const s = state.scan;
  const k = e.key;
  if (k === 'n') { e.preventDefault(); return go('/'); }
  if (k === 't') return cycleTheme();
  if (k === 's') return share();
  if (k === '/') { e.preventDefault(); return $('#scan-filter').focus(); }
  if (k === '[' || k === ']') {
    const i = state.scans.findIndex((x) => x.id === s?.id);
    const next = state.scans[Math.max(0, Math.min(state.scans.length - 1, i + (k === ']' ? 1 : -1)))];
    if (next) go(`/s/${next.id}`);
    return;
  }
  if (!s) return;
  if (!s.report) {
    if (k === 'r') $('#resume')?.click();
    if (k === 'e') $('#rerun')?.click();
    return;
  }
  if (k === '1') return setTab('findings');
  if (k === '2') return setTab('verdict');
  if (k === '3') return setTab('trail');
  if (state.tab !== 'findings') return;
  const n = $$('#tab .grid tbody tr').length;
  if (k === 'j' || k === 'ArrowDown') { e.preventDefault(); state.sel = Math.min(n - 1, state.sel + 1); selectRow(); }
  if (k === 'k' || k === 'ArrowUp') { e.preventDefault(); state.sel = Math.max(0, state.sel - 1); selectRow(); }
  const tr = $$('#tab .grid tbody tr')[state.sel];
  if (!tr) return;
  const i = Number(tr.dataset.i);
  if (k === 'Enter') { const u = safeUrl(s.report.landscape[i].url); if (u) open(u, '_blank', 'noopener'); }
  if (k === 'x') toggleMark(i, 'knew');
  if (k === 'd') toggleMark(i, 'irrelevant');
  if (k === 'f') {
    const chips = $$('#filters .chip');
    const cur = chips.findIndex((c) => c.classList.contains('on'));
    chips[(cur + 1) % chips.length]?.click();
  }
});

api('info').then((info) => {
  state.info = info;
  const engines = { cli: 'claude code cli', api: 'claude api', fake: 'fake engine (no model)', demo: 'demo · dummy data, no model' };
  $('#engine').textContent = `${engines[info.engine] ?? info.engine}${info.model ? ` · ${info.model}` : ''} · spend limit $${info.limits.quick} quick / $${info.limits.thorough} thorough`;
  // The form may have drawn before this arrived: refresh its limit, estimate and who-pays note.
  const form = $('#compose');
  if (form) {
    form.depth.dispatchEvent(new Event('change'));
    const box = form.maxUsd.closest('[data-help]');
    box.dataset.help = box.title = spendHelp(info.engine);
  }
});
loadHistory();
route();
