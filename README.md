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

Your score is your own money (V10, D-231: Study has no secret missions any more). Each computer player has a hidden way of judging outcomes (own money, the poorest player, the average, or pay for effort) that drives its choices. The final debrief shows how your stated principles moved once you learned your position.

Author: Amirreza Akhavan. Spec: Phase 1 (solo vs. bots, browser, English).

**Two ways to play.** "With the economics" is the game described here (Study mode, frozen). "Quick and fun" is Play mode, *The Veil: Live*: the same engine and mechanisms as a satirical reality show. Play mode exaggerates the numbers for drama; the mechanisms are real.

**Play mode as it stands (V16, December 2026).** A life runs five episodes with one bank; a single episode can also be played on its own. Your score is your own money: coins earned since the end of Episode 1 (birth money is not scored), plus the Second Chance if you get it. There are no secret missions or Values cards for the human (removed in V5, D-210); bots keep a hidden values trait as their personality.

- **Claims and calls from Episode 1** (D-264), in a life, a single episode and a room alike. A claim is something you say about yourself, and it may be a lie. A call is a tap on another player's claim bubble with a stake of 5, 10 or 20 coins (D-248): a caught lie pays you, a wrong call costs you. Episode 5 has no claims or calls for people (D-233). Give is off for human players (D-227); bots still give as part of their personality.
- **Bots call too, by their personality** (D-247). In a single episode they call from the start. **In a life they call only from Episode 3** (`PLAY.CALL_BOTS_LIFE_FROM`, D-264), while you can call from Episode 1; Episode 3's opening card says so in one line: "From now on, bots call out lies too." (D-272). Bots calling in a life's Episodes 1 and 2 was simulated and not kept: bots stop overclaiming effort in Episode 2 and an Episode 2 check fails.

The episodes:

1. **Born.** Vote for one of four sharing rules before you know your income; in round 2 you may pay to peek first, and everyone sees who peeked.
2. **First Job.** Vote a tax, choose hours each round, say how hard you worked, and give the round's prize to the hardest worker. Everyone sees your income, never your hours.
3. **Bad Luck Season.** Hidden risk and worry cards, claims, cover, the gym and the wheel. Pool members can bar people they think are risky (a strict majority of the other members, at least two votes). Then a vote on compulsory cover.
4. **The Hiring Round.** Train or not, in secret; everyone takes a test. Each round one player is HireBot and gives out the complex and simple jobs; every seat judges equally often. Then the table votes a HireBot rule.
5. **Grand Finale: Rewrite the Rules.** Vote a tax and a minimum behind the veil, see every bank, propose changes and pay for yes votes; the final rules act on the coins earned since Episode 1. The result says whom you paid and how they voted (D-266).

**Rooms play Play.** "Play with friends" offers Play first (a whole life or one episode, 2 to 4 seats, a difficulty) and the economics mode second (D-257). Claims, calls, records, guesses and "Same table again" work in rooms as in solo play; each seat receives only its own view (D-258 to D-260). Play rooms have a **table chat** (D-265): up to 3 messages of 80 characters per player per round, on choice screens, seen by the whole table, never by bots. A message stays in the box until the server confirms it; if it is not sent (no connection, or refused), the page says "Not sent. Try again." with the reason and keeps the text (D-268). New messages show for 5 seconds on one strip above the players, so they never cover each other, a name or a face (D-270); the chat sheet shows the whole round. The host can turn chat off for the room, and anyone can mute another player on their own screen (D-269). There is no word filter. Solo play has no chat.

**Desktop.** From 1024 px wide, a Play screen has two columns: the stage on the left, the question, choices and main button on the right (D-263). Below that, the phone layout.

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

- The engine state is one serializable object. The UI only dispatches actions and renders `visibleState(state, 'you')`, which strips every Values card, private information, scores, and secret decisions. The multiplayer room server renders the same view for each seat (see below).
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

`npm run e2e` starts both servers itself and runs the room tests (three players in an economics room, three in a Play room, two in a Play room's chat). Set `PW_NO_ROOM=1` to run everything else without the room server.

**Configuration.** The site reads the room server's address from `VITE_ROOM_SERVER_URL` at build time; without it, the "Play with friends" button is hidden in production builds. The Worker accepts requests only from the origins listed in `ALLOWED_ORIGINS` in `server/wrangler.toml` (the production site, this project's Vercel previews, and localhost).

## Methods

**Scoring.** A player's score is their own money, added up over every round and level (V10, D-231). There are no secret goal cards, no guess points and no level points. Each bot is dealt a Values card (Egoist, Rawlsian, Utilitarian, Meritocrat) as a hidden personality: its own utility is still S = 0.5 x (W - H) + 0.5 x k x M (W own money, H the hardship penalty below 40 coins, M the card's metric, k its balancing scale), and this only drives its choices.

**Bots.** Bots choose by logit quantal response (McKelvey and Palfrey 1995) over certainty equivalents measured in score points (a coin of own money is one point for an Egoist and half a point for the other cards). The chance of choosing an option is proportional to exp(lambda x CE / 10), a fixed 10-point scale. With lambda = 2, a bot makes a 10-point mistake about 12% of the time and a 30-point mistake almost never. Each bot has constant absolute risk aversion over its round score, u(S) = (1 - exp(-a S)) / a with a = rho / 100, which is defined, increasing and concave at every score; rho is scaled down by a factor of 4 because the hardship line already supplies curvature. This matches the earlier utility's risk aversion only at a score of 50: below that, bots are now less risk averse (half as much at a score of 0), and above it more (about one and a half times at 100). In bot-only simulations the change moved the balance results by about 2 standard errors or less, which says nothing about how people treat risk. Expected values are computed by exact enumeration where the outcomes are few (Levels 1, 3 and 5) and by Monte Carlo from a separate random stream otherwise, so bot reasoning never changes game outcomes. Bots reason one level deep about others. They hold beliefs over other players' Values cards, updated by Bayes' rule after every public vote; messages move those beliefs by a fixed weight times the speaker's record of keeping their word, which is a rule of thumb, not a Bayesian update.

**Measurement.** Paid choices measure strategy. Unpaid questions about what is fair are asked separately and never change a score. In Level 5 each player sees how their own unpaid fair-tax answer moved after they learned their income, with no diagnosis: one person's change can come from new information, from the other players' votes, or from the rules adopted, as well as from the self-serving bias Babcock and Loewenstein (1997) describe. A slope across players uses human answers only and is shown only when at least 3 humans played. Computer players' fair-tax answers are programmed, so they are never counted as evidence.


**Reproducibility.** A game replays exactly from its seed and action log under the same rules. Every game records a hash of the engine code and of the parameters; saved games, downloaded records and multiplayer rooms refuse to continue under different rules. [DECISIONS.md](DECISIONS.md) records every design decision and parameter change.

**Balance.** `npm run sim` plays thousands of bot-only games and reports each statistic as mean ± bootstrap standard error over games, and checks every design target by code (pass or fail, and "at the bound" when within 2 standard errors of it). The balance targets are design targets chosen for the game. They are checked on the same bot tables the parameters were tuned on, so they show the game is balanced for these bots, not anything about people.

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
| V7 to V16 (December 2026) | One report per stage in `docs/` (V8_REPORT.md to V16_REPORT.md); decisions D-230 to D-272. Rooms play Play (V14), desktop layout, claims and calls from Episode 1 and room chat (V15), chat delivery, chat strip, chat controls and the E4b diagnosis (V16). **Human validation (Gates 1 and 2) has not been done.** |
| Tests | See the latest report in `docs/` for the counts: unit tests (Vitest, including the golden Study replays and the room privacy test), e2e at 360 px and desktop widths (including the 30-seed fit sweep), and the room specs run against a local room server. |

Open items for the author: the final name, the hosting location, and whether to add opt-in result sharing in Phase 2. The About screen will link to the source repository once there is one.
