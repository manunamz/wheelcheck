// plan → research (parallel, one agent per angle) → synthesize → check links.
// The scan object carries partial results so an interrupted scan can resume.
import { PLAN, RESEARCH, REPORT } from './schemas.js';
import { resolveGiven, describeGiven } from './given.js';

const DEPTHS = {
  quick: { angles: 3, extras: 1, effort: 'medium' },
  thorough: { angles: 5, extras: 2, effort: 'high' },
};

// Rough, from saved scans: quick ≈ $2.8–3.1, thorough ≈ $6.8. Shown before starting.
export const ESTIMATES = { quick: [3, 4.5], thorough: [6, 8.5] };
const SYNTH_RESERVE = 0.6;

const WORTH_TEXT = {
  use: "they'd use it", learn: 'to learn', enjoy: 'enjoying the making', someone: 'making it for someone',
  control: 'control or privacy', income: 'income', public: 'public good',
};
const HOURS_TEXT = { weekend: 'a weekend', month: 'a month of evenings', more: 'more than a month of evenings' };
const MONEY_TEXT = { under100: 'under $100', under1k: 'under $1,000', more: 'more than $1,000' };
const AUDIENCE_TEXT = {
  self: 'just themselves', known: 'people they know', free: 'anyone, published free',
  customers: 'paying customers', org: 'an organization or community',
};

export function describeIntake(i = {}) {
  const lines = [];
  // The typed answers are more precise than the options; where they disagree, the typed answer wins.
  if (i.worth?.length) lines.push(`What would make it worth it to them: ${i.worth.map((w) => WORTH_TEXT[w] ?? w).join(', ')}.`);
  if (i.worthNote) lines.push(`What would make it worth it, in their words: ${i.worthNote}`);
  if (i.hours || i.money) {
    lines.push(`What they can spend and not get back: ${[HOURS_TEXT[i.hours], MONEY_TEXT[i.money]].filter(Boolean).join(', ')}.`);
  }
  if (i.spendNote) lines.push(`What they can spend and not get back, in their words: ${i.spendNote}`);
  if (i.pushAside) lines.push(`It would push aside: ${i.pushAside}`);
  if (i.audience) lines.push(`Who it is for: ${AUDIENCE_TEXT[i.audience] ?? i.audience}.`);
  if (i.place) lines.push(`Who and where, in their words: ${i.place}`);
  if (i.worthNote || i.spendNote || i.place) lines.push('Where their own words are more specific than the options they picked, go by their words.');
  if (i.context) lines.push(`About them: ${i.context}`);
  return lines.join('\n');
}

// Extra angles triggered by domain and audience (docs/idea-evaluation.md §4 "Angles").
export function extraAngles(plan, intake, max) {
  const a = intake.audience;
  const out = [];
  if (plan.domain === 'physical' || plan.flags.regulated || plan.flags.sensitiveData || plan.flags.harm || a === 'customers') {
    out.push({
      name: 'Permission and safety',
      focus: a === 'self' || a === 'known'
        ? 'A short hazard check for a private one-off: known injuries, failure modes, rules that apply even to private use.'
        : 'Rules, certifications, liability and known harms for making, selling or operating this — for private use and for sale separately. Flag blocking patents or rights; never claim legal clearance.',
      where: ['regulator and standards bodies', 'recall and incident databases', 'Google Patents', 'trade association guides', 'forum threads about compliance'],
    });
  }
  if (plan.domain === 'institutional' || a === 'org') {
    out.push({
      name: 'Need and incumbent efforts',
      focus: 'Published needs data, local and national programs already working on this, who holds the mandate, funders, and likely adopters.',
      where: ['government and municipal sites', 'nonprofit directories', 'foundation grant databases', 'needs assessments and reports', 'local news'],
    });
  }
  if (a === 'customers') {
    out.push({
      name: 'Commitment signals',
      focus: 'Evidence people spend money, switch, or wait for this: paid substitutes, waiting lists, pre-orders, crowdfunding totals, job posts, complaints with stated willingness to pay. Not opinions.',
      where: ['Kickstarter/Indiegogo', 'pricing pages', 'review sites', 'Reddit and forum threads', 'job boards'],
    });
  }
  return out.slice(0, max);
}

const WHERE_HINTS = `
Where prior art tends to live, by kind of idea:
- software: GitHub/GitLab, npm/PyPI/crates/other registries, VS Code/browser/app stores, Product Hunt, Hacker News (Show HN), awesome-lists, SaaS directories, Reddit dev communities.
- physical products: Amazon, Etsy, AliExpress/Alibaba, Kickstarter/Indiegogo, Google Patents, Thingiverse/Printables, review sites and hobbyist forums.
- services: marketplaces (Upwork, Thumbtack, TaskRabbit, Fiverr), local/regional providers, franchises, industry directories, Yelp/Google reviews.
- institutional needs: nonprofits and NGOs, government programs and agencies, policy and academic literature, foundations and grants, co-ops, open-data projects.
Ideas often span several of these.`.trim();

const PLAN_SYSTEM = `You plan research into whether an idea already exists and what making it would involve. ${WHERE_HINTS}

Angles must not overlap. Across them, cover: direct matches, free/open options, adjacent tools, substitutes and workarounds, things one could simply buy or join, and attempts that died (and why). Ask researchers to note how long similar things took others to make, when they see it.
If the idea is only for the person themselves, make one angle a "build path" (kits, forks, templates, tutorials, project logs, upkeep reports) instead of a commercial-market angle, but keep a light "can I just get this" check inside another angle.`;

const RESEARCH_SYSTEM = `You are a prior-art researcher. Someone is deciding whether to make a thing; your job is to find out what already exists so they don't rebuild it blindly.

Rules:
- Search widely using several phrasings, including jargon and the words a frustrated user would type. Then open the most promising pages to confirm what they actually do.
- Report only things you saw during this session. Never invent names, URLs, prices, or numbers. If unsure of a detail, say "unknown". Mark each finding "page" only if you opened a page showing it, else "snippet".
- Include partial matches and substitutes (spreadsheets, manual workarounds, adjacent products) — they matter.
- Note dead or abandoned attempts and why they died, how long similar things took to make, and upkeep burden, when you see them.
- Be honest about similarity. A vague overlap is 20-40, a close competitor 60-85, the same thing 90+.
- List blind spots: where you could not look or could not tell.`;

const SYNTH_SYSTEM = `You are a blunt, practical advisor. You get raw research from several researchers and turn it into a decision workbench for someone deciding whether to bring an idea into existence.

Rules:
- Merge duplicates. Use only findings from the research; add none from memory. Keep each finding's "seen" value.
- Use coarse bands, not fine scores. Confidence is about evidence quality and independence, never about how much was written.
- "Not found" never means "does not exist": list blind spots.
- forSelf: should THIS person make it rather than adopt something? Use only what they said. If they gave nothing about what makes it worth it or what they can spend, the band is "depends", and "movers" say which answers would move it each way. Do not invent a persona.
- market: applicable only if they want people beyond those they know to use it. Report the highest rung of demand evidence actually seen. Never estimate market size, revenue or probability of success.
- Gates are dealbreakers, kept out of the bands: harm (unmanageable harm), prohibited (for the intended use and place; private vs for sale), affordable-loss (worst case exceeds what they can lose), access (needs consent/data/mandate they lack), rights (known blocking right — you may flag, never clear), hard-part (contradicts known limits or needs a missing resource), stewardship (others would depend on it and nobody would carry it), adopters (institutional: affected people don't want it or nobody could adopt it), want (they don't want the making and something obtainable already does the job). "clear" means only "nothing found". Existing competitors, small markets, no revenue, or dead attempts are NOT dealbreakers.
- parts and covers: break the idea into its 3-7 core parts (what it must do for the person, not implementation details). For every landscape entry, mark each part "yes" (already does it), "partly", or "no", in the same order as parts. Judge from the research only; if unsure, "partly" or "no".
- Meaning and joy: reflect their words back; never score them. Never nudge a personal idea toward making money, and don't treat "don't build" as the default.
- Be specific and short. No filler, no hype.`;

export async function scan(scan, { engine, model, maxUsd, emit, checkpoint, signal, checkLinks = true, lookup = checkLinks }) {
  const depth = DEPTHS[scan.depth] ?? DEPTHS.quick;
  const intake = scan.intake ?? {};
  const intakeText = describeIntake(intake);
  let cost = scan.costUsd ?? 0;

  const call = async (stage, opts, capUsd) => {
    if (maxUsd && cost >= maxUsd) throw new Error(`spending cap reached ($${cost.toFixed(2)} of $${maxUsd})`);
    const res = await engine.run({
      ...opts, model, signal, maxUsd: capUsd,
      onEvent: (e) => emit({ type: 'activity', stage, ...e }),
    });
    cost += res.costUsd;
    scan.costUsd = cost;
    emit({ type: 'cost', costUsd: cost });
    return res.data;
  };

  // 0. Solutions the person already knows: looked up once, then every finding is compared with them.
  if (scan.known?.length && !scan.given) {
    scan.given = await resolveGiven(scan.known, { lookup, signal });
    await checkpoint();
  }
  const given = scan.given ?? [];
  const givenText = given.length ? `The person already knows these solutions:\n${describeGiven(given)}` : '';

  // 1. Plan
  if (!scan.plan) {
    emit({ type: 'stage', stage: 'plan', status: 'running' });
    const plan = await call('plan', {
      system: PLAN_SYSTEM,
      prompt: [
        `Idea:\n${scan.idea}`,
        scan.domain && scan.domain !== 'auto' ? `The person says this is a ${scan.domain} idea.` : '',
        intakeText ? `About the person and their aims:\n${intakeText}` : '',
        givenText ? `${givenText}\nDon't spend an angle on these; plan angles that find others to compare them with.` : '',
        `Plan exactly ${depth.angles} independent research angles.`,
      ].filter(Boolean).join('\n\n'),
      schema: PLAN,
      web: false,
      effort: 'medium',
    });
    plan.angles = [...plan.angles.slice(0, depth.angles), ...extraAngles(plan, intake, depth.extras)];
    scan.plan = plan;
    scan.research = [];
    await checkpoint();
  }
  const { plan } = scan;
  emit({ type: 'plan', plan });
  emit({ type: 'stage', stage: 'plan', status: 'done' });

  // 2. Research, one agent per angle; finished angles from an earlier run are kept.
  emit({ type: 'stage', stage: 'research', status: 'running' });
  const todo = plan.angles.map((a, i) => i).filter((i) => !scan.research[i] || scan.research[i].error);
  // Each researcher gets an equal share of what's left after reserving enough to synthesize.
  // The running total is only checked between calls, so the cap can be overshot by one call's worth.
  let perAgentCap;
  if (maxUsd && todo.length) {
    perAgentCap = (maxUsd - cost - SYNTH_RESERVE) / todo.length;
    if (perAgentCap < 0.25) {
      throw new Error(`spending cap too low: $${(maxUsd - cost).toFixed(2)} left for ${todo.length} researchers and synthesis; raise the cap and resume`);
    }
  }
  for (const [i, r] of scan.research.entries()) {
    if (r && !r.error) emit({ type: 'stage', stage: `research:${i}`, status: 'done', label: r.angle, count: r.findings.length });
  }
  await Promise.all(todo.map(async (i) => {
    const angle = plan.angles[i];
    const stage = `research:${i}`;
    emit({ type: 'stage', stage, status: 'running', label: angle.name });
    try {
      const data = await call(stage, {
        system: RESEARCH_SYSTEM,
        prompt: [
          `Idea: ${plan.restatement}`,
          `Also known as: ${plan.keywords.join(', ')}`,
          `Your angle: ${angle.name} — ${angle.focus}`,
          `Look in: ${angle.where.join(', ')}`,
          'Aim for breadth first, then verify the strongest matches.',
          givenText ? `\n${givenText}\nDon't report these again. For each thing you find, say in vsGiven how it compares with them.` : '',
        ].filter(Boolean).join('\n'),
        schema: RESEARCH,
        web: true,
        effort: depth.effort,
      }, perAgentCap);
      scan.research[i] = { angle: angle.name, ...data };
      emit({ type: 'stage', stage, status: 'done', label: angle.name, count: data.findings.length });
    } catch (err) {
      if (signal?.aborted) throw err;
      scan.research[i] = { angle: angle.name, findings: [], observations: [], queries: [], blindSpots: [], error: err.message };
      emit({ type: 'stage', stage, status: 'failed', label: angle.name, error: err.message });
    }
    await checkpoint();
  }));
  if (scan.research.every((r) => r.error)) throw new Error(`all researchers failed: ${scan.research[0].error}`);
  emit({ type: 'stage', stage: 'research', status: 'done' });

  // 3. Synthesize
  emit({ type: 'stage', stage: 'synth', status: 'running' });
  const research = scan.research.filter((r) => !r.error);
  const report = await call('synth', {
    system: SYNTH_SYSTEM,
    prompt: [
      `Idea (as the person wrote it):\n${scan.idea}`,
      `Restated: ${plan.restatement}`,
      `Flags from planning: ${JSON.stringify(plan.flags)}`,
      intakeText ? `What the person told us:\n${intakeText}` : 'The person answered none of the intake questions.',
      given.length
        ? `${givenText}\nFill "given" with one entry for each, in this order. Leave them out of the landscape; give every landscape entry a vsGiven comparison with them.`
        : 'The person listed no solutions they already know: "given" is empty and every vsGiven is an empty string.',
      `Research (JSON, one entry per researcher; ${research.reduce((n, r) => n + r.findings.length, 0)} raw findings):\n${JSON.stringify(research)}`,
    ].join('\n\n'),
    schema: REPORT,
    web: false,
    effort: depth.effort,
  });
  // The person's own solutions join the list, with the synthesizer's similarity and gaps for each.
  if (given.length) {
    const norm = (u) => u.replace(/\/$/, '').toLowerCase();
    const urls = new Set(given.flatMap((g, i) => [norm(g.url), norm(scan.known[i])]));
    report.landscape = report.landscape.filter((f) => !urls.has(norm(f.url)));
    report.landscape.push(...given.map((g, i) => {
      const answers = report.given ?? [];
      const a = answers.find((x) => [norm(g.url), norm(scan.known[i])].includes(norm(x.url))) ?? answers[i];
      return { ...g, similarity: a?.similarity ?? 0, gaps: a?.gaps ?? '', covers: a?.covers ?? [] };
    }));
  }
  delete report.given;
  report.landscape.sort((a, b) => b.similarity - a.similarity);
  emit({ type: 'stage', stage: 'synth', status: 'done' });

  // 4. Label each finding by whether a researcher actually opened it, and check links.
  emit({ type: 'stage', stage: 'links', status: 'running' });
  const fetched = scan.events.filter((e) => e.type === 'activity' && e.kind === 'fetch').map((e) => e.text);
  const hosts = new Set(fetched.map(host));
  await Promise.all(report.landscape.map(async (f) => {
    f.opened = f.lookup === 'github' ? 'api' : !f.url ? 'none' : fetched.includes(f.url) ? 'page' : hosts.has(host(f.url)) ? 'site' : 'none';
    f.link = !f.url ? 'none' : checkLinks ? await checkLink(f.url, signal) : 'unchecked';
  }));
  emit({ type: 'stage', stage: 'links', status: 'done' });

  return { report };
}

function host(u) {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// ok | broken | unknown (blocked, timeout, or bot wall: can't tell)
async function checkLink(url, signal) {
  if (!/^https?:\/\//i.test(url)) return 'broken';
  const opts = { redirect: 'follow', signal: AbortSignal.any([AbortSignal.timeout(8000), ...(signal ? [signal] : [])]) };
  try {
    let res = await fetch(url, { ...opts, method: 'HEAD' });
    if (res.status === 405 || res.status === 403) res = await fetch(url, { ...opts, method: 'GET' });
    if (res.ok) return 'ok';
    return res.status === 404 || res.status === 410 ? 'broken' : 'unknown';
  } catch (err) {
    return err?.cause?.code === 'ENOTFOUND' ? 'broken' : 'unknown';
  }
}
