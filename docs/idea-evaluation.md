# What to ask of a new idea before making it

Research for wheelcheck (then called prior, later exist?), 2026-11-22. Section 4 was implemented on 2026-12-01; see the README.

## Short version

- prior answers "does it exist?" well and "is it worth it?" thinly. Most of what decides the second question is not on the web. It is in the person, or only learnable by trying.
- Every question in the catalog below gets one of three answer routes: **web**, **ask**, or **test**. The route matters more than the dimension: a web agent answering an ask or test question is guessing.
- Ask three short questions up front. Add one researcher, a gatekeeper check, only when the idea triggers it. Replace false-precision numbers with bands, evidence strength, and "what would change this".
- Keep dealbreakers (safety, law, harm, rights, an unaffordable loss) out of the scores. They must not be averaged away.

### How to read the sourcing

- **[O]**: I opened the page. Most were read through a fetch tool that returns a model-written summary, so wording is paraphrased and figures should be checked before being quoted elsewhere. Two PDFs (Doshi, affordable loss) were read as extracted text, first 8 pages or less.
- **[S]**: seen only in search-result snippets or a search tool's summary. Weaker.
- **[I]**: my inference or design judgment. Anything uncited is [I].
- Catalog questions are my synthesis and wording; the frameworks credited suggested them.

## 1. What the frameworks give, and where they are weak

| Framework | Contributes | Weakness or limit |
|---|---|---|
| Cagan's four risks | Value, usability, feasibility, business viability [O](https://www.svpg.com/four-big-risks/) | Written for product teams. The sourced page says customers or users; a maker with one user fits only in part [I] |
| Desirability / feasibility / viability | Wanted? Workable? Sustainable? [O](https://www.ideou.com/blogs/inspiration/how-to-prototype-a-new-business) | "Viable" is framed there as business. Personal viability is energy and upkeep [I] |
| Heilmeier | What, how done today, what is new, who cares, risks, cost, time, mid-term and final exams [O](https://www.darpa.mil/about/heilmeier-catechism) | The most universal set I found [I]. Built to evaluate proposed research; no upkeep or motivation question |
| TELOS | Technical, economic, legal, operational or organizational, schedule; sources disagree on the O [S](https://mindtools.com/afr89t8/how-to-do-a-telos-feasability-study) | I found no origin or validation. A checklist |
| Lean Canvas | Segments, problem, alternatives, value, channels, cost, revenue, metrics, advantage, early adopters [O](https://leanspark.ai/leancanvas) | Assumes customers and revenue |
| Testing as a scientist | Four randomized trials, 759 firms: more idea termination, and a few pivots rather than none or many [O](https://www.insead.edu/faculty-research/publications/journal-articles/a-scientific-approach-entrepreneurial-decision-0) | Best evidence here. One author group; the page I read gave no performance result |
| Jobs-to-be-done | The job, and importance against satisfaction for each outcome [O](https://strategyn.com/jobs-to-be-done/) | Vendor page; its method surveys a statistically valid population, which web research is not |
| The Mom Test | Ask about past specifics, not opinions about your idea [S](https://www.goodreads.com/work/quotes/26235307) | Book not read. Related evidence: stated willingness to pay exceeds real by about 21% on average, 77 studies [S](https://link.springer.com/article/10.1007/s11747-019-00666-6) |
| Sean Ellis survey | "Very disappointed" at 40% or more | Needs existing users, so unusable pre-build. Ellis called the threshold "a bit arbitrary", per a critic [O](https://justinjackson.ca/product-market-fit-survey) |
| NSF I-Corps | Customer discovery, then go / no-go | The I-Corps@NCATS pilot evaluation is self-reported; I saw no control arm [O](https://pmc.ncbi.nlm.nih.gov/articles/PMC8057475) |
| Technology readiness | How mature, and how was it demonstrated? [O](https://www.gao.gov/products/gao-20-48g) | The [guide itself](https://www.gao.gov/assets/710/704769.pdf) has a limitations section I did not read [S]. MRL definitions not verified |
| Hardware economics | Tooling, certification; one guide gives about $2,000 for a low-volume mold and $2,000 to $50,000 for certification [O](https://makezine.com/article/technology/cost-scale-electronic-hardware-product-prototype-mass-manufacturing/) | One undated practitioner estimate. Do not hard-code it |
| Freedom to operate | Patents are territorial and expire; "an absolute guarantee ... will never be attainable" [O](https://www.wipo.int/en/web/wipo-magazine/articles/ip-and-business-launching-a-new-product-freedom-to-operate-34956) | An agent can do a preliminary search, not legal clearance |
| Product compliance | US children's products need third-party tests and a certificate [O](https://www.cpsc.gov/Business--Manufacturing/Testing-Certification/Third-Party-Testing). FCC: up to five home-built, non-kit, unmarketed units for personal use need no authorization [O](https://www.law.cornell.edu/cfr/text/47/15.23) | Jurisdiction and dates matter. Personal and market answers can be opposite |
| Service blueprint | Customer actions, frontstage, backstage, support processes [O](https://www.nngroup.com/articles/service-blueprints-definition/) | Describes a service; does not establish need |
| Needs and resources assessment | Need as the gap between what is and should be; affected people; existing assets [O](https://ctb.ku.edu/en/table-of-contents/assessment/assessing-community-needs-and-resources/develop-a-plan/main) | Participation cannot be replaced by web research [I] |
| Theory of change | How activity leads to outcome, with assumptions | Nesta: too linear, squeezes out learning [O](https://www.nesta.org.uk/blog/whats-wrong-with-theories-of-change/). NPC: fixable if kept living [O](https://www.thinknpc.org/blog/theory-of-change-criticisms/) |
| CFIR | Innovation, outer setting, inner setting, individuals, process: will the host adopt it? [S](https://link.springer.com/article/10.1186/s13012-022-01245-0) | Not opened; too large for intake |
| Nonprofit start-up advice | Look for same-mission groups; consider a chapter [S](https://boardsource.org/resources/starting-nonprofit/) | Council of Nonprofits page blocked |
| Open-source sustainability | 16% of 1,932 popular projects abandoned; 41% of those survived [O](https://arxiv.org/abs/1906.08058). Of 104 failed: competitor 27, obsolete 20, owner's time 18, owner's interest 18 [O](https://ar5iv.labs.arxiv.org/html/1707.02327) | Popular repos only; not a base rate for small tools |
| Effectuation | Set the loss you can bear from your own life, not a forecast [O](https://effectuation.org/hubfs/Journal%20Articles/2016/06/affordable_loss_techical_note-1.pdf) | A 2015 assessment calls the theory not adequately tested; defenders dispute its standard [S](https://digitalcommons.butler.edu/cob_papers/284) [S](https://effectuation.org/hubfs/Journal%20Articles/2017/06/Response-to-Arend.pdf) |
| Reference-class forecasting | Use outcomes of comparable past projects [O](https://arxiv.org/abs/1302.3642) | Developed for transport infrastructure; data and causes contested [S](https://eprints.whiterose.ac.uk/139423). Hobby reference classes are mostly unrecorded [I] |

### Evidence on the personal side

- **Self-concordance.** A 2024 meta-analysis associates self-concordant goals with more effort, attainment and well-being [S](https://eprints.soton.ac.uk/493985). Association; blocked when opened.
- **Opportunity-cost neglect** is real but smaller than first reported: d = 0.22 over 39 studies, against 0.45 to 0.85 originally [O](https://ideas.repec.org/a/spr/jesaex/v9y2023i2d10.1007_s40881-023-00134-6.html). The studies concern purchases and decisions, not hobby time, so asking "instead of what?" is a reasonable transfer, not a proven one.
- **Finishing matters to one kind of reward.** In the IKEA-effect studies, added valuation disappeared when the work was unfinished or destroyed [O](https://scholars.duke.edu/publication/861385). That is not evidence that unfinished work teaches nothing.
- **Making can pay during the making.** A 13-day diary study (n = 658) found higher flourishing after days with more creative activity [S](https://experts.umn.edu/en/publications/everyday-creative-activity-as-a-path-to-flourishing/). Young adults, self-report.
- **Making for yourself is common.** A UK survey of 1,173 adults put 6.1% of consumers as having modified or developed products in three years; about 17% of innovations spread [O](https://dspace.mit.edu/handle/1721.1/76350). Finnish work supports a diffusion market failure: value to others that makers do not capture [S](https://econpapers.repec.org/RePEc:eee:respol:v:44:y:2015:i:10:p:1856-1865). So "nobody sells it" is weak evidence of "nobody wants it" [I].
- **A tool can be allowed to finish.** Sloan's family app "won't change unless we want it to change" [O](https://www.robinsloan.com/notes/home-cooked-app/), and such apps can be considered finished [O](https://www.robinsloan.com/lab/five-years-of-home-cooked-apps/). Anecdote, but it reframes upkeep and control as goals.
- **Stopping is a legitimate outcome.** A meta-analysis links goal disengagement and reengagement to health [S](https://ehps.net/ehp/index.php/contents/article/view/2727). It does not say when to quit a project.

### What all of these miss [I]

1. Joy, learning, identity, gift, and expression as ends, not as compensation for a missing market.
2. "It exists" can be a reason to make it: practice, independence, or wanting your own.
3. The kind of making: use it, adapt it, build a throwaway, build it to last, contribute, or just learn the skill.
4. Fit with present life: attention, season, health, space, household consent.
5. Excitement decay, the dull middle, and what is salvaged if stopped.
6. Sovereignty: privacy, offline use, repair, resistance to a vendor changing it.
7. Whether the maker wants users. Publishing creates obligations a private tool lacks.
8. The obligation of being needed: who is hurt if the maker stops?
9. The cost of *not* doing it, and whether now is different.

### Limits of LLMs as judges

- 60 business models per study: single evaluations often inconsistent and biased by order; aggregated rankings resembled experts' (Pearson 0.675, Spearman 0.463 in study 1) [O](https://discovery.ucl.ac.uk/10198793/7/Vanneste_Strategic%20Management%20Journal%20-%202024%20-%20Doshi%20-%20Generative%20artificial%20intelligence%20and%20evaluating%20strategic%20decisions.pdf). Those were pairwise comparisons against experts, not one idea scored 0-100, and not market outcomes.
- About 3,000 expert scores on 300 ideas: fine-grained agreement among experts often near zero or negative; coarse agreement better; judges fitted to one evaluator beat pooled ones on most dimensions [O](https://arxiv.org/html/2604.22517v1). Argues for coarse bands and stated values.
- Research ideas: best LLM judge 53.3% balanced accuracy, human reviewers' mutual agreement 56.1%, chance 50% [O](https://arxiv.org/html/2409.04109v1). Older models; research, not products. I read about a third of the page.
- 200 research ideas, one judge (Qwen3-32B): within one generator's ideas, judged novelty correlated -0.29 with later impact, feasibility +0.25; overall score showed no significant relation [O](https://arxiv.org/html/2603.15164v2). Small preprint.
- Sycophancy: 11 models preserved the user's face 45 points more than humans did, in advice settings; existing mitigations had limited effect [O](https://arxiv.org/abs/2505.13995). A prompt saying "be blunt" is not enough evidence of calibration [I].
- Human experts miss too: Bing reports under a third of ideas moved their intended metric [O](https://blogs.bing.com/search-quality-insights/2013/08/08/large-scale-experimentation-at-bing). Optimized web product, so not a general base rate.

I found no test of this app's situation: one web-grounded LLM score of one personal idea against what happened later.

## 2. Catalog

Who: **S** self, **M** market, **I** institution. Domains: **sw** software, **ph** physical, **sv** service, **in** institutional/civic. Route: **W** web-researchable, **A** must be asked, **T** only a real-world test. A pair means the first gives partial evidence and the second settles it. The final column notes current coverage: yes / part / no.

### D1. The need

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 1 | What is it, in plain words, and what job does it do? | S M I | all | A | part: restated, not confirmed |
| 2 | Who has the need, when, and how often? | S M I | all | A (self); W then T (others) | part |
| 3 | What did you do the last time you had this need? | S | all | A | no |
| 4 | What do people do today, including nothing? | S M I | all | W then T | yes |
| 5 | What is the visible complaint or cost of the gap? | S M I | all | W | part |
| 6 | Is it a symptom of a different problem? | S M I | all | A then T | no |
| 7 | Do affected people themselves want this? | M I | sv in, also sw ph | T | no |
| 8 | What happens if it is never made? | S M I | all | A | no |

### D2. Prior art and difference

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 9 | Does it exist, where, at what price? | S M I | all | W | yes |
| 10 | Is it obtainable by this person: country, language, budget, platform? | S I | all | W, given A | no |
| 11 | What did others try, and why did they stop? | S M I | all | W, then T by contacting them | part |
| 12 | What is different, and does the difference matter? | S M I | all | W for difference; A or T for mattering | part |
| 13 | Can an existing thing be configured, forked, modded, joined or funded? | S M I | all | W | part |
| 14 | Would an incumbent's next update erase it, and do you care? | S M | sw ph sv | W then A | no |

### D3. Meaning and payoff to the maker

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 15 | Which payoff: use, learning, joy, gift, control, income, public good? | S M I | all | A | part: free text |
| 16 | Is the making itself wanted, or only the result? | S | all | A | no |
| 17 | Would you still make it if a good one existed? | S | all | A | no |
| 18 | Would you still be glad if nobody else used it? If unfinished? | S | all | A | no |
| 19 | What new skill or possibility does it open? | S | all | A, W for paths | no |
| 20 | Own desire, or "should"? | S | all | A | no |
| 21 | Does control matter: privacy, repair, offline, permanence? | S I | all | A, W for existing options | no |

### D4. Cost, energy, fit

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 22 | What can you afford to lose: hours, money, attention, reputation? | S M I | all | A | part: free text |
| 23 | What gets displaced? | S M I | all | A | no |
| 24 | Why now, and is the window real? | S M I | all | A for self, W for outside change | no |
| 25 | How long and costly were comparable efforts? | S M I | all | W, thin for hobbies | no |
| 26 | What is the smallest version that still pays off? | S M I | all | A, refined by T | part |
| 27 | Who else must agree or live with it? | S I | all | A | no |
| 28 | What is salvageable if stopped, and what is the stop rule? | S M I | all | A | no |

### D5. Feasibility

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 29 | Has the hard part been demonstrated? By whom? | S M I | all | W then T | no |
| 30 | Which skills, data, tools, parts or partners are missing? | S M I | all | A against W | no |
| 31 | Are dependencies available, licensed, stable? | S M I | sw ph | W | no |
| 32 | Can it be made repeatably at acceptable cost and yield? | M | ph | W then T (quotes, pilot run) | no |
| 33 | What human work happens behind the scenes, and at what volume does it break? | M I | sv in | A then T | no |
| 34 | Can the intended people actually use it, including access needs? | S M I | all | T | no |
| 35 | Will the host organization adopt it: owner, workflow, procurement? | I M | in sv sw | A then T; W for rules | no |

### D6. Permission, safety, harm

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 36 | Does law, licence or certification apply at the intended use and place? | S M I | all | W for pointers; professional settles | no |
| 37 | Could it injure someone or damage property? | S M I | ph, also sv sw | W then T | no |
| 38 | Do patents, trademarks, terms or data rights block it? | M I, some S | all | W preliminary; professional settles | no |
| 39 | Does it handle others' data, consent or vulnerable people? | S M I | all | A then W | no |
| 40 | Who could be worse off, including bystanders and nature? | M I, some S | all | W then T | no |
| 41 | Who has the mandate, and do affected people have a say? | I | in | A then T | no |

### D7. Reach and economics (skip when nobody else is meant to use it)

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 42 | Who uses, pays, decides, and funds? They may differ. | M I | all | W then T | part |
| 43 | Do people commit money or effort, rather than praise? | M I | all | T | no |
| 44 | How would the first ten people find it? | M I | all | W for channels, A for access, T | part |
| 45 | What is the full cost per unit or person served? | M I | ph sv in, also sw | W then T | no |
| 46 | What makes people switch, trust, return? | M I | all | W then T | part |
| 47 | Who would fund it, and for how long? | I M | in, OSS | W then T | no |
| 48 | Does benefit go to people who cannot pay? | I M | all | W then A | no |

### D8. Life after launch

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 49 | Can it be finished, or does it need care? | S M I | all | A, W on dependencies | no |
| 50 | Who maintains, supports, repairs, pays recurring costs? | S M I | all | A | no |
| 51 | What happens to those relying on it if you stop? | S M I | all | A | no |
| 52 | Private, shared, published, or sold? | S M I | all | A | no |
| 53 | What is the end: archive, recycling, handover, data export? | S M I | all | A, W for options | no |

### D9. Learning and decision

| # | Question | Who | Domains | Route | Now |
|---|---|---|---|---|---|
| 54 | Which untested belief, if false, ends it? | S M I | all | A with model help | no |
| 55 | What is the cheapest test, and what result means stop? | S M I | all | model proposes, T answers | part |
| 56 | What outcome will count as worth it, and when do you check? | S M I | all | A then T | no |
| 57 | For change claims: how does action lead to outcome, against what would happen anyway? | I | in, some sv | W then T | no |
| 58 | Which mode: use, adapt, contribute, probe, build, share, wait, drop? | S M I | all | A, informed by all above | part |

## 3. Evidence, scores, dealbreakers

### What may be scored

| Output | Treatment |
|---|---|
| Already exists | **May be scored**, as a coarse band: mostly web evidence, checkable links. State coverage: searched places, blind spots. "Not found in N searches" must never read as "does not exist". |
| Make it for yourself | **Band, only with the person's answers.** Without them, say "depends on you" and show which answer would move it each way. The current fallback of "capable generalist with limited time" invents the subject. |
| Market chance | **Replace the number** with an evidence ladder: none seen, complaints, workarounds, paying for substitutes, commitments to this. Web research cannot reach the last rung. If the user does not want a market, omit it entirely. |
| Institutional case | **Evidence only**: need, existing efforts, mandate, funding, adopter. No score; affected people's voice is not on the web. |
| Feasibility, upkeep | **Evidence plus ranges** with a named reference class. No score. |
| Meaning, joy | **Reflect the user's words back.** Never score or rank. |

Never show a combined total. It would hide value choices the user should make.

### Showing uncertainty

- Five bands instead of 0-100 in the interface.
- Separate **finding** from **confidence** (how good and independent the evidence is). Never let more text mean higher confidence.
- Label each claim: seen on a page / user said / inferred / needs a test.
- Distinguish "found none", "did not look", "looked and could not tell".
- Show the two facts most likely to flip the verdict.
- Optionally synthesize two or three times and show disagreement. Agreement shows stability, not truth: shared bias survives averaging.
- Treat researcher pages as evidence to quote, with the user's own hopes kept out of the prior-art judgment. Phrase the judged idea in the third person; helpful in theory, untested here.

### Dealbreakers, shown as gates

Each is **clear / needs checking / blocked**, with reason and next step. "Clear" should mean only "nothing found".

1. Unmanageable physical or psychological harm.
2. Prohibited for the intended use and place. Check private and for-sale separately.
3. Worst case exceeds what the person said they can lose.
4. Needs consent, data, access or a mandate they do not have and cannot get.
5. A known blocking right with no licence, design-around or expiry. Agents may flag, never clear.
6. The hard part contradicts known limits, or needs a missing resource.
7. Others would depend on it and nobody will carry it.
8. Institutional: the affected people do not want it, or no possible adopter exists.
9. Personal: they do not want the making, and an obtainable thing already does the job.

**Not dealbreakers**: it exists; the market is small; no revenue; similar attempts died; it may never be finished. Each matters only relative to the stated payoff.

## 4. Recommendation for prior

### Ask up front: three questions, all skippable

1. **What would make this worth it?** Pick up to two: I'd use it / learn / enjoy making it / make it for someone / control or privacy / income / public good.
2. **What can you afford to spend and not get back?** Bands for hours and money: a weekend, a month of evenings, more; plus "what would this push aside?" as an optional line.
3. **Who is it meant for, and where?** Just me / people I know / published free / customers / an organization or community. Country optional.

Question 3 is the switch: it decides whether market, compliance and institutional analysis run. Keep the existing "About you" text for skills. After results, ask one follow-up only: "Knowing this exists, would you still want to make it?" That answer is better after the evidence than before, and it re-labels the recommendation without another scan.

### Add first

| Order | Change | Why | Added cost (estimate) |
|---|---|---|---|
| 1 | Three intake answers, passed to planner and synthesizer; market hidden unless wanted | Biggest gain for makers; no research needed | about $0 |
| 2 | Label claims by source; bands; confidence; "what would flip this" | Stops false precision | a few cents of synthesis output |
| 3 | Gates, riskiest belief, cheapest test with a stop rule | Moves the output from verdict to next action | a few cents |
| 4 | Upkeep and mode: use / adapt / contribute / probe / build / wait / drop | Extends buildVsBuy | a few cents |
| 5 | Researchers also return effort, upkeep, reason-for-death and licence per finding, when seen | Reuses pages already opened | perhaps 5-15% of research cost |
| 6 | One conditional gatekeeper researcher | Real gap for physical, regulated, institutional | about $0.85 when triggered |

### Angles

Change the planner's defaults before adding agents. Fold "attempts that died, and why" and "how long did this take others" into existing angles. Trigger an extra angle only by domain and audience:

- **Permission and safety**: physical things, sensitive data, regulated services, anything sold. A private one-off gets a short hazard check.
- **Need and incumbent efforts**: institutional; local programs, mandate, funders, published needs data.
- **Commitment signals**: audience is customers; spending, switching, waiting lists, not opinions.
- **Build path**: self; kits, forks, tutorials, project logs, upkeep reports. Best replacement for a commercial angle when no market is wanted.

Run at most one extra in quick mode, two in thorough. For "just me", swap build path in for the commercial angle: no added cost. But the commercial angle also finds things to simply buy, so keep a light purchase check elsewhere.

### Cost basis

From the two saved scans' cumulative cost events, six researchers cost $0.64 to $0.97, mean $0.84. Planning was $0.06 and $0.11; synthesis $0.43 and $0.25. Totals $2.84 and $3.05; about 4.9 and 4.4 minutes. Two scans is a small sample.

- Items 1-4: likely $2.90 to $3.15 in place of $2.84, if output grows modestly.
- Plus item 5: add about $0.12 to $0.38.
- Plus one triggered researcher: add about $0.85, making about $3.75 to $4.40. It runs in parallel, so time rises mainly if it is the slowest one, plus longer synthesis.
- Two more synthesis passes for stability: about $0.50 to $0.85. Thorough mode only.

### Leave out

- A total score, probability of success, revenue or market-size forecast.
- Sean Ellis survey (no users yet) and TRL/MRL numbers (offer plain "has the hard part been shown?").
- Simulated customers, or a model voting on whether an idea is joyful.
- Patent or legal clearance; certification prices not looked up in that scan.
- A full canvas, logic model or long questionnaire.
- Any nudge toward monetizing a personal idea, or treating "don't build" as the rational default.

### Check that it helps [I]

Save the decision and one line of outcome a month later: started, still using, stopped, glad? It is cheap, and the only route here to evidence about prior itself. A small set of old ideas with known results can test prompt changes, with care: the web now reveals outcomes.

## 5. What I could not verify

- Blocked or failed: CEPR and City copies of the Camuffo trials, Sezer meta-analysis, PubMed self-concordance, CFIR article, Council of Nonprofits, a Flyvbjerg PDF, the CPSC small-batch page, and the Finland paper. Where cited above, these rest on snippets or other pages.
- The Mom Test book, Doshi beyond the first pages, and the GAO guide were not read in full.
- TELOS origin; MRL definitions; Love and Ahiaga-Dagbui's original critique.
- VCBench (LLMs and founder success) was seen in snippets, with figures the search tool called inconsistent, so it is not used. [Link](https://arxiv.org/abs/2509.14448).
- A rate for how often personal projects are finished or regretted. I searched once and found no study that measured it.
- Non-US regulation, and whether three intake questions is the right number: untested.
