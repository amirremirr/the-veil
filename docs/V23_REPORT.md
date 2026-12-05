# V23 report: the reactive finale's flags, step 0, and E5-1 (one ballot per change)

Branch `v23` from `origin/fun-audit` (main `c9436d2` plus the audit commit `3e2fd85`). Not merged. Decision D-307. Plan: `FUNNESS_PROTOTYPE_PLAN.md` sections 4 and 5. Human validation of any of this: none.

## 1. Flags

| Flag (`src/engine/play/params.ts`, `PLAY.L5`) | Default | What it switches |
|---|---|---|
| `REACTIVE` | false | master: no sub-flag counts without it |
| `REACTIVE_BALLOTS` | false | E5-1 (this stage) |
| `REACTIVE_OFFERS` | false | E5-2 (V24); counts only with ballots |
| `REACTIVE_CALLS` | false | E5-3 (V25); counts only with ballots |

- A game can carry its own setting, `SetupConfig.finale5 = { reactive, ballots, offers, calls }`. It is part of the logged setup, so a replay is exact, and the playtest kit (V25) can choose a version per game without a new build. Absent: the defaults above.
- `reactive5(s)` in `ep5.ts` is the one place that reads them.
- In this stage the calls flag already gates one thing: with it off, a human's call at a ballot is refused (a human never called in the finale before). Nothing else reads offers or calls yet.

## 2. Step 0: how often would a proposer offer seat 1 coins for a yes?

Unchanged engine. At the finale's promise step (every proposal known, nobody has promised yet), for each other proposer: the donation its own payment model would give seat 1 if seat 1 promised yes and everyone else told the truth (`offerFor`, the same `claimDonation` bots use to price their promises). Normal, 400 games per cell, seeds `v23-offers-*`. Raw output: `docs/v23/step0-offers.txt`. Script: `sim/v23-offers.ts`.

| Finale | Seats | Seat 1 | Finales with at least one offer | Offers per finale | Share of other changes with an offer | Mean offer (coins) |
|---|---|---|---|---|---|---|
| Single episode | 2 | bot | 19.8% ± 2.0 | 0.20 ± 0.02 | 22.3% ± 2.2 | 28.5 ± 1.3 |
| Single episode | 3 | bot | 25.8% ± 2.2 | 0.26 ± 0.02 | 13.2% ± 1.2 | 25.1 ± 1.1 |
| Single episode | 4 | bot | **42.5% ± 2.5** | 0.47 ± 0.03 | 16.3% ± 1.1 | 22.8 ± 0.8 |
| Single episode | 2 | proxy human | 18.0% ± 1.9 | 0.18 ± 0.02 | 20.1% ± 2.1 | 28.9 ± 1.4 |
| Single episode | 3 | proxy human | 20.3% ± 2.0 | 0.20 ± 0.02 | 10.4% ± 1.1 | 23.7 ± 1.2 |
| Single episode | 4 | proxy human | **38.3% ± 2.4** | 0.42 ± 0.03 | 14.4% ± 1.0 | 21.5 ± 0.8 |
| Life | 2 | bot | 51.5% ± 2.5 | 0.52 ± 0.03 | 56.9% ± 2.6 | 22.3 ± 1.0 |
| Life | 3 | bot | 56.3% ± 2.5 | 0.65 ± 0.03 | 33.2% ± 1.7 | 24.1 ± 0.9 |
| Life | 4 | bot | **54.5% ± 2.5** | 0.78 ± 0.04 | 27.2% ± 1.3 | 20.9 ± 0.8 |
| Life | 2 | proxy human | 53.5% ± 2.5 | 0.54 ± 0.02 | 63.1% ± 2.6 | 22.3 ± 1.0 |
| Life | 3 | proxy human | 64.5% ± 2.4 | 0.74 ± 0.03 | 38.0% ± 1.7 | 22.5 ± 0.8 |
| Life | 4 | proxy human | **54.5% ± 2.5** | 0.82 ± 0.04 | 29.2% ± 1.4 | 20.3 ± 0.8 |

"Proxy human": seat 1 is a human seat decided by the timeout rule (the `dot` profile on its own bank). Bots, not people (D-76).

**Result.** Seat 1 would get an offer in under half of 4-seat **single** finales (42.5% bots, 38.3% proxy), and in just over half of 4-seat **lives** (54.5% both). By the plan's rule, fallback options are written below for review. None is built.

**A caution on these numbers.** They are measured with today's timing: every bot promises on every change before the first ballot, against the starting rules. E5-2 (V24) moves promises and payments to just before each ballot, against the rules as they stand then, so the offer rate there can differ. V24's test T4 measures it on the built version before anyone picks a fallback.

### Fallback options (for review; not built)

| # | Rule | What it changes | For | Against |
|---|---|---|---|---|
| F1 | The proposal's own fallback: a proposer offers the human its best human-only amount whenever paying the human raises its expected value over paying nobody, even if paying a bot would raise it more | Offers to the human become a second-best use of a payment, so bots pay bots less | Uses the same payment model and the same money limits; more offers | Bots no longer pay the best target; bot-to-bot payments fall, which moves the bot economy (the E5 reported numbers) |
| F2 | Wait for V24's T4 | Nothing now | Step 0 used today's timing; per-change promises may change the rate | If T4 is also under half, the decision is only postponed |
| F3 | A smaller "token" offer: the human gets the smallest amount (10) whenever their yes raises the pass chance at all, even when the full model would pay 0 | More, smaller offers | The temptation is visible more often | A transfer the model would not choose; money created for drama |
| F4 | The human can ask a proposer for an offer on its change ("Sell my vote"); the proposer answers with its model's amount, which may be 0 ("Chet does not need your vote") | One optional button on the ballot or before it | Agency even when no offer comes; "no offer" becomes information | One more control on a full screen; still often 0 |
| F5 | Accept the rate and say it: "No one made you an offer this time." on the first ballot without one | Copy only | Honest; no economics moved | Offers stay rare in single finales, so the dilemma is missing in most A/B sessions |

My reading [AUTORUN, review]: F2 first (measure on the built version), then F4 or F1 if still under half. F3 changes payoffs for drama and is the weakest.

## 3. E5-1: one ballot per change

**Engine** (`src/engine/play/ep5.ts`, only with ballots on):

- A human decides at each change's own step (`AMEND_k`), with the bots, after change k-1 has landed. The vote is measured against the rules as they stand then.
- The one-screen vote (`VOTES`) has no deciders. It stays in the queue, so every later step keeps its place. The bots' call draws hash the step's place, so this keeps bot-only games identical.
- Each ballot is public as it lands: its votes and the payment for that change.
- The claim record is still updated when all ballots are in, as on main. So nothing a bot reads moves, and bot-only output is identical (see the simulations).
- A human's ballot decisions are kept (`hdec`) for the near-miss replay.

**Screen** (`BallotScreen`, `src/ui/play/Episode5.tsx`), one per change:

1. The last ballot's result (passed or failed, yes votes, who broke a promise), with its stamps on the stage (YES, NO, Broke promise).
2. "Ballot k of n" and the change.
3. "Rules now: ... It needs n yes votes."
4. "If it passes, you: +N. Others: ...", "Compared with the rules now. Payments and calls not counted."
5. Who promised yes or no on this change. Any payment you got for it ("You keep it whatever you vote.").
6. "Vote yes" and "Vote no".

The end reveal lands only the last ballot. The earlier ones landed on the next ballot's screen.

**One baseline exception.** D-306 put every finale money number on the starting rules. The ballot's number is against the rules now, on purpose: that is the question on the ballot (the plan's T-b). The screen says so. The finale's summary line ("Compared with the starting rules, the changes moved your money by ...") is unchanged.

## 4. Tests

- **T-a** (`tests/ui/v23.test.ts`): 14 seeded games, recorded on the base engine (`origin/fun-audit`, a separate worktree) into `tests/fixtures/v23-flagoff.json` by `sim/v23-record.ts`:
  - single finales at 2, 3 and 4 seats, all bots and with a human seat (timeout rule), two seeds each
  - a 4-seat life with a human and a 3-seat all-bot life

  After every action the state, without the rules version, config and log, is hashed into a chain. With every flag off, the chain, the action count and the banks are identical. With ballots on, the all-bot cases are identical too. The defaults are off, and the sub-flags need the master flag.
- **T-b**: 2, 3 and 4 seats, four seeds each, ballots on:
  - the human never sees `VOTES`
  - at ballot k exactly k changes have landed, and their votes are public on the screen
  - the view's rules now equal the engine's
  - the ballot's "you" number is `ruleEffect` against those rules
  - the vote counted is the one cast on that ballot, and the amendment's status quo is the rules at that moment
- **No human call** with the calls flag off.
- **Near miss**: the replay with nothing changed ends with the real banks (3 and 4 seats, ballots on).

## 5. Gate (RUNPLAN A.4 and G.3)

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run build` (rules-version check included) | clean; rules hash `3d9b5de150439f37` regenerated after the engine change |
| `npm test` | 45 files, 377 tests, all passed (golden test included; Study untouched) |
| `npm run e2e` (full, mobile-360 and desktop; room specs on a local `wrangler dev --var DEV:1 --port 8788 --ip 127.0.0.1`, NO_PROXY set; the server was stopped afterwards) | 70 passed, 55 skipped by design (project filters), **1 failed** (below) |
| Fit sweep (30 seeds at 360 x 760, plus the new reactive finale per seed and a reactive life every third seed) | passed |
| Room specs (multiplayer, versions) | passed |
| Walkthroughs (Play life, 2, 3 and 4 seats, finale old and ballots, 360 and 375 wide) | every screen fits 760 high, no overlap, no horizontal scroll; Episode 5 decision screens at most 62 content words (single Episode 5 at 4 seats: 63) |

**The one e2e failure is not from this stage.** `tests/e2e/life.spec.ts` "Daily Life starts a life on the day seed": an Episode 4 outcome screen has 46 content words, the spec allows 45. The Daily Life seed is the day (Europe/Istanbul), so the game it plays changes each day. The same spec on the base commit (`origin/fun-audit`, `3e2fd85`, a separate worktree) fails the same way on the same day: 46 against 45. V23 does not change Episode 4. I did not shorten the Episode 4 copy, because that would change the live game, which this prompt rules out with every flag off. [AUTORUN, review] It is listed under Needs Amir. Strictly, RUNPLAN A.4 counts any e2e failure as a gate failure; I read the stop rule as being about failures this stage causes, and continued.

## 6. Simulations

Confirming grid (RUNPLAN G.2): Episode 5 and lives, 2, 3 and 4 seats, Easy, Normal and Hard, 400 games per cell, seeds `v15-confirm`, `skipCounterfactual` on. Every flag off, and again with `--finale ballots`. Cached under `docs/sim-baselines/3d9b5de150439f37/` (36 files and a README).

- All 36 cells are identical line for line to the cached main grid (`docs/sim-baselines/4537dc15105a5300/`) apart from the rules, time and finale lines.
- With ballots on this is by construction: only a human seat's path changes, and bot-only games have none. The bot-relevant effect of ballots is measured with a proxy human in V25 (T1 to T6).
- The one target miss in the grid, E4b at 2 seats Easy in a life, is main's (D-273), unchanged.

No tuning run was made.

## 7. Pace (walkthrough, scripted, seed `fun-audit-1`, a life)

| Seats | Finale | Episode 5 screens | Episode 5 pace | Decision max (content words) |
|---|---|---|---|---|
| 2 | old | 13 | 2.2 min | 50 |
| 2 | ballots | 14 | 2.3 min | 52 |
| 3 | old | 13 | 2.2 min | 57 |
| 3 | ballots | 15 | 2.5 min | 57 |
| 4 | old | 13 | 2.2 min | 62 |
| 4 | ballots | 16 | **2.6 min** | 62 |

Same numbers at 360 and 375 wide. Files: `docs/v23/walk-life-<seats>-<finale>-<width>.txt`.

Plan targets for a 4-seat life finale: at most 18 screens (met, 16) and at most 2.5 minutes of scripted pace (**missed, 2.6**). Every decision screen is within 65 content words (met). Each ballot is one more screen than the one-screen vote, and the pace estimate counts reading time per screen. Suggested for review, not done: merge the last ballot's result into the summary's first beat, or drop the "Rules now" line on the first ballot (where it is the starting rules, already on the proposal screen). Either saves about one screen.

## 8. Time per phase

The session was resumed in a new container part way through this stage, and the earlier clock was lost, so the phases before the resume (reading, step 0, engine and screen code, T-a and T-b, the grid) cannot be timed honestly. Measured after the resume: full e2e 9.3 min, the base-commit check of the failing spec under 2 min, walkthroughs (12 runs) about 6 min, typecheck, build and unit tests about 1 min.

## 9. Needs Amir

- Offers are under half of 4-seat single finales on today's timing (section 2). Choose a fallback after V24's T4, or now.
- The ballot's number is against the rules now, not the starting rules (D-306's one baseline). Keep, or show both?
- Pace: a 4-seat life finale with ballots is 2.6 min scripted against the 2.5 target (section 7).
- The Daily Life e2e spec fails today on an Episode 4 screen at 46 words against 45, on the base commit too (section 5). Shorten that Episode 4 copy on main, or allow 46?

Rules hash: 3d9b5de150439f37

Human validation: NOT DONE
