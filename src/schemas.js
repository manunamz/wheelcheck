// JSON schemas for each pipeline stage. Kept strict-mode friendly:
// every object closes with additionalProperties:false and lists all keys as required.
// Design notes and sources: docs/idea-evaluation.md.

const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const str = (description) => ({ type: 'string', description });
const int = (description) => ({ type: 'integer', description });
const bool = (description) => ({ type: 'boolean', description });
const arr = (items, description) => ({ type: 'array', items, description });
const oneOf = (values, description) => ({ type: 'string', enum: values, description });

export const DOMAINS = ['software', 'physical', 'service', 'institutional', 'mixed'];

// ── intake (asked of the person, all optional) ──────────
export const WORTH = ['use', 'learn', 'enjoy', 'someone', 'control', 'income', 'public'];
export const HOURS = ['weekend', 'month', 'more'];
export const MONEY = ['under100', 'under1k', 'more'];
export const AUDIENCE = ['self', 'known', 'free', 'customers', 'org'];

export const PLAN = obj({
  title: str('Short name for the idea, 2-6 words'),
  restatement: str('One or two sentences restating the idea precisely, in the third person, including the core job-to-be-done'),
  domain: oneOf(DOMAINS, 'What kind of thing this is'),
  keywords: arr(str(), 'Alternative phrasings and jargon people would use to describe or search for this'),
  flags: obj({
    regulated: bool('Selling or operating it is likely regulated (food, health, children, finance, vehicles, electrical, etc.)'),
    sensitiveData: bool('It handles personal, health, financial or other sensitive data'),
    harm: bool('It could plausibly hurt someone physically or psychologically'),
  }),
  angles: arr(obj({
    name: str('Short label for this research angle, e.g. "Open-source projects"'),
    focus: str('What this researcher should look for and why'),
    where: arr(str(), 'Specific places to search: sites, registries, marketplaces, databases, communities'),
  }), 'Independent research angles, one per researcher'),
});

const FINDING_FIELDS = {
  name: str('Name of the existing thing'),
  url: str('Best canonical URL, or empty string if none'),
  kind: oneOf(
    ['product', 'open-source', 'service', 'organization', 'program', 'research', 'patent', 'community', 'diy', 'other'],
    'What kind of prior art this is',
  ),
  status: oneOf(['active', 'stale', 'dead', 'unknown'], 'Is it alive and maintained / in business'),
  pricing: str('Price or business model in a few words, e.g. "free, MIT", "$12/mo", "$40 one-off", "grant-funded", or "unknown"'),
  similarity: int('0-100: how closely this matches the idea as stated (100 = the same thing)'),
  traction: str('Evidence of adoption: stars, downloads, reviews, revenue, funding, members — or "unknown"'),
  summary: str('One or two sentences: what it is and how it relates to the idea'),
  gaps: str('What it does not do that the idea does, or where it falls short. Empty string if none'),
  effort: str('How long or how much it took others to make, if seen. Empty string if not seen'),
  death: str('If dead or stale: why, if stated anywhere. Empty string otherwise'),
  license: str('Licence for open-source/designs, if seen. Empty string otherwise'),
  since: int('Year it first launched, was published or founded; approximate is fine. 0 if not seen'),
  until: int('Year it shut down or stopped being maintained, if dead or stale and seen. 0 otherwise'),
  vsGiven: str('If the person listed solutions they already know: how this compares with them, in one sentence (what it does better, worse, or differently). Empty string if they listed none'),
  seen: oneOf(['page', 'snippet'], 'page = you opened a page that shows this; snippet = only seen in search results'),
};

export const RESEARCH = obj({
  findings: arr(obj(FINDING_FIELDS), 'Every relevant existing thing found'),
  observations: arr(str(), 'Notable signals: demand, complaints, failed attempts, trends, regulation, upkeep burden'),
  queries: arr(str(), 'Searches you ran'),
  blindSpots: arr(str(), 'Places you could not search well or could not tell, e.g. paywalled databases, offline/local providers'),
});

// ── report ──────────────────────────────────────────────
export const EXISTS_BANDS = ['none-found', 'traces', 'partly', 'mostly', 'thoroughly'];
export const SELF_BANDS = ['no', 'lean-no', 'depends', 'lean-yes', 'yes'];
export const LADDER = ['none-seen', 'complaints', 'workarounds', 'paying-for-substitutes', 'commitments'];
export const MODES = ['use', 'adapt', 'contribute', 'probe', 'build', 'wait', 'drop'];
export const COVERS = ['yes', 'partly', 'no'];
export const GATES = [
  'harm', 'prohibited', 'affordable-loss', 'access', 'rights', 'hard-part', 'stewardship', 'adopters', 'want',
];
const CONFIDENCE = oneOf(['low', 'medium', 'high'], 'How good and independent the evidence is — not how much was written');
const SOURCE = oneOf(['seen', 'user', 'inferred', 'test'], 'seen = on a page in the research; user = the person said it; inferred = your reasoning; test = only a real-world test can tell');
const FACTORS = arr(obj({
  label: str('Short factor'),
  effect: oneOf(['positive', 'negative', 'neutral']),
  source: SOURCE,
}), 'Three to six factors that drove the call');

export const REPORT = obj({
  title: str('Short name for the idea'),
  headline: str('One-sentence bottom line a busy person could act on'),
  domain: oneOf(DOMAINS),
  mode: obj({
    move: oneOf(MODES, 'The recommended move'),
    target: str('The existing thing to use/adapt/contribute to, if any; else empty'),
    why: str('Two or three sentences'),
  }),
  exists: obj({
    band: oneOf(EXISTS_BANDS),
    confidence: CONFIDENCE,
    rationale: str('Two to four sentences'),
    searched: arr(str(), 'Kinds of places searched'),
    blindSpots: arr(str(), 'Where the search could not see. "Not found" never means "does not exist"'),
  }),
  forSelf: obj({
    band: oneOf(SELF_BANDS, 'Use "depends" when the person gave no answers about what makes it worth it or what they can spend'),
    confidence: CONFIDENCE,
    rationale: str('Two to four sentences'),
    factors: FACTORS,
    movers: arr(obj({
      answer: str('An answer or fact about the person, e.g. "if a weekend is all you have"'),
      shift: oneOf(['up', 'down']),
    }), 'Answers that would move this call, especially when it is "depends"'),
  }),
  market: obj({
    applicable: bool('False unless the person wants others beyond people they know to use it'),
    rung: oneOf(LADDER, 'Highest rung of demand evidence actually seen. Web research cannot reach "commitments" unless a waiting list, pre-orders or similar were seen'),
    confidence: CONFIDENCE,
    rationale: str('Two to four sentences. Empty if not applicable'),
    factors: FACTORS,
  }),
  institution: obj({
    applicable: bool('True for institutional, civic or community needs'),
    need: str('Evidence of the need; empty if not applicable'),
    existing: str('Existing efforts and programs'),
    mandate: str('Who has the mandate or authority'),
    funding: str('Funding routes seen'),
    adopter: str('Who would adopt and run it'),
  }),
  feasibility: obj({
    hardPart: str('The genuinely hard part, in a sentence'),
    shown: oneOf(['yes', 'partly', 'no', 'unknown'], 'Has someone shown the hard part can be done?'),
    effort: str('Rough effort range, e.g. "2-6 weekends"'),
    referenceClass: str('What that range is based on, e.g. "3 similar hobby projects with logs"'),
    upkeep: str('What keeping it alive takes after it exists'),
  }),
  gates: arr(obj({
    gate: oneOf(GATES),
    status: oneOf(['clear', 'check', 'blocked'], 'clear means only "nothing found"'),
    reason: str('One sentence'),
    next: str('Next step to resolve; empty if clear'),
  }), 'Dealbreaker checks that are relevant to this idea. Omit ones that plainly do not apply'),
  flips: arr(str(), 'The two facts most likely to flip the recommendation'),
  riskiestBelief: str('The belief the plan most depends on that is least supported'),
  cheapestTest: obj({
    test: str('Cheapest real-world test of the riskiest belief'),
    stopRule: str('What result would mean stop'),
  }),
  meaning: str('Reflect the person\'s own words about why this matters back to them, in one or two sentences. Never score it. Empty if they said nothing'),
  parts: arr(obj({
    name: str('2-5 words, e.g. "Holds calendar time"'),
    detail: str('One short sentence on what this part has to do'),
  }), 'The 3-7 core parts the idea needs in order to do its job, as the person described it. Used to show what existing things already cover'),
  landscape: arr(obj({
    ...FINDING_FIELDS,
    tier: oneOf(['direct', 'adjacent', 'substitute'], 'direct = same thing; adjacent = overlapping; substitute = different way of doing the same job'),
    covers: arr(oneOf(COVERS), 'One entry per part, in the same order as "parts": does this thing already do that part?'),
  }), 'Deduplicated prior art, most similar first'),
  given: arr(obj({
    url: str('The URL exactly as the person gave it'),
    similarity: int('0-100: how closely it matches the idea as stated'),
    gaps: str('What it does not do that the idea does. Empty string if none'),
    covers: arr(oneOf(COVERS), 'One entry per part, in the same order as "parts"'),
  }), 'One entry per solution the person listed as already known, in the same order. Empty if they listed none'),
  merged: str('One sentence on how raw findings were merged or dropped, with counts'),
  gaps: arr(obj({
    gap: str('An unmet need or under-served angle'),
    evidence: str('What in the research suggests it'),
  }), 'Openings left by what exists'),
  nextSteps: arr(str(), 'Concrete next moves'),
});
