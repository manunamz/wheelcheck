// Solutions the person already knows about, given as links. GitHub repos are looked up on the
// GitHub API (no model, no cost); other links are kept as they are. Each becomes a finding with
// tier "yours", and every other finding is compared against them.

export const MAX_GIVEN = 10;

// Keeps http(s) links only, de-duplicated, at most MAX_GIVEN.
export function parseGiven(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[\s,]+/);
  const out = [];
  for (const raw of list) {
    const s = String(raw).trim().replace(/^[(<"']+/, '').replace(/[)>"'.,]+$/, '');
    if (!s) continue;
    let url;
    try { url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) continue;
    const href = url.href.replace(/\/$/, '');
    if (!out.includes(href)) out.push(href);
  }
  return out.slice(0, MAX_GIVEN);
}

export function githubRepo(url) {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i.exec(url);
  return m ? { owner: m[1], repo: m[2] } : null;
}

const base = (url) => ({
  name: url.replace(/^https?:\/\/(www\.)?/, ''), url, kind: 'other', status: 'unknown', pricing: 'unknown',
  similarity: 0, traction: 'unknown', summary: '', gaps: '', effort: '', death: '', license: '',
  since: 0, until: 0, seen: 'snippet', vsGiven: '', tier: 'yours',
});

// lookup: false skips the network (fake engine, tests).
export async function resolveGiven(urls, { lookup = true, signal } = {}) {
  return Promise.all(urls.map(async (url) => {
    const f = base(url);
    const gh = githubRepo(url);
    if (!gh) return f;
    Object.assign(f, { name: `${gh.owner}/${gh.repo}`, url: `https://github.com/${gh.owner}/${gh.repo}`, kind: 'open-source' });
    if (!lookup) return f;
    try {
      const res = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}`, {
        headers: {
          accept: 'application/vnd.github+json', 'user-agent': 'wheelcheck',
          ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
        },
        signal: AbortSignal.any([AbortSignal.timeout(8000), ...(signal ? [signal] : [])]),
      });
      if (!res.ok) return { ...f, lookup: res.status === 404 ? 'not found' : `GitHub said ${res.status}` };
      const r = await res.json();
      const pushed = new Date(r.pushed_at).getFullYear();
      const staleYears = new Date().getFullYear() - pushed;
      const spdx = r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : '';
      return {
        ...f,
        name: r.full_name, url: r.html_url,
        summary: r.description ?? '',
        status: r.archived ? 'dead' : staleYears >= 2 ? 'stale' : 'active',
        pricing: spdx ? `free, ${spdx}` : 'free (no licence stated)',
        license: spdx,
        traction: `${r.stargazers_count.toLocaleString('en')} stars, ${r.forks_count.toLocaleString('en')} forks`,
        since: new Date(r.created_at).getFullYear(),
        until: r.archived || staleYears >= 2 ? pushed : 0,
        death: r.archived ? 'Archived by its owner.' : '',
        seen: 'page', lookup: 'github',
      };
    } catch (err) {
      if (signal?.aborted) throw err;
      return { ...f, lookup: 'GitHub lookup failed' };
    }
  }));
}

// For prompts: one line per given solution.
export function describeGiven(given) {
  return given.map((g) => `- ${g.name} (${g.url})${g.summary ? `: ${g.summary}` : ''}${g.traction !== 'unknown' ? ` [${g.traction}]` : ''}`).join('\n');
}
