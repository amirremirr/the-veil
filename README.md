# The Veil

*A satirical simulator of justice, luck, and who pays for it.*

You are a newborn citizen of the Republic of Meritopia. Before you know who you will be, you help write the rules. Then you find out who you are, and you get to see whether you still like them.

Five levels turn results from political philosophy, public economics, and behavioral economics into play:

| Level | Question | Core theory |
|---|---|---|
| 1. Behind the Veil | Which distribution rule do you choose when you do not know your position? | Rawls; Harsanyi; Frohlich, Oppenheimer and Eavey |
| 2. Luck vs. Effort | How do beliefs about luck and effort shape support for redistribution? | Mirrlees; Meltzer and Richard; Alesina and Angeletos; Cappelen et al. |
| 3. Shocks and Insurance | Why do voluntary insurance markets unravel, and what does mandatory insurance cost? | Akerlof; Rothschild and Stiglitz; Arrow; Pauly |
| 4. The Labor Market | How can wage gaps arise with no prejudiced person in the room? | Phelps; Arrow; Coate and Loury; Goldin |
| 5. The Constitutional Convention | Do your principles survive learning your position? | Babcock and Loewenstein; Konow |

Each player secretly holds a Values card (Egoist, Rawlsian, Utilitarian, Meritocrat) that decides how they score. Nobody knows who believes what, and the final debrief shows how your stated principles moved once you learned your position.

Author: Amirreza Akhavan. Spec: Phase 1 (solo vs. bots, browser, English).

**Two ways to play.** "With the economics" is the game described here (Study mode, frozen). "Quick and fun" is Play mode, *The Veil: Live*: the same engine and mechanisms as a satirical reality show. Play mode exaggerates the numbers for drama; the mechanisms are real.

**Play mode as it stands (V6 plus the gameplay audit, December 2026).** A LIFE runs five episodes with one bank. Your score is your own money: coins earned since the end of Episode 1 (birth money is not scored), plus the Second Chance if you get it. There are no secret missions or Values cards for the human (removed in V5, D-210); bots keep a hidden values trait as their personality. Verbs unlock over a life: vote and peek in Episode 1, public claims (which may be lies) from Episode 2, "Call it" from Episode 3 (stake 10 coins on another contestant's claim; a caught lie pays 20). Bots do not call (D-194), so in solo games only you can, and the game says so. Give is off for human players, because a gift can only lower a score that is your own bank; bots still give as part of their personality (D-227). The episodes:

1. **Born.** Vote for one of four sharing rules before you know your income; from round 2 you may pay 10 to peek, and everyone sees who peeked. Every rule can be claimed truthfully (D-222).
2. **First Hustle.** Vote a tax, choose hours each round, claim how hard you worked, vote the 30-coin Hustle Prize to someone else. A tie on votes goes to the audience, who back whoever looks hardest-working from income and claims; at 2 seats that decides every round (D-223).
3. **Bad Luck Season / The Pool.** Hidden risk and worry cards, claims, cover, the gym and the wheel. Last round's cover holders can bar an applicant with a strict majority of the other members and at least two votes; at 2 seats nobody can be barred (D-224). Then a vote on compulsory cover.
4. **The Hiring Round.** Every seat judges equally often, starting from a random seat (D-217). Train or not, claim it or not; as HireBot, give the complex or simple job. The table then votes a HireBot rule; Cheaper Childcare is paid by an equal levy on everyone (D-225).
5. **Grand Finale.** Choose a tax and floor behind the veil, see the banks, propose amendments, donate for votes. The winning rule taxes everyone's earnings since Episode 1, tops them up to the floor and shares the rest. It narrows gaps but cannot reorder earners; only donations and calls can.

History: PLAY_MODE_SPEC.md, docs/PLAY_V2_SPEC.md, docs/V5_REPORT.md, docs/V6_REPORT.md, docs/GAMEPLAY_AUDIT_REPORT.md and DECISIONS.md.

Play it: https://the-veil-mauve.vercel.app

## Quick start

Requires Node 18 or later (developed on Node 24).

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck and build the static site into `dist/` |
| `npm run preview` | Serve the built site |
| `npm test` | Engine unit tests (Vitest), including every worked example in Section 12 of the spec |
| `npm run rules-version` | Regenerate `src/engine/rules-hash.ts` after any engine change (the build and a unit test fail if it is stale) |
| `npm run sim -- --games 2000` | Headless bot-only simulation; writes a CSV and a summary (mean ± bootstrap SE) to `sim/out/`. Bot-only: it checks design targets, not anything about people |
| `npm run e2e` | Playwright end-to-end tests at 360 px and desktop widths |
| `npm run sim -- --ruleset PLAY --mode EPISODE --episode 3` | Bot-only Play simulation: the E3 mechanism checks, the social targets S-a and S-b, debt rate, fun targets, the deck trim rule, mission-scale calibration (D-101, D-117) |
| `npm run walkthrough -- --ruleset PLAY --episode 3` | Phone-width walkthrough of a Play episode: screens, words, overlaps, horizontal scroll |

`npm run e2e` uses Playwright's bundled Chromium (install it once with `npx playwright install chromium`), or an installed browser via `PW_CHANNEL=msedge` or `PW_CHANNEL=chrome`.

Simulator flags: `--games`, `--players 2|3|4`, `--difficulty EASY|NORMAL|HARD`, `--samples` (Monte Carlo draws per bot decision, default 300), `--seed`, `--out`, `--boot` (bootstrap resamples for the standard errors, default 400).

## Architecture

```
src/engine/   pure TypeScript game engine (no UI or browser dependencies)
  params.ts         every Study numeric constant
  play/             Play mode: PLAY params, bank, debt stress, events, claims and beliefs, calls, near misses, the Play view
  engine.ts         the reducer: reduce(state, action) and visibleState(state, viewer)
  levels/level1-5   one LevelDefinition per level (phases, rules, bot policies, debrief data)
  bots/             CARA utility, logit choice, beliefs, messaging
  counterfactual.ts Level 4 decomposition by re-simulation
src/shared/   screen flow used by the solo store and the room server
src/ui/       React 18 + Zustand + Tailwind + Framer Motion
  copy/en.json      every user-facing string (bot voices, newsletter, Archives in sibling files)
server/       Cloudflare Worker and Durable Object for multiplayer rooms
sim/          headless simulator and calibration tools
tests/        Vitest engine tests and Playwright e2e tests
```

- The engine state is one serializable object. The UI only dispatches actions and renders `visibleState(state, 'you')`, which strips other players' Values cards, private information, scores, and secret decisions. The multiplayer room server renders the same view for each seat (see below).
- Two named random streams (`game` for every outcome, `bots` for all bot reasoning) live inside the state, so a seed plus the action log replays a game exactly under the same rules. Each game records its rules version (a hash of `src/engine` and of the parameters, plus the build's commit; see `src/engine/version.ts` and DECISIONS.md D-75). The seed is shown on every debrief, and the run debrief exports the full log, with the rules version, as JSON.
- Saved games and settings use `localStorage` key `the-veil:v1`, wrapped so the game still works when storage is unavailable.

## Multiplayer: how it works and how to run it locally

Two to four people can play in a private room; the computer fills any empty seats. Solo play is unchanged: it runs entirely in the browser, offline, with no server.

**How it works.**

- The website stays on Vercel. Rooms run on Cloudflare Workers (`server/`), with one Durable Object per room (SQLite-backed, which the free plan supports).
- The room's Durable Object is the only place the full game state exists. Players send actions and receive only their own view, `visibleState(state, theirSeat)`: never another player's card, private information, pending decision, or the seed. The server sets who an action is from; a client cannot name a seat.
- Both solo play and the server use the same engine and the same screen rules (`src/shared/flow.ts`), so a room plays exactly like solo play. With several humans, a choice made while the talk is open is "locked in" and the talk stays open until everyone has chosen. Results screens move on when everyone presses Ready.
- Timers: 60 seconds for each decision, 30 seconds for results screens, 90 seconds for summaries. If time runs out, the computer chooses for that player with the bots' own reasoning, from a private random stream, so the game stays exactly replayable. A player who drops out and misses two decisions in a row is played by the computer until they come back. A seat token in the browser lets a player rejoin the same seat.
- A room stores its settings, seats and the action log, never the whole state; it rebuilds the state by replaying the log. Its storage is deleted 24 hours after the last move. There are no accounts and no tracking.
- Details and measurements: [DECISIONS.md](DECISIONS.md), D-62 to D-71.

**Run it locally.** Two terminals:

```bash
npm --prefix server install
```

```bash
npm --prefix server run dev
```

```bash
npm run dev
```

The room server listens on http://127.0.0.1:8787, and in development the site connects to it by default. Open http://localhost:5173, choose **Play with friends**, create a room, and open the invite link in a second browser profile or a private window (two tabs in the same browser profile share one seat token, so the second tab would take over the first seat).

| Command | What it does |
|---|---|
| `npm --prefix server run dev` | Local room server (`wrangler dev`, no Cloudflare account needed) |
| `npm --prefix server run typecheck` | Typecheck the Worker |
| `npm --prefix server run loadtest -- --humans 4` | Scripted clients play a full game against a local server started with `npx wrangler dev --var DEV:1`, and report message times and stored size |
| `npm --prefix server run deploy` | Deploy the Worker (after `npx wrangler login`) |

`npm run e2e` starts both servers itself and runs a three-player test.

**Configuration.** The site reads the room server's address from `VITE_ROOM_SERVER_URL` at build time; without it, the "Play with friends" button is hidden in production builds. The Worker accepts requests only from the origins listed in `ALLOWED_ORIGINS` in `server/wrangler.toml` (the production site, this project's Vercel previews, and localhost).

## Methods

**Scoring.** Each round, a player's score is S = 0.5 x (W - H) + 0.5 x k x M. W is the player's own money, H is the hardship penalty, M is the metric on the player's secret Values card, and k is that card's balancing scale. The four metrics are: Egoist, own money minus hardship; Rawlsian, the poorest player's money; Utilitarian, the average player's money; Meritocrat, average money reduced by how far each player's share of money departs from their share of effort. k is 1.66 for the Rawlsian, 1.29 for the Meritocrat and 1 for the others, set in bot-only simulation so that each card's average metric matches average wealth. The hardship line is 40 coins: each coin below it costs 2 more points, weighted like own money. It makes self-interested players risk averse, because a coin lost below the line counts about twice as much as a coin gained, close to the loss aversion of about 2 found in experiments (Tversky and Kahneman 1992).

**Bots.** Bots choose by logit quantal response (McKelvey and Palfrey 1995) over certainty equivalents measured in score points (a coin of own money is one point for an Egoist and half a point for the other cards). The chance of choosing an option is proportional to exp(lambda x CE / 10), a fixed 10-point scale. With lambda = 2, a bot makes a 10-point mistake about 12% of the time and a 30-point mistake almost never. Each bot has constant absolute risk aversion over its round score, u(S) = (1 - exp(-a S)) / a with a = rho / 100, which is defined, increasing and concave at every score; rho is scaled down by a factor of 4 because the hardship line already supplies curvature. This matches the earlier utility's risk aversion only at a score of 50: below that, bots are now less risk averse (half as much at a score of 0), and above it more (about one and a half times at 100). In bot-only simulations the change moved the balance results by about 2 standard errors or less, which says nothing about how people treat risk. Expected values are computed by exact enumeration where the outcomes are few (Levels 1, 3 and 5) and by Monte Carlo from a separate random stream otherwise, so bot reasoning never changes game outcomes. Bots reason one level deep about others. They hold beliefs over other players' Values cards, updated by Bayes' rule after every public vote; messages move those beliefs by a fixed weight times the speaker's record of keeping their word, which is a rule of thumb, not a Bayesian update.

**Measurement.** Paid choices measure strategy. Unpaid questions about what is fair are asked separately and never change a score. In Level 5 each player sees how their own unpaid fair-tax answer moved after they learned their income, with no diagnosis: one person's change can come from new information, from the other players' votes, or from the rules adopted, as well as from the self-serving bias Babcock and Loewenstein (1997) describe. A slope across players uses human answers only and is shown only when at least 3 humans played. Computer players' fair-tax answers are programmed, so they are never counted as evidence.

**Level points.** Each level is standardized: points = 100 + 50 x (score - table average) / level spread. Each level's spread is the typical within-table standard deviation of scores, measured on bot-only tables.

**Reproducibility.** A game replays exactly from its seed and action log under the same rules. Every game records a hash of the engine code and of the parameters; saved games, downloaded records and multiplayer rooms refuse to continue under different rules. [DECISIONS.md](DECISIONS.md) records every design decision and parameter change.

**Balance.** `npm run sim` plays thousands of bot-only games and reports each statistic as mean ± bootstrap standard error over games, and checks every design target by code (pass or fail, and "at the bound" when within 2 standard errors of it). The balance targets (for example, no Values card winning more than 35% of the time) are design targets chosen for the game. They are checked on the same bot tables the parameters were tuned on, so they show the game is balanced for these bots, not anything about people.

**Known limits.** Bots are not humans. The game demonstrates mechanisms inside its own model; it does not estimate real-world magnitudes. Its summaries describe one game, not evidence about the player.

## Status

| Milestone | State |
|---|---|
| M1 to M6: engine, five levels, bots, messaging, beliefs, finale, all UI | Done. |
| M7: simulation balancing | Done. Every design target is met on bot-only tables, reported as mean ± SE (DECISIONS.md D-76, D-78). These are design targets, not findings about people. |
| M8: visual design, copy, Archives, accessibility | Done, except a Lighthouse audit, which has not been run. Contrast checked by calculation; no horizontal scroll at 360 px in any phase. |
| M9: deploy | Live on Vercel at https://the-veil-mauve.vercel.app. Pushes to `main` deploy automatically. Not yet checked on iOS Safari, Android Chrome, or Firefox. |
| Multiplayer | Merged into `main`. Room server deployed with Wrangler 3 (3.114.17; version 4 is available) at https://the-veil-rooms.theveilgame.workers.dev. Vercel builds read it from `VITE_ROOM_SERVER_URL` (production and preview). The room server must be redeployed whenever the engine's rules change; a page and a server with different rules refuse to play together (D-75). |
| Audit fixes (October 2026) | DECISIONS.md D-72 to D-82; post-merge review fixes D-83 to D-91. |
| Play mode v2 Q1 | The spine and Episode 3 as The Pool on branch `play-mode`. Golden Study replay test passes; E3a to E3d, S-e, S-a, lie success, bar recall, F-d and F-f pass; S-b is reported (D-136). |
| Play mode v2, AUTORUN (branch `autorun`, November 2026) | All five episodes, LIFE mode, the Receipts, result card v2, Daily Life, achievements and the rival line, built unattended (DECISIONS.md D-150 to D-157; report in docs/AUTORUN_REPORT.md). Round 2 (D-158 to D-166): claims that pay in every episode, life stakes, the first fair answer in Episode 1, an AI big-picture review with fixes, a playtest kit (`?playtest=1`, `?playtest=results`) and a case study draft. Every E check passes in the bot simulator. **Human playtests (Gates 1 and 2) have not been done.** Not merged: merging to `main` needs the room server redeployed first (the rules hash changed). Party link and Play multiplayer not built. |
| Gameplay audit (branch `audit-fixes`, December 2026) | Fixes from the gameplay audit on top of V6 (D-222 to D-229, docs/GAMEPLAY_AUDIT_REPORT.md): P4 claimable, Hustle Prize ties to the audience, strict-majority Bar, funded Cheaper Childcare, honest Receipts, solo call notice, no Give for humans, score versus bank explained. Rules hash `583fc014cb82eb51`. Not merged or deployed. **Still no human playtest.** |
| Tests | On `autorun`: 204 unit tests (Vitest, including the golden Study replays) and 15 e2e tests pass, run without the local room server, so the multiplayer and versions specs were not run (D-150). On `main`: 176 unit tests and 14 e2e tests. |

Open items for the author: the final name, the hosting location, and whether to add opt-in result sharing in Phase 2. The About screen will link to the source repository once there is one.
