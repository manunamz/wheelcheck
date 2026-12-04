// Dummy scans for the demo: a spread of idea kinds. Every product, site and figure here is invented,
// and every link points at a reserved .example domain.

// Roughly when each one appeared (and, for the dead one, ended).
const SINCE = {
  'Murmur Notes': 2021, Ramble: 2019, TaskTalk: 2023, 'whisper-notes': 2022, 'Plaincal API': 2017,
  'Walkthought (discontinued)': 2020, 'Dictation into a notes app': 2011,
  keyguard: 2018, leakstop: 2020, 'Push protection on code hosts': 2022, 'Vaultline CI': 2016,
  'Recap built into chat apps': 2024, Thready: 2021, Decidr: 2018,
  'Fold-down laundry rack plan': 2013, 'Cragrack wall hanger': 2015, 'Accordion drying racks': 2005,
  'Sill extender shelf': 2019, 'Radiator top shelf': 2008,
  'Spoke & Van': 2014, 'Handy-person marketplaces': 2008,
  'Library of Things at public libraries': 2010, 'Toolshare starter kit': 2012, Lendly: 2017, 'Neighborhood grants': 1998,
  'Piggy Bank Race': 2016, 'Grow Your Money printable': 2020,
};
const UNTIL = { 'Walkthought (discontinued)': 2024 };

// The idea's core parts per scan, and which of them each finding already does (y = yes, p = partly, n = no).
const PARTS = {
  d0a10001: ['Records on walks', 'Transcribes', 'Pulls out tasks', 'Files into your task app', 'Holds calendar time'],
  d0a10002: ['Blocks the commit', 'Detects secrets', 'Plain-language explanation', 'Step-by-step cleanup'],
  d0a10003: ['Reads a long thread', 'Finds decisions', 'Says who decided', 'Lists what is still open', 'Works in the browser'],
  d0a10004: ['Holds ropes', 'Holds harnesses', 'Folds flat', 'Mounts on a wall', 'Lets gear dry'],
  d0a10005: ['Fits radiator covers', 'Clips on, no tools', 'Holds pots safely', 'Keeps plants off the heat'],
  d0a10006: ['Picks up and returns', 'Does the repairs', 'Weekend hours', 'Serves a small town'],
  d0a10007: ['Lends tools', 'Tracks who has what', 'Close to home', 'Funded and staffed'],
  d0a10008: ['Teaches saving', 'Shows compound growth', 'Visible every round', 'Fun for kids'],
};
const COVERS = {
  'Murmur Notes': 'yyypn', Ramble: 'yypnn', TaskTalk: 'pyyyn', 'whisper-notes': 'yynnn', 'Plaincal API': 'nnnny',
  'Walkthought (discontinued)': 'yyypn', 'Dictation into a notes app': 'yynnn',
  keyguard: 'yynn', leakstop: 'yypn', 'Push protection on code hosts': 'pypn', 'Vaultline CI': 'nypp',
  'Recap built into chat apps': 'ypnpy', Thready: 'yypny', Decidr: 'pyyyn',
  'Fold-down laundry rack plan': 'ppyyy', 'Cragrack wall hanger': 'yynyp', 'Accordion drying racks': 'ppyny',
  'Sill extender shelf': 'npyn', 'Radiator top shelf': 'ynpp',
  'Spoke & Van': 'yypn', 'Handy-person marketplaces': 'ppyp',
  'Library of Things at public libraries': 'yypy', 'Toolshare starter kit': 'ppnp', Lendly: 'nynn', 'Neighborhood grants': 'nnny',
  'Piggy Bank Race': 'ynyy', 'Grow Your Money printable': 'yypy',
};
const COVER = { y: 'yes', p: 'partly', n: 'no' };

const F = (name, host, tier, kind, similarity, summary, o = {}) => ({
  name,
  url: host ? `https://${host}/` : '',
  kind,
  status: o.status ?? 'active',
  pricing: o.pricing ?? 'unknown',
  similarity,
  traction: o.traction ?? 'unknown',
  summary,
  gaps: o.gaps ?? '',
  effort: o.effort ?? '',
  death: o.death ?? '',
  license: o.license ?? '',
  since: SINCE[name] ?? 0,
  until: UNTIL[name] ?? 0,
  seen: o.seen ?? 'page',
  tier,
  a: o.a ?? 0, // which researcher found it
});
const fx = (label, effect, source = 'seen') => ({ label, effect: { '+': 'positive', '-': 'negative', '~': 'neutral' }[effect], source });
const gate = (g, status, reason, next = '') => ({ gate: g, status, reason, next });
const DAY = 86400000;

function scan(d) {
  const now = Date.parse('2026-12-03T10:00:00Z');
  const createdAt = now - d.daysAgo * DAY;
  const strip = ({ tier, a, ...f }) => f;
  const research = d.angles.map((angle, i) => ({
    angle: angle.name,
    findings: d.landscape.filter((f) => f.a === i).map(strip),
    observations: angle.observations,
    queries: angle.queries,
    blindSpots: angle.blindSpots ?? [],
  }));
  const landscape = d.landscape
    .map(({ a, ...f }) => ({ ...f, covers: [...(COVERS[f.name] ?? '')].map((c) => COVER[c]), opened: f.seen === 'page' ? 'page' : 'none', link: f.url ? 'ok' : 'none' }))
    .sort((x, y) => y.similarity - x.similarity);
  return {
    id: d.id,
    idea: d.idea,
    domain: d.kind ?? 'auto',
    depth: 'quick',
    intake: d.intake ?? {},
    maxUsd: 8,
    engine: 'cli',
    status: 'done',
    createdAt,
    finishedAt: createdAt + 4.6 * 60000,
    costUsd: d.cost,
    events: [],
    plan: {
      title: d.report.title,
      restatement: d.restatement,
      domain: d.report.domain,
      keywords: d.keywords,
      flags: { regulated: false, sensitiveData: false, harm: false, ...d.flags },
      angles: d.angles.map(({ name, focus, where }) => ({ name, focus, where })),
    },
    research,
    report: {
      meaning: '',
      flips: [],
      gaps: [],
      ...d.report,
      exists: { searched: [], blindSpots: [], ...d.report.exists },
      market: { applicable: false, rung: 'none-seen', confidence: 'low', rationale: '', factors: [], ...d.report.market },
      institution: { applicable: false, need: '', existing: '', mandate: '', funding: '', adopter: '', ...d.report.institution },
      parts: (PARTS[d.id] ?? []).map((name) => ({ name, detail: '' })),
      landscape,
    },
    ...(d.decision ? { decision: d.decision } : {}),
    ...(d.followUp ? { followUp: d.followUp } : {}),
  };
}

const ai = scan({
  id: 'd0a10001',
  daysAgo: 0,
  idea: 'A voice-memo app for walks: I ramble into my phone, and an AI turns it into a tidy to-do list and holds time on my calendar for the big items.',
  kind: 'auto',
  intake: { worth: ['use', 'learn'], hours: 'month', money: 'under100', audience: 'self', context: 'Web developer; have built small apps with LLM APIs.' },
  cost: 2.97,
  restatement: 'A phone app that records spoken notes on the move and uses a language model to extract tasks and propose calendar blocks for the larger ones.',
  keywords: ['voice to task', 'AI voice notes', 'speech to to-do', 'walking memo', 'audio journaling', 'voice capture GTD'],
  angles: [
    { name: 'AI voice-note apps', focus: 'Apps that transcribe voice notes and summarize or extract actions.', where: ['app stores', 'Product Hunt', 'tech reviews'],
      queries: ['AI voice notes to do list app', 'voice memo transcribe extract tasks', 'speak notes app summarize action items', 'voice journaling app calendar'],
      observations: ['Transcription plus summary is now a standard feature; task extraction is common, calendar holds are rare.', 'Reviews complain that extracted tasks are vague and duplicated across notes.'] },
    { name: 'Build path: open source and APIs', focus: 'Open-source recorders, speech-to-text models and task/calendar APIs to assemble it yourself.', where: ['GitHub', 'model hubs', 'developer forums'],
      queries: ['open source voice notes whisper app', 'local speech to text mobile', 'calendar API create tentative event', 'shortcut record transcribe todo'],
      observations: ['On-device speech-to-text is good enough for notes; the hard part is turning rambles into well-formed tasks.', 'Several project logs report a working prototype in two to four weekends.'],
      blindSpots: ['Private shortcuts and personal scripts rarely get published.'] },
    { name: 'Workarounds people use', focus: 'How people do this today without a dedicated app.', where: ['Reddit', 'productivity blogs', 'forums'],
      queries: ['how do you capture ideas while walking', 'voice memo to todoist workflow', 'dictate tasks while running'],
      observations: ['The common workaround is phone dictation into a notes app, then a weekly manual cleanup.', 'People who walk to think say capture is easy; triage afterwards is the chore.'] },
  ],
  landscape: [
    F('Murmur Notes', 'murmur-notes.example', 'direct', 'product', 82, 'Records walks, transcribes, and pulls out action items into a checklist.', { pricing: '$8/mo', traction: '40k ratings', gaps: 'No calendar holds; tasks stay inside the app.', a: 0 }),
    F('Ramble', 'ramble-app.example', 'direct', 'product', 74, 'Voice journal that summarizes each entry and suggests to-dos.', { pricing: 'free; $5/mo pro', traction: '12k ratings', gaps: 'Suggestions only; nothing reaches your task app or calendar.', a: 0 }),
    F('TaskTalk', 'tasktalk.example', 'direct', 'product', 70, 'Dictate tasks to an assistant that files them into your to-do app.', { pricing: '$6/mo', gaps: 'Expects one task per sentence; long rambles confuse it.', a: 0 }),
    F('whisper-notes', 'code.example/whisper-notes', 'adjacent', 'open-source', 58, 'Open-source recorder with on-device transcription and markdown export.', { pricing: 'free, MIT', license: 'MIT', traction: '2.1k stars', gaps: 'No task extraction.', effort: 'Author built v1 over three weekends.', a: 1 }),
    F('Plaincal API', 'plaincal.example', 'adjacent', 'service', 40, 'Calendar API that can create tentative "hold" events across providers.', { pricing: 'free tier', a: 1 }),
    F('Walkthought (discontinued)', 'walkthought.example', 'direct', 'product', 66, 'Voice-to-task app for runners and walkers.', { status: 'dead', death: 'Founders said transcription costs outran subscriptions in 2024.', a: 0, seen: 'snippet' }),
    F('Dictation into a notes app', '', 'substitute', 'diy', 45, 'Built-in phone dictation into notes, cleaned up by hand each week.', { pricing: 'free', a: 2, seen: 'snippet' }),
  ],
  report: {
    title: 'Walk-and-talk voice to tasks',
    headline: 'Mostly exists: Murmur Notes already turns walks into tasks. What nobody does well is holding calendar time, and that is a small, fun build on top of a recorder you already have.',
    domain: 'software',
    mode: { move: 'adapt', target: 'whisper-notes (open source) + a calendar API', why: 'Capture and transcription are solved and cheap. The part you care about, rambles becoming real tasks with time held for the big ones, is thin everywhere. Since you want to use it and learn, adapting an open-source recorder and adding the extraction and calendar step is the best value for a month of evenings.' },
    exists: { band: 'mostly', confidence: 'high', rationale: 'Three active apps transcribe and extract tasks; one died on costs. None hold calendar time.', searched: ['app stores', 'Product Hunt', 'GitHub', 'Reddit'], blindSpots: ['Private shortcuts and personal scripts'] },
    forSelf: { band: 'lean-yes', confidence: 'medium', rationale: 'You want to use it and learn from it, you know LLM APIs, and a month of evenings fits the effort others reported. Buying Murmur Notes gets 80% for $8/mo but none of the learning.',
      factors: [fx('You know the LLM APIs', '+', 'user'), fx('Open-source recorder to start from', '+'), fx('Murmur Notes covers capture well', '-'), fx('Task quality is the hard part', '~', 'inferred')],
      movers: [{ answer: 'If you only want it to work, not to learn', shift: 'down' }, { answer: 'If you already live in one calendar', shift: 'up' }] },
    gates: [
      gate('access', 'check', 'Recording others nearby can need consent in some places.', 'Keep it to your own voice; avoid recording conversations.'),
      gate('affordable-loss', 'clear', 'Worst case is about $20/mo of API calls and some evenings.'),
      gate('want', 'clear', 'You said you want the making, and nothing obtainable holds calendar time.'),
    ],
    feasibility: { hardPart: 'Turning a five-minute ramble into a few well-formed tasks without duplicates.', shown: 'partly', effort: '2–4 weekends to a usable version', referenceClass: '3 project logs for similar voice-to-task prototypes', upkeep: 'Prompt tweaks as you notice bad tasks; API keys and costs.' },
    flips: ['If Murmur Notes adds calendar holds, use it.', 'If task extraction is poor after a week of your own rambles, stop.'],
    riskiestBelief: 'An LLM can turn your rambles into tasks you would actually keep.',
    cheapestTest: { test: 'Record five real walks, paste the transcripts into a chat model with one prompt, and count how many suggested tasks you would keep.', stopRule: 'Fewer than half kept after two prompt revisions.' },
    meaning: 'You want your walks to stay thinking time, without the chore of cleaning up afterwards.',
    merged: 'Merged 19 raw findings from 3 researchers into 7; dropped 6 general dictation apps.',
    gaps: [{ gap: 'Calendar holds for big tasks', evidence: 'No app found does it; two reviews ask for it.' }, { gap: 'Merging tasks across many notes', evidence: 'Reviews complain about duplicates.' }],
    nextSteps: ['Run the five-walk test this week.', 'Fork whisper-notes and add the extraction step.', 'Add tentative holds through a calendar API last.'],
  },
});

const secrets = scan({
  id: 'd0a10002',
  daysAgo: 1,
  idea: 'A git hook that blocks commits containing secrets and explains, in plain language, how to remove them properly.',
  intake: { worth: ['use'], hours: 'weekend', audience: 'free' },
  cost: 2.71,
  restatement: 'A pre-commit hook that detects credentials in staged changes, refuses the commit, and gives clear step-by-step remediation.',
  keywords: ['secret scanning', 'pre-commit hook', 'credential leak', 'API key detection'],
  angles: [
    { name: 'Open-source scanners', focus: 'Existing secret scanners and hooks.', where: ['GitHub', 'package registries'], queries: ['pre-commit secret scanner', 'git hook detect api keys', 'secret scanning cli open source'], observations: ['Mature tools exist with thousands of detection rules.'] },
    { name: 'Hosted and platform features', focus: 'Built-in protection on code hosts and CI.', where: ['code host docs', 'CI marketplaces'], queries: ['push protection secrets', 'ci secret scanning'], observations: ['Major code hosts block pushes with known key formats for free on public repos.'] },
    { name: 'Developer complaints', focus: 'What people dislike about current tools.', where: ['forums', 'issue trackers'], queries: ['secret scanner false positives annoying', 'how to remove secret from git history'], observations: ['The top complaint is confusing output when a commit is blocked.'] },
  ],
  landscape: [
    F('keyguard', 'code.example/keyguard', 'direct', 'open-source', 92, 'Pre-commit secret scanner with 800+ rules and a baseline file.', { pricing: 'free, Apache-2.0', license: 'Apache-2.0', traction: '14k stars', gaps: 'Terse output; remediation is a link to docs.', a: 0 }),
    F('leakstop', 'code.example/leakstop', 'direct', 'open-source', 88, 'Fast scanner for staged files and history, with a hook installer.', { pricing: 'free, MIT', traction: '6k stars', a: 0 }),
    F('Push protection on code hosts', 'githost.example/docs/push-protection', 'substitute', 'service', 70, 'Blocks pushes containing known key formats.', { pricing: 'free for public repos', gaps: 'Runs at push, not commit; less helpful messages.', a: 1 }),
    F('Vaultline CI', 'vaultline.example', 'adjacent', 'product', 55, 'Paid CI step that scans and opens fix tickets.', { pricing: '$20/seat/mo', a: 1, seen: 'snippet' }),
  ],
  report: {
    title: 'Plain-language secret-blocking git hook',
    headline: 'Thoroughly exists: keyguard and leakstop do the blocking. The plain-language explanation is the only gap, and it is best contributed upstream.',
    domain: 'software',
    mode: { move: 'contribute', target: 'keyguard', why: 'Detection is solved and well maintained. A friendlier explanation when a commit is blocked is a small, welcome contribution that reaches thousands of people, instead of a new tool nobody installs.' },
    exists: { band: 'thoroughly', confidence: 'high', rationale: 'Two mature open-source scanners with hooks, plus free platform push protection.', searched: ['GitHub', 'registries', 'code host docs'] },
    forSelf: { band: 'lean-no', confidence: 'medium', rationale: 'You want to use it; keyguard installs in a minute. Building a new scanner would be a weekend of re-implementing rules.', factors: [fx('Mature free tools', '-'), fx('Output is confusing', '+')], movers: [{ answer: 'If you want to learn how scanners work', shift: 'up' }] },
    market: { applicable: true, rung: 'complaints', confidence: 'medium', rationale: 'Clear complaints about unhelpful output, but free incumbents make a new tool hard to justify.', factors: [fx('Free incumbents', '-'), fx('Complaints about output', '+')] },
    gates: [gate('stewardship', 'check', 'A security tool people rely on needs rules kept current.', 'Contribute instead of owning rule upkeep.')],
    feasibility: { hardPart: 'Keeping detection rules current with few false positives.', shown: 'yes', effort: 'A weekend for a good contribution', referenceClass: 'merged pull requests of similar size', upkeep: 'None if upstreamed.' },
    riskiestBelief: 'Maintainers want friendlier blocked-commit messages.',
    cheapestTest: { test: 'Open an issue on keyguard proposing the explanation format, with one mock-up.', stopRule: 'Maintainers decline the direction.' },
    merged: 'Merged 11 raw findings from 3 researchers into 4.',
    gaps: [{ gap: 'Step-by-step remediation when blocked', evidence: 'Top complaint in issue trackers.' }],
    nextSteps: ['Install keyguard today.', 'Open the issue with a mock-up.'],
  },
  decision: 'contribute',
});

const threads = scan({
  id: 'd0a10003',
  daysAgo: 3,
  idea: 'A browser extension that turns a long chat thread into a short decision log: what was decided, by whom, and what is still open.',
  intake: { worth: ['use', 'income'], hours: 'month', audience: 'customers' },
  cost: 3.41,
  restatement: 'A browser extension that summarizes team chat threads into a structured decision record.',
  keywords: ['thread summary', 'decision log', 'meeting notes from chat', 'chat summarizer'],
  angles: [
    { name: 'Chat summarizers', focus: 'Tools that summarize chat threads.', where: ['extension stores', 'Product Hunt'], queries: ['summarize chat thread extension', 'decision log from chat'], observations: ['Generic summaries are everywhere; structured decisions are rare.'] },
    { name: 'Built-in features', focus: 'Summaries built into chat platforms.', where: ['platform docs'], queries: ['chat platform AI recap'], observations: ['Big chat platforms now include thread recaps in paid tiers.'] },
    { name: 'Commitment signals', focus: 'Evidence teams pay for decision tracking.', where: ['pricing pages', 'job boards'], queries: ['decision log tool pricing', 'decision register software'], observations: ['A few decision-register tools charge $6–10 per user.'] },
  ],
  landscape: [
    F('Recap built into chat apps', 'chatco.example/recap', 'substitute', 'service', 72, 'Paid-tier AI recap of threads and channels.', { pricing: 'included in paid tiers', gaps: 'Prose summary; no decision/owner/open structure.', a: 1 }),
    F('Thready', 'thready.example', 'direct', 'product', 68, 'Extension that summarizes any thread in one click.', { pricing: '$4/mo', traction: '3k users', a: 0 }),
    F('Decidr', 'decidr.example', 'adjacent', 'product', 60, 'Team decision register with templates.', { pricing: '$8/user/mo', gaps: 'Manual entry.', a: 2 }),
  ],
  report: {
    title: 'Chat thread to decision log',
    headline: 'Partly exists: summaries are everywhere, structured decisions are not. Probe whether teams would pay before building.',
    domain: 'software',
    mode: { move: 'probe', target: '', why: 'The gap is real but narrow, and platforms are adding recaps. Test willingness to pay with a manual version first.' },
    exists: { band: 'partly', confidence: 'medium', rationale: 'Thread summaries exist; decision structure (who, what, open) does not.' },
    forSelf: { band: 'depends', confidence: 'low', rationale: 'Worth it if the income path holds; for your own use a prompt does most of it.', factors: [fx('Prompt gets you most of the way', '-', 'inferred')], movers: [{ answer: 'If three teams pre-pay', shift: 'up' }, { answer: 'If your own team would not use it', shift: 'down' }] },
    market: { applicable: true, rung: 'paying-for-substitutes', confidence: 'medium', rationale: 'Teams pay for decision registers and for recaps, but not yet for this combination.', factors: [fx('People pay for registers', '+'), fx('Platforms bundling recaps', '-')] },
    gates: [gate('access', 'check', 'Reading workplace chats raises data-handling questions for buyers.', 'Process in the browser; store nothing server-side.')],
    feasibility: { hardPart: 'Reliably spotting what was decided versus discussed.', shown: 'partly', effort: '3–5 weekends', referenceClass: '2 similar extensions', upkeep: 'Chat sites change their markup.' },
    riskiestBelief: 'Teams will pay for decisions, not summaries.',
    cheapestTest: { test: 'Hand-write decision logs for three teams for two weeks.', stopRule: 'No team asks to keep them.' },
    merged: 'Merged 9 raw findings into 3.',
    nextSteps: ['Find three teams for the manual test.'],
  },
});

const rack = scan({
  id: 'd0a10004',
  daysAgo: 5,
  idea: 'A wall-mounted rack for drying climbing ropes and harnesses that folds flat against the wall when not in use.',
  intake: { worth: ['use', 'enjoy'], hours: 'weekend', money: 'under100', audience: 'self', context: 'Basic woodworking; renting an apartment.' },
  cost: 3.36,
  restatement: 'A fold-flat wall rack sized and shaped for climbing gear.',
  keywords: ['fold-down drying rack', 'climbing gear storage', 'rope drying'],
  flags: { harm: false },
  angles: [
    { name: 'Build path: plans', focus: 'Free plans and project logs.', where: ['maker sites', 'woodworking blogs'], queries: ['fold down drying rack plans', 'wall drying rack DIY'], observations: ['Fold-down laundry rack plans are common and quick.'] },
    { name: 'Can I just buy it', focus: 'Commercial racks.', where: ['shops', 'climbing gear stores'], queries: ['climbing gear rack wall', 'rope hanger wall mount'], observations: ['Gear racks exist, but none fold flat.'] },
    { name: 'Permission and safety', focus: 'Short hazard check for a private one-off.', where: ['recall databases', 'renter guides'], queries: ['wall rack fell recall', 'renter drilling rules'], observations: ['Failures are usually anchors pulling out.'] },
  ],
  landscape: [
    F('Fold-down laundry rack plan', 'makerplans.example/fold-down-rack', 'adjacent', 'diy', 70, 'Free plan for a fold-flat wall rack with dowels.', { pricing: 'free plan', effort: '4–6 hours', a: 0 }),
    F('Cragrack wall hanger', 'cragrack.example', 'adjacent', 'product', 55, 'Wall hanger for ropes and harnesses.', { pricing: '$45', gaps: 'Does not fold.', a: 1 }),
    F('Accordion drying racks', 'homegoods.example/racks', 'substitute', 'product', 50, 'Cheap fold-out laundry racks.', { pricing: '$25–60', gaps: 'Thin bars kink ropes.', a: 1, seen: 'snippet' }),
  ],
  report: {
    title: 'Fold-flat climbing gear rack',
    headline: 'Partly exists: adapt a free fold-down laundry rack plan with thick bars for rope; check your lease first.',
    domain: 'physical',
    mode: { move: 'adapt', target: 'Fold-down laundry rack plan', why: 'The folding mechanism is solved; the climbing-specific parts are yours to design, and you said you would enjoy the making.' },
    exists: { band: 'partly', confidence: 'medium', rationale: 'Folding racks and gear hangers exist separately; nothing combines them.' },
    forSelf: { band: 'yes', confidence: 'medium', rationale: 'A weekend, under $100, and you want to make it.', factors: [fx('Free plan to adapt', '+'), fx('Renting limits drilling', '-', 'user')], movers: [{ answer: 'If the lease bans drilling', shift: 'down' }] },
    gates: [gate('access', 'check', 'Leases often limit holes in walls.', 'Read the lease; ask the landlord.'), gate('harm', 'check', 'Racks fail when anchors pull out.', 'Screw into studs.')],
    feasibility: { hardPart: 'Anchoring a hinged load to a rental wall.', shown: 'yes', effort: 'One weekend', referenceClass: '3 build logs', upkeep: 'None.' },
    riskiestBelief: 'You can anchor into studs where you want it.',
    cheapestTest: { test: 'Run a stud finder and read the lease clause.', stopRule: 'No studs and no permission: build a freestanding frame instead.' },
    merged: 'Merged 14 raw findings into 3.',
    nextSteps: ['Check studs and lease.', 'Buy dowels and hinges.'],
  },
  decision: 'adapt',
});

const radiator = scan({
  id: 'd0a10005',
  daysAgo: 8,
  idea: 'A clip-on shelf that turns the top of an apartment radiator cover into a sunny ledge for plants.',
  intake: { worth: ['enjoy', 'income'], hours: 'month', money: 'under1k', audience: 'customers' },
  cost: 3.88,
  restatement: 'A tool-free shelf that clips onto radiator covers to hold plants by a window.',
  keywords: ['radiator shelf', 'window plant ledge', 'clip-on shelf'],
  flags: { harm: true },
  angles: [
    { name: 'Products', focus: 'Radiator shelves and window ledges.', where: ['shops', 'craft marketplaces'], queries: ['radiator shelf clip on', 'window sill extender plants'], observations: ['Radiator shelves are sold, but screw-mounted.'] },
    { name: 'Permission and safety', focus: 'Heat and load safety for a product sold to others.', where: ['standards bodies', 'recall databases'], queries: ['radiator shelf heat plants damage', 'product liability shelves'], observations: ['Heat dries soil and cracks some pots; covers can be hot.'] },
    { name: 'Commitment signals', focus: 'Evidence people pay for window plant space.', where: ['craft marketplaces', 'forums'], queries: ['window sill extender reviews', 'plant shelf sold out'], observations: ['Sill extenders sell steadily on craft marketplaces.'] },
  ],
  landscape: [
    F('Sill extender shelf', 'craftmarket.example/sill-extender', 'adjacent', 'product', 48, 'Clamp-on shelf that widens a window sill.', { pricing: '$35', traction: '1.2k sales', a: 2 }),
    F('Radiator top shelf', 'homegoods.example/radiator-shelf', 'adjacent', 'product', 42, 'Screw-on shelf for radiator covers.', { pricing: '$29', gaps: 'Needs drilling.', a: 0 }),
  ],
  report: {
    title: 'Clip-on radiator plant ledge',
    headline: 'Only traces exist, and sill extenders sell steadily, but heat is a real risk to plants. Prototype one and measure the surface temperature first.',
    domain: 'physical',
    mode: { move: 'build', target: '', why: 'Nothing clips on without tools, and adjacent products sell. Heat is the risk to test first.' },
    exists: { band: 'traces', confidence: 'medium', rationale: 'Screw-on radiator shelves and clamp-on sill extenders exist; nothing tool-free for radiator covers.' },
    forSelf: { band: 'lean-yes', confidence: 'low', rationale: 'You would enjoy it; income is plausible but unproven.', factors: [fx('Adjacent products sell', '+'), fx('Heat may hurt plants', '-')], movers: [] },
    market: { applicable: true, rung: 'paying-for-substitutes', confidence: 'medium', rationale: 'People pay for sill extenders; radiator-specific demand unproven.', factors: [fx('Sill extenders sell', '+')] },
    gates: [gate('harm', 'check', 'Radiator covers get hot; heat can damage plants and pots.', 'Measure surface temperature through a winter week.'), gate('prohibited', 'clear', 'No rules found for selling simple shelves.')],
    feasibility: { hardPart: 'A clip that fits many cover shapes.', shown: 'partly', effort: '1–2 months to a sellable design', referenceClass: '2 maker logs of clamp shelves', upkeep: 'Customer questions about fit.' },
    riskiestBelief: 'Plants survive above a working radiator.',
    cheapestTest: { test: 'Put a thermometer and one pot on your radiator cover for a week.', stopRule: 'Soil above 30°C most days.' },
    merged: 'Merged 7 raw findings into 2.',
    nextSteps: ['Run the heat test.', 'Sketch three clip shapes.'],
  },
});

const bikes = scan({
  id: 'd0a10006',
  daysAgo: 11,
  idea: 'A weekend pickup-and-return bike repair service for a small town without a bike shop.',
  intake: { worth: ['income', 'public'], hours: 'more', money: 'under1k', audience: 'customers', place: 'a small town' },
  cost: 3.12,
  kind: 'service',
  restatement: 'A mobile bike repair service that collects bikes on weekends and returns them fixed.',
  keywords: ['mobile bike repair', 'bike pickup service', 'bike mechanic house call'],
  angles: [
    { name: 'Providers', focus: 'Mobile bike mechanics and franchises.', where: ['service marketplaces', 'franchise directories'], queries: ['mobile bike repair franchise', 'bike mechanic comes to you'], observations: ['Mobile repair franchises exist in cities, not small towns.'] },
    { name: 'Commitment signals', focus: 'Evidence people pay for convenience repairs.', where: ['reviews', 'community boards'], queries: ['bike repair pickup reviews', 'no bike shop town'], observations: ['Small-town forums ask where to get bikes fixed every spring.'] },
    { name: 'Permission and safety', focus: 'Licensing and insurance for a home-based repair service.', where: ['local business guides'], queries: ['home business license repair service', 'bike mechanic liability insurance'], observations: ['A business license and liability insurance are typical.'] },
  ],
  landscape: [
    F('Spoke & Van', 'spokevan.example', 'direct', 'service', 76, 'Franchise of mobile bike mechanics in vans.', { pricing: '$60 call-out + parts', traction: '40 cities', gaps: 'Cities only.', a: 0 }),
    F('Handy-person marketplaces', 'gigs.example', 'substitute', 'service', 45, 'General repair gigs, some with bike skills.', { pricing: 'varies', a: 0, seen: 'snippet' }),
  ],
  report: {
    title: 'Weekend bike pickup repair',
    headline: 'Exists in cities, not in small towns. Probe demand with a spring weekend before buying tools and insurance.',
    domain: 'service',
    mode: { move: 'probe', target: '', why: 'Seasonal demand shows up on local boards; test one weekend first.' },
    exists: { band: 'partly', confidence: 'medium', rationale: 'Mobile repair exists in cities; none found in towns this size.', blindSpots: ['Local word-of-mouth mechanics are invisible to web search'] },
    forSelf: { band: 'depends', confidence: 'low', rationale: 'Depends on how many weekends you want to give it.', factors: [fx('Public good for the town', '+', 'user')], movers: [{ answer: 'If ten people book the first weekend', shift: 'up' }] },
    market: { applicable: true, rung: 'workarounds', confidence: 'low', rationale: 'People drive to the next town; demand is seasonal.', factors: [fx('Spring demand on local boards', '+'), fx('Seasonal', '-')] },
    gates: [gate('prohibited', 'check', 'A business license is likely needed.', 'Check the town clerk.'), gate('affordable-loss', 'clear', 'Tools and insurance fit under $1k.')],
    feasibility: { hardPart: 'Turning bikes around in one weekend.', shown: 'yes', effort: 'A few weekends to set up', referenceClass: 'franchise onboarding guides', upkeep: 'Every weekend in season.' },
    riskiestBelief: 'Enough people will book to make weekends worthwhile.',
    cheapestTest: { test: 'Post a spring tune-up weekend on the town board.', stopRule: 'Fewer than five bookings.' },
    merged: 'Merged 8 raw findings into 2.',
    nextSteps: ['Post the tune-up weekend.'],
  },
});

const tools = scan({
  id: 'd0a10007',
  daysAgo: 16,
  idea: 'A tool-lending library for our neighborhood, so people can borrow a drill or a ladder instead of buying one.',
  intake: { worth: ['public', 'someone'], hours: 'more', audience: 'org' },
  cost: 3.55,
  kind: 'institutional',
  restatement: 'A community tool library run by and for neighbors.',
  keywords: ['tool library', 'library of things', 'community sharing'],
  angles: [
    { name: 'Existing tool libraries', focus: 'Tool libraries and libraries of things.', where: ['directories', 'public libraries'], queries: ['tool library near me directory', 'library of things public library'], observations: ['Hundreds of tool libraries exist; many run inside public libraries.'] },
    { name: 'Software and kits', focus: 'Lending software and starter kits.', where: ['software sites', 'guides'], queries: ['tool library software', 'how to start a tool library'], observations: ['Off-the-shelf lending software and free start-up guides exist.'] },
    { name: 'Need and incumbent efforts', focus: 'Local programs, mandate, funding, adopters.', where: ['city sites', 'grant databases'], queries: ['neighborhood grant sharing program', 'public library library of things funding'], observations: ['Small neighborhood grants often fund start-up inventory.'] },
  ],
  landscape: [
    F('Library of Things at public libraries', 'publiclibrary.example/things', 'direct', 'program', 85, 'Public libraries lending tools, sewing machines and more.', { pricing: 'free with a library card', traction: 'many cities', a: 0 }),
    F('Toolshare starter kit', 'toolshare.example/start', 'adjacent', 'community', 70, 'Free guide and templates for starting a tool library.', { pricing: 'free', a: 1 }),
    F('Lendly', 'lendly.example', 'adjacent', 'product', 60, 'Lending software for libraries of things.', { pricing: '$25/mo', a: 1 }),
    F('Neighborhood grants', 'citygrants.example', 'adjacent', 'program', 40, 'Small grants for community projects.', { pricing: 'up to $5k', a: 2 }),
  ],
  report: {
    title: 'Neighborhood tool library',
    headline: 'Mostly exists as a model: start-up guides, software and grants are ready. Ask your public library first; join or seed theirs.',
    domain: 'institutional',
    mode: { move: 'contribute', target: 'your public library’s Library of Things', why: 'The model is proven and libraries already have space, insurance and lending systems. Contributing saves you from carrying it alone.' },
    exists: { band: 'mostly', confidence: 'high', rationale: 'A proven, widespread model with guides, software and funding routes.' },
    forSelf: { band: 'lean-yes', confidence: 'medium', rationale: 'You want public good and to help others; contributing gets there faster.', factors: [fx('Proven model', '+'), fx('Long-term upkeep', '-', 'inferred')], movers: [{ answer: 'If the library says no', shift: 'down' }] },
    institution: { applicable: true, need: 'Neighbors buying tools they use once a year.', existing: 'Library of Things programs in many public libraries.', mandate: 'Public libraries; neighborhood associations.', funding: 'Small neighborhood grants up to $5k.', adopter: 'The public library or a neighborhood association.' },
    gates: [gate('stewardship', 'check', 'Someone has to run lending and repairs for years.', 'Find an adopter before collecting tools.'), gate('adopters', 'check', 'Unknown whether your library wants it.', 'Ask the branch manager.')],
    feasibility: { hardPart: 'Volunteer upkeep over years.', shown: 'yes', effort: 'A few months to launch', referenceClass: 'start-up guides and case studies', upkeep: 'Weekly opening hours; repairs.' },
    riskiestBelief: 'The public library will host it.',
    cheapestTest: { test: 'Email the branch manager with the starter kit.', stopRule: 'No interest and no other host.' },
    merged: 'Merged 12 raw findings into 4.',
    nextSteps: ['Email the branch.', 'Survey neighbors on the top ten tools.'],
  },
});

const game = scan({
  id: 'd0a10008',
  daysAgo: 22,
  idea: 'A board game that teaches kids compound interest by letting savings visibly grow each round.',
  intake: { worth: ['someone', 'enjoy'], hours: 'month', audience: 'known' },
  cost: 2.88,
  restatement: 'A family board game where saving grows by compound interest, made visible.',
  keywords: ['money board game kids', 'compound interest game', 'financial literacy game'],
  angles: [
    { name: 'Games on shelves', focus: 'Money and saving board games for kids.', where: ['toy shops', 'board game databases'], queries: ['board game teaches saving kids', 'compound interest game'], observations: ['Many money games exist; few show compounding clearly.'] },
    { name: 'Classroom resources', focus: 'Free lessons and printables.', where: ['teacher resource sites'], queries: ['compound interest activity kids printable'], observations: ['Free printable activities exist for classrooms.'] },
    { name: 'Build path', focus: 'Print-and-play and prototyping.', where: ['maker forums'], queries: ['print and play prototype board game'], observations: ['Print-and-play prototypes are a weekend of work.'] },
  ],
  landscape: [
    F('Piggy Bank Race', 'toyshop.example/piggy-race', 'direct', 'product', 72, 'Saving game where coins earn bonus coins each round.', { pricing: '$24', traction: '900 reviews', gaps: 'Simple interest, not compounding.', a: 0 }),
    F('Grow Your Money printable', 'teacherhub.example/grow-money', 'adjacent', 'community', 60, 'Free classroom activity on compounding.', { pricing: 'free', a: 1 }),
  ],
  report: {
    title: 'Compound-interest board game',
    headline: 'Mostly exists as money games; making one for your own kids is a fun weekend with a free printable as the base.',
    domain: 'physical',
    mode: { move: 'adapt', target: 'Grow Your Money printable', why: 'For your own family, a print-and-play adaptation is quick and personal.' },
    exists: { band: 'mostly', confidence: 'medium', rationale: 'Money games and printables exist; compounding is rarely visible.' },
    forSelf: { band: 'yes', confidence: 'medium', rationale: 'You want to make it for someone and enjoy it.', factors: [fx('Free printable to adapt', '+')], movers: [] },
    gates: [gate('want', 'clear', 'You want the making; a bought game would miss the point.')],
    feasibility: { hardPart: 'Making growth visible without slow arithmetic.', shown: 'partly', effort: '1–2 weekends', referenceClass: 'print-and-play logs', upkeep: 'None.' },
    riskiestBelief: 'Kids will play it twice.',
    cheapestTest: { test: 'Play a paper version once.', stopRule: 'They ask to stop mid-game.' },
    merged: 'Merged 6 raw findings into 2.',
    nextSteps: ['Sketch the board.'],
  },
  followUp: 'yes',
});

export const live = ai; // recorded running in the demo
export const seeded = [secrets, threads, rack, radiator, bikes, tools, game];
