# <img src="logo/logo.svg" width="32" height="32" alt="" align="top"> wheelcheck

[![underhood: mech and magic](https://underhood-badge.netlify.app/badges/fully-loaded.svg)](https://underhood-badge.netlify.app)

[![Demo: the new-scan screen; typing a voice-memo app idea and picking what would make it worth it; three researchers searching in parallel; the result, with a move of “adapt”, bands for exists and for-you, and gates; the coverage grid showing which parts of the idea already exist, with holding calendar time only partly done; clicking through findings and marking one as already known; the verdict tab with the cheapest test; then switching to other scans in the sidebar (a self-hosted uptime monitor, a kid’s-drawings storybook). All ideas, products and links shown are dummy data, and the scan is replayed without a model.](media/demo.webp)](media/demo.mp4)

*Am I reinventing the wheel?*

**Works for software, physical products, services, institutional needs, and more!**

With AI, agents, LLMs and inference reshaping how markets operate and what people are willing to pay for, we have to reassess what's worth making to begin with. Drill down to first principles and the question always comes down to: [is this worth the energy?](https://en.wikipedia.org/wiki/Kardashev_scale)

That's what this tool does. Maybe it's a product you could start a company with. Maybe it's only worth a weekend project. Maybe it's a good project for learning. Maybe there's a hole in the market for a particular niche. Lift the fog on the market landscape around an idea you're exploring.

Describe something you want to make. Agents search the web for what already exists, then a workbench helps you decide whether to use it, adapt it, build it, or drop it.

## Run

```sh
yarn install
yarn start           # → http://localhost:4317
```

Scans run on your local `claude` login (Claude Code) by default, or on the Claude API if `ANTHROPIC_API_KEY` is set. Each scan spends money on Claude: the researchers search and read a lot of web pages. Past scans ran about $3 (quick) and $7 (thorough) and took around 5 minutes. With an API key that's billed to your Anthropic account; on a Claude Pro or Max login it uses your plan's usage instead, and the dollars are an estimate. Every scan has a **spend limit** ($5 quick, $8 thorough by default, changeable per scan): if it's reached, the scan stops and keeps what it found, and you can raise the limit and resume. Settings go in `.env` (see `.env.example`) or your shell.

### Try it without a model

```sh
yarn demo            # → http://localhost:4316
```

This builds and serves the static demo, the same one Netlify hosts. It runs entirely in the browser on made-up scans: a self-hosted uptime monitor, local-first notes with git sync, a shell-history runbook CLI, a prompt eval harness, a kid's-drawings storybook, a fridge-photo meal planner, a bakery chatbot, a fold-flat climbing rack and a neighborhood tool library. Real scans can't run there, so pressing Check explains that, points to this repo, and offers to replay any example: a real run of the pipeline, recorded on made-up results. Your marks and decisions stay in your browser.

`yarn build` writes it to `dist/` (what `netlify.toml` publishes). `yarn demo:record` re-records `media/demo.mp4` and `media/demo.webp` from it (needs `ffmpeg` and `img2webp`).

## Use

1. **Describe the idea.** Then, optionally, answer three questions: what would make it worth it, what you can spend and not get back, and who it's for and where. Pick from the options, type it exactly (say, "six Saturdays and $250 for parts"), or both; where they differ, your words win. The answers change what runs. If you already know some solutions, paste or drop their links (GitHub repos are looked up for stars, age and licence): they join the list marked *yours*, and everything the researchers find is compared with them. Market analysis only runs if you want people beyond those you know to use it, and a permission and safety check joins for physical, regulated or for-sale ideas.
2. **Watch the researchers** search in parallel. Each finished stage is saved, so a scan cut off by a restart can resume, and researchers that fail can be retried on their own.
3. **Read the result.**
   - **A move:** use, adapt, contribute, probe, build, wait or drop, and what it points at.
   - **Bands, not scores,** each with a confidence level. *Exists* runs from none found to thoroughly. *For you* says "depends on you" if you skipped the questions. *Market* is a ladder of demand evidence, from complaints up to commitments.
   - **Dealbreaker gates,** kept apart from the bands: harm, rules, rights, affordable loss, upkeep. "Clear" means only that nothing was found.
   - **Findings,** with similarity, tier, kind and status, under two figures: *Coverage*, a grid of the idea's core parts against the closest findings, showing which parts already exist and what's left to build, and *Ages*, which lines up how long each one has existed, roughly, on one year axis. Each one says whether a researcher actually opened the page or only saw it in search results, and broken links are flagged.
   - **Verdict:** the riskiest belief and the cheapest test of it (with a stop rule), what would flip the call, feasibility and upkeep, openings and next steps.
   - **Trail:** what each researcher searched, noticed and couldn't see.
4. **Make your call.** Answer "knowing this exists, would you still want to make it?", record a decision, and add an outcome note a month later.

## Controls

| action | desktop | mobile |
|---|---|---|
| new scan | `n` or **New** | **New** |
| start the scan | `⌘↵` / `ctrl↵` | **Check** |
| scans list | always on the left; `/` to filter | ☰ button |
| previous / next scan | `[` / `]` | ☰, then tap a scan |
| findings / verdict / trail | `1` / `2` / `3` | tap the tab |
| move through findings | `j` / `k` (or ↓ / ↑) | tap a row (opens it as a sheet) |
| open a finding's link | `↵` | tap the link in the sheet |
| mark: knew it / not relevant | `x` / `d` | buttons in the sheet |
| cycle filters | `f` | tap a filter chip |
| resume / edit & rerun a stopped scan | `r` / `e` | buttons |
| share the open scan | `s` or ⇪ | ⇪ button (share sheet) |
| theme: system / light / dark | `t` or ◐ | ◐ button |
| close a sheet or drawer, back out | `Esc` | ✕, or tap outside |

## How it's put together

```
plan ──► researcher × 3–7 (parallel, web search + fetch) ──► weigh up ──► check links
```

- `src/server.js`: a local server on `127.0.0.1` that only answers requests addressed to `localhost` and rejects cross-site requests. It saves each scan to `data/scans/<id>.json` as stages finish, and streams progress to the page.
- `src/pipeline.js`: the stages. A planner splits the search into angles that don't overlap. Extra angles join based on what you're making and who it's for:
  - **permission and safety**: physical, regulated or sensitive ideas, or anything sold
  - **need and incumbent efforts**: institutional ideas
  - **commitment signals**: ideas for customers

  If it's only for you, a build-path angle (kits, forks, project logs) replaces the market one. Each researcher gets an equal share of the spending cap.
- `src/schemas.js`: the strict JSON schema each stage must return.
- `src/engines/`: `cli` runs `claude -p` with only web search and fetch, in an empty temp dir with no settings, hooks or MCP. `api` uses the Claude API's server-side web tools. `fake` fills the schemas with placeholders, for tests.
- `public/`: the workbench, as plain HTML, CSS and JS with no build step. Settings (theme, last tab, draft, "about you") are kept in one versioned `localStorage` record, which can be reset from the new-scan screen.
- `demo/`: the static demo. `ideas.js` holds the dummy scans; `build.js` records a run of the pipeline for each example on the fake engine and writes `dist/`; `shim.js` stands in for the server in the browser and replays those runs; `serve.js` serves `dist/` locally; `record.js` records the video.
- `docs/idea-evaluation.md`: the research behind the questions, bands and gates, with sources.

| variable | default | |
|---|---|---|
| `WHEELCHECK_ENGINE` | `api` if `ANTHROPIC_API_KEY` is set, else `cli` | `cli`, `api` or `fake` |
| `WHEELCHECK_MAX_USD` | `5` quick, `8` thorough | default spend limit per scan: the most one scan may spend on Claude (adjustable per scan). It's checked between calls, so a scan can go over by about one researcher. |
| `WHEELCHECK_MODEL` | engine default | model override |
| `PORT` | `4317` | |
| `WHEELCHECK_DATA` | `data/scans` | where scans are saved |
| `GITHUB_TOKEN` | none | optional; raises the GitHub lookup limit for repos you list as already known (60 an hour without one) |

## Test

```sh
yarn test            # unit tests, plus the server on the fake engine
yarn test:e2e        # Playwright, at phone and desktop sizes
yarn test:demo       # Playwright on the static demo
```

None of them calls a model or costs anything. `SHOTS=<dir> yarn test:e2e` saves a screenshot of each step.

## Data sources

What a scan shows comes from these places, and each finding says which.

- **The public web, read by Claude.** Researchers use Claude's [web search](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/web-search-tool) and [web fetch](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/web-fetch-tool) tools, through Claude Code or the Claude API. Every finding links to where it was found, says whether a researcher opened that page or only saw it in search results, and has its link checked. The Trail tab lists every search that was run.
- **Estimates made from that research.** Similarity, tier, launch and end years (the *Ages* chart), the idea's parts and what covers them (the *Coverage* grid), the bands and the gates are judgements Claude makes from what the researchers read. They are approximate and can be wrong, so treat them as leads to check, not facts.
- **GitHub.** Repos you list as already known are looked up on the [GitHub REST API](https://docs.github.com/en/rest/repos/repos#get-a-repository): description, stars, forks, licence, creation date, last push, and whether it's archived. Those findings are labelled *github*.
- **The questions, bands and gates** come from research into how ideas get evaluated: [docs/idea-evaluation.md](docs/idea-evaluation.md), with all 36 sources linked inline. They include Marty Cagan's [four big risks](https://www.svpg.com/four-big-risks/), DARPA's [Heilmeier Catechism](https://www.darpa.mil/about/heilmeier-catechism), [jobs to be done](https://strategyn.com/jobs-to-be-done/), [affordable loss](https://effectuation.org/hubfs/Journal%20Articles/2016/06/affordable_loss_techical_note-1.pdf) from effectuation research, the GAO's [Technology Readiness Assessment Guide](https://www.gao.gov/products/gao-20-48g), the [Community Tool Box](https://ctb.ku.edu/en/table-of-contents/assessment/assessing-community-needs-and-resources/develop-a-plan/main) on community needs, and Robin Sloan's [home-cooked app](https://www.robinsloan.com/notes/home-cooked-app/).
- **The demo** (`yarn demo`, the video above) uses made-up ideas, products and numbers. Its links use the reserved `.example` domain.

## License

MIT
