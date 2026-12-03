# V12 report: claims become risky

Branch `v12`, made from `v11` at `d94a2e4` (rules hash before: `392bba66f1a2bf68`). Only Play changed. Study is untouched and `tests/engine/golden.test.ts` passes. Decisions: D-247 to D-249.

Every number here comes from bots and a scripted human seat. It describes them, not people.

**Stage result: one target is not met.** Bot lies get through 69% to 91% of the time; the target was 30% to 60%. Per the stop rule, this stage is pushed with this report and V13 was not started.

## Why bot calls were turned off (read first, as asked)

Sources: D-194 (AUTORUN H1 to H5), D-228, and the AUTORUN report rows H3 to H5.

In AUTORUN round 4, bots called with one rule: call the claim you doubt most when the bet's expected value is positive. The doubt came from Bayes' rule using the speaker's personality (Chet lies often) and record. Four sweeps found bot calls right only 0% to 18% of the time (target 40% to 70%). The reason, as D-194 put it: "the call risk works (bots almost stop lying), but callers cannot see that, so they keep calling true claims." Once calls existed, Chet told the truth, but others still read him as a liar from his personality and lost their stakes. Bot calls were switched off (`CALL_BOTS: false`) so an honest human could not farm wrong bot calls. D-228 kept them off and the game said so ("Only you can call: bots never do").

What V12 changes so this does not repeat:

1. A caller's honesty prior allows for deterrence. A less-than-honest speaker is read as lying only a share of the time (`CALL_LIE_SHARE`, by episode).
2. Each personality has its own rule (below).
3. A speaker predicts calls from the table's average doubt, which is what the audience poll shows. Before, it used each caller's private beliefs, so it lied only where it knew nobody would call.

## The call rules (D-247)

Each bot reads every claim this round. Its doubt is the chance the claim is false, from what its own seat knows: its own beliefs from public facts, the speaker's public personality and the speaker's public record. It looks at the claim it doubts most.

| Bot | Rule |
|---|---|
| Chet | Calls only when the expected coins are positive: doubt above stake / (stake + payout) = 1/3 |
| Dot | Like Ugo, but most suspicious of effort claims (Episode 2) and training claims (Episode 4): the odds that such a claim is false are multiplied by 3 |
| Ugo | Calls with a chance that rises with doubt: 1 / (1 + exp(-(doubt - 0.5) / 0.1)), so half the time at a doubt of 0.5 |
| Marigold | Trusts easily: the same curve centred at 0.8 and steeper (0.05), so she calls only when nearly sure |

The chance is drawn from a hash of the seed and the moment, so no random stream moves. In a life, bots call from Episode 3, when calling is first shown to the player. In Episode 4 only HireBot calls, as before. The human still cannot call in Episode 5 (D-233).

## Confidence stakes (D-248)

The call bubble now offers 5, 10 or 20 coins. A caught lie pays twice the stake; a wrong call pays the stake to the claimant. Bots stake by doubt: 20 at 0.8 or more, 10 at 0.6 or more, 5 below.

Compared with today's fixed price (500 games, 3 seats NORMAL, same seeds; sweep 1 against sweep 3):

| | Fixed 10 | Stakes 5 / 10 / 20 |
|---|---|---|
| Bot lies that get through | 91.0% ± 1.0 | 91.0% ± 1.0 |
| Lying human's lies that get through | 53.9% ± 1.2 | 53.9% ± 1.2 |
| Bot calls right | 61.7% ± 1.0 | 61.7% ± 1.0 |
| Honest minus liar, human's episode coins | 17.7 ± 1.0 | 31.1 ± 1.9 |

The stake does not change who calls, only how much moves. No target got worse, so stakes are on by default.

## Simulator results

Measures (`sim/v12-calls.ts`):

- **Lie success**: lies that nobody called that round, divided by lies.
- **Bot call accuracy**: bot calls on a false claim, divided by bot calls.
- **Honest minus liar**: a scripted human seat plays every decision with the timeout rule, except its claims. HONEST always tells the truth. LIAR always makes the best-sounding claim (Episode 2 "a lot", Episode 3 "low risk", Episode 4 "I trained"). The same seeds are played both ways. Episodes 2 to 4 only: Episode 1 claims are promises about a later vote, and in Episode 5 the human makes no claims (D-233).

Commands (run in a checkout of `v11` for "before" and of this branch for "after"):

```
npx tsx sim/v12-calls.ts --games 200 --players 2 --seed v12
npx tsx sim/v12-calls.ts --games 200 --players 3 --seed v12
npx tsx sim/v12-calls.ts --games 200 --players 4 --seed v12
```

Each runs EASY, NORMAL and HARD, Episodes 1 to 5 bot-only and Episodes 2 to 4 with the human seat. 200 games per cell, 1,800 per episode in all.

| Seats | Difficulty | Bot lies through (before / after) | Lying human's lies through (before / after) | Bot calls right (after) | Honest minus liar, coins (before / after) |
|---|---|---|---|---|---|
| 2 | EASY | 100% (n=88) / 89.4% ± 4.5 (n=47) | 100% / 68.9% ± 1.8 | 68.4% ± 2.6 | -1.6 ± 0.3 / 14.0 ± 1.6 |
| 2 | NORMAL | 100% (n=158) / 88.8% ± 3.2 (n=98) | 100% / 63.7% ± 1.8 | 66.8% ± 2.4 | -1.1 ± 0.2 / 14.7 ± 1.5 |
| 2 | HARD | 100% (n=225) / 69.5% ± 4.2 (n=118) | 100% / 55.7% ± 1.9 | 61.2% ± 2.1 | -1.3 ± 0.3 / 17.3 ± 1.6 |
| 3 | EASY | 100% (n=328) / 91.0% ± 2.0 (n=200) | 100% / 65.0% ± 1.7 | 69.5% ± 1.8 | -1.1 ± 0.4 / 28.6 ± 2.9 |
| 3 | NORMAL | 100% (n=447) / 90.4% ± 1.8 (n=261) | 100% / 55.2% ± 1.8 | 62.2% ± 1.6 | -1.3 ± 0.4 / 29.9 ± 2.9 |
| 3 | HARD | 100% (n=734) / 87.4% ± 1.6 (n=429) | 100% / 48.8% ± 1.9 | 50.3% ± 1.4 | -0.6 ± 0.4 / 32.6 ± 3.0 |
| 4 | EASY | 100% (n=307) / 91.0% ± 2.3 (n=156) | 100% / 62.9% ± 1.7 | 63.2% ± 1.4 | -1.4 ± 0.6 / 41.8 ± 4.2 |
| 4 | NORMAL | 100% (n=616) / 91.3% ± 1.5 (n=332) | 100% / 47.2% ± 1.8 | 50.9% ± 1.3 | -0.2 ± 0.6 / 42.5 ± 3.9 |
| 4 | HARD | 100% (n=974) / 85.5% ± 1.6 (n=509) | 100% / 44.4% ± 1.8 | 44.3% ± 1.1 | -1.7 ± 0.7 / 47.0 ± 4.3 |

Against the targets: honest players are not worse off in 9 of 9 cells (before: worse off beyond 2 SE in 7 of 9). A lying human's lie success is inside 30% to 60% in 5 of 9 cells (above it at 2 seats EASY and NORMAL, 3 seats EASY and 4 seats EASY). Bot lie success is inside 30% to 60% in 0 of 9 cells. Bot calls are right 44% to 70% of the time.

Before V12, no lie was ever called, so every lie got through, and honest players were worse off than liars.

### By episode (after, all cells pooled)

| Episode | Bot lies through | Bot claims called | Bot calls right | Lying human's lies through |
|---|---|---|---|---|
| 1 | 98.2% ± 0.7 (n=325, 4 seats; 100% at 3 seats, none at 2) | 0.5% to 1.0% | 0 of 29 at 2 and 3 seats, 16.2% ± 6.1 at 4 | (no human claims scripted) |
| 2 | 68.8% to 78.2% | 2.8% to 4.3% | 70.1% to 81.7% | 10.5% to 34.7% |
| 3 | 93.2% to 94.7% (none at 2 seats) | 1.1% to 3.4% | 31.8% to 36.8% | 82.6% to 93.0% |
| 4 | few bot lies (3, 2 and 59) | 2.7% to 3.9% | 24.2% to 42.9% | 67.0% to 69.8% |
| 5 | 79.4% to 96.8% | 2.3% to 12.8% | 4.2% to 12.3% | (the human makes no claims, D-233) |

Ranges are over the 2, 3 and 4 seat runs. Lies that can be checked (Episode 2 income, Episode 4 test) are caught; lies nobody can check (Episodes 1, 3, 5) mostly get through, and bot calls there are mostly wrong.

### The project's older lie-success measures

The episode simulators already report a "lie success" that means the lie paid off (for example, Episode 4: claimed training while untrained and got the complex job). Commands, before (v11) and after (v12), same seeds:

```
npx tsx sim/run.ts --ruleset PLAY --mode EPISODE --episode N --games 500 --players 3 --difficulty NORMAL --seed v12m
```

This run used the settings of sweep 1 (stakes off; Episode 1 and 5 lie shares 0.05 and 0.1). Stakes do not change who calls (see above).

| Episode | Measure | Before | After |
|---|---|---|---|
| 1 | broken promise whose real vote won (target 50% to 75%) | 80.3% ± 2.5 (n=218) | 66.2% ± 5.7 (n=68) |
| 2 | overclaimed effort and won the prize (target 50% to 75%) | 26.6% ± 2.7 (n=271) | 21.7% ± 4.9 (n=69) |
| 3 | liar covered in the first round a bar vote can act on (target 50% to 75%) | 81.2% (n=138) | 83.6% (n=67) |
| 4 | claimed training untrained and hired complex | no bot lies | no bot lies |
| 5 | claimed yes, got a payment, voted no (target 30% to 75%) | 36.2% ± 5.5 (n=94) | 87.5% ± 5.4 (n=40) |

Bots lie about a third as often as before. **Pre-existing gate failure:** Episode 2's E2 check (claimers overstate effort on average) fails before and after on these seeds: -0.011 ± 0.020 hours before, -0.171 ± 0.015 after. Bots now overclaim less because it gets called. Every other gating check passes before and after.

### Tuning

Sweeps, 500 games, 3 seats NORMAL, seeds `v12s` (`--players 3 --difficulty NORMAL --games 500 --seed v12s`, with `--play` overrides):

| Sweep | Change | Bot lies through | Lying human through | Bot calls right | Honest minus liar |
|---|---|---|---|---|---|
| 1 | as described, Episode 1 and 5 lie shares 0.05 and 0.1, stakes off | 91.0% | 53.9% | 61.7% | 17.7 ± 1.0 |
| 2 | Episode 1 and 5 lie shares 0.02 and 0.03 (kept) | 91.3% | 53.9% | 63.4% | 17.7 ± 1.0 |
| 3 | sweep 1 with confidence stakes | 91.0% | 53.9% | 61.7% | 31.1 ± 1.9 |
| 4 | lower lines (Ugo and Dot 0.35, Marigold 0.7), Episode 5 share 0.3 | 87.3% | 47.3% | 43.1% | 20.1 ± 1.1 |

Before the sweeps, development runs of 30 games at 4 seats NORMAL (seed `t1`) were used to find the D-194 failure again and test the fixes. They are not counted as sweeps. Deviation from RUNPLAN A.6 [AUTORUN, review]: a 500-game run at 4 seats takes about 50 minutes here, so sweeps used 3 seats, and the confirming run is the 9-cell after table above (200 games per cell, 1,800 per episode), not one 2,000-game cell.

## Checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run build` (includes the rules-version check) | pass |
| `npx vitest run` | 30 files, 283 tests pass (new: `tests/engine/play-calls-v12.test.ts`, 6 tests) |
| `tests/engine/golden.test.ts` | pass |
| `tests/engine/plain-english.test.ts` | pass |
| e2e: `PW_EXECUTABLE=/opt/pw-browsers/chromium PW_NO_ROOM=1 npx playwright test --trace off` | 18 passed, 2 skipped |
| e2e multiplayer and versions specs | NOT RUN: they need Amir's local room server |

Test changes: the call e2e test now also checks the three stake buttons, that the open bubble fits 360 x 760, and a large-stake call. `tests/engine/play-calls.test.ts` has an updated comment only.

### Fit at 360 x 760

Walkthroughs (`PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY ...`): Episodes 1 to 5 at 4 seats NORMAL pass. Lives pass at 2 seats HARD, 3 seats EASY and 4 seats NORMAL (seed `playtest-1`), and at 4 seats NORMAL on seeds `daily-2026-12-03` to `daily-2026-12-06` and `playtest-3`. Seed `playtest-2` has one over-tall screen (Episode 4 round 3 hire screen, 782 px); on v11 the same seed has two (that screen at 802 px and an Episode 3 screen at 788 px). A bot call on you first added a row to the next screen's "Last round" box and pushed one screen to 776 px; the call money now goes on your claim's row, which already says whether you were called.

## Needs Amir

- The bot lie-success target is not met (D-249). Choose: accept it as a property of rational bots, give callers more to read in Episodes 1, 3 and 5, or let a caught Episode 5 lie lose its payment (an economic change).
- Bots now call the human in Episodes 3 to 5 of a life and in every single episode. The solo-only wording ("Only you can call") no longer shows.
- Confidence stakes are on by default (D-248).
- The `CALL_LIE_SHARE` values are tuned numbers, not derived ones.
- Episode 2's E2 gate fails before and after on the `v12m` seeds at 3 seats NORMAL.

Rules hash: `a32ade4d71a6d52e` (V12)

## V12.1

Owner's follow-up on the same branch. Three parts: every Play screen fits 360 x 760 on many seeds, the bot lie target is redefined to claims a caller has evidence about, and a summary line explains why unchecked promises go uncalled.

**Stage result: the evidence-based bot lie target is not met.** Bot lies on checkable claims get through 62.5% to 87.8% of the time (target 30% to 60%), above the range in all 9 cells. Per the owner's instruction, v12 is pushed and V13 was not started.

### Screen fit (D-250)

`tests/e2e/fit-sweep.spec.ts` is now part of the e2e suite (mobile-360 project). It plays 30 seeds: `playtest-1` to `playtest-10`, `daily-2026-12-01` to `daily-2026-12-10`, `fit-a` to `fit-j`. Each seed plays three lives (2, 3 and 4 seats) and all five single episodes. Difficulty and seat count rotate with the seed, so every pair is covered; `playtest-2` plays the 4-seat NORMAL life that had a known overflow. A screen still taller than the viewport 300 ms after render fails the test. `FIT_SEEDS=n` runs the first n seeds.

```
PW_EXECUTABLE=/opt/pw-browsers/chromium PW_NO_ROOM=1 npx playwright test tests/e2e/fit-sweep.spec.ts --trace off --project=mobile-360
```

Before the fixes, 8 screens on 6 seeds were too tall:

| Seed | Run | Screen | Height |
|---|---|---|---|
| playtest-2 | life 4 seats NORMAL | Ep4 R3 hire | 782 px |
| playtest-5 | life 3 seats EASY | Ep3 R4 events | 764 px |
| playtest-9 | life 4 seats HARD | Ep3 R3 claim | 779 px |
| daily-2026-12-02 | life 3 seats NORMAL | Ep3 R2 bar vote | 762 px |
| fit-e | life 2 seats NORMAL | Ep3 R4 claim | 773 px |
| fit-f | life 4 seats NORMAL | Ep3 R3 bar vote | 812 px |

(An earlier rotation of the same seeds also found Ep3 claim screens at 773 to 776 px at 2 seats EASY; the same fix covers them.)

Fixes, layout and wording only:

- With cover bought, the Episode 3 "Last round" box no longer adds "Luck: the wheel hit you, but cover paid. 0": the cover row already says what the wheel did.
- The stage's fit steps gain a fourth step after the three character sizes: the "Last round" note above the rows keeps one line and the box's padding tightens.
- Episode 3's bar help is shorter: "It needs over half the others' votes, and at least two." The rules panel keeps the full rule.

After: 30 of 30 seeds pass (3.2 min at 4 workers).

### Lie success split by evidence (D-252)

Evidence claims: Episode 2 effort (against the income everyone sees) and Episode 4 training (against the test meter). Unverifiable: Episode 1 and 5 vote promises, Episode 3 risk cards; reported with no target. Nothing about callers, calls or the cost of a caught lie changed. Same commands and seeds as V12:

```
npx tsx sim/v12-calls.ts --games 200 --players 2 --seed v12
npx tsx sim/v12-calls.ts --games 200 --players 3 --seed v12
npx tsx sim/v12-calls.ts --games 200 --players 4 --seed v12
```

The 4-seat run was stopped by a time limit during its HARD cell; that cell was run alone with the same seeds (`--players 4 --difficulty HARD`; seeds are per cell, `v12-<episode>-<seats>-<difficulty>-<game>`), and its other numbers match the V12 table (bot lies 85.5% (n=509), honest minus liar 47.0 ± 4.3).

| Seats | Difficulty | Evidence: bot lies through | Evidence: lying human | Evidence: pooled | Unverifiable: bots | Unverifiable: lying human |
|---|---|---|---|---|---|---|
| 2 | EASY | 87.8% ± 5.1 (n=41) | 49.1% ± 2.5 | 52.7% ± 2.4 | 100% (n=6) | 98.9% ± 0.6 |
| 2 | NORMAL | 87.5% ± 3.5 (n=88) | 44.1% ± 2.4 | 51.6% ± 2.2 | 100% (n=10) | 94.8% ± 1.4 |
| 2 | HARD | 66.0% ± 4.7 (n=103) | 38.9% ± 2.3 | 44.1% ± 2.1 | 93.3% ± 6.4 (n=15) | 84.9% ± 2.3 |
| 3 | EASY | 71.4% ± 6.5 (n=49) | 43.2% ± 2.3 | 46.0% ± 2.2 | 97.4% ± 1.3 (n=151) | 97.7% ± 0.9 |
| 3 | NORMAL | 64.6% ± 5.9 (n=65) | 36.2% ± 2.3 | 39.8% ± 2.2 | 99.0% ± 0.7 (n=196) | 83.8% ± 2.2 |
| 3 | HARD | 71.7% ± 4.4 (n=106) | 27.8% ± 2.2 | 37.0% ± 2.1 | 92.6% ± 1.5 (n=323) | 78.9% ± 2.4 |
| 4 | EASY | 80.9% ± 5.7 (n=47) | 44.1% ± 2.1 | 47.1% ± 2.1 | 95.4% ± 2.0 (n=109) | 96.6% ± 1.0 |
| 4 | NORMAL | 62.5% ± 8.6 (n=32) | 31.4% ± 2.0 | 33.2% ± 2.0 | 94.3% ± 1.3 (n=300) | 78.5% ± 2.5 |
| 4 | HARD | 75.4% ± 5.7 (n=57) | 27.2% ± 2.0 | 32.2% ± 2.0 | 86.7% ± 1.6 (n=452) | 72.3% ± 2.6 |

The lying human's unverifiable lies are Episode 3 only (the scripted human makes no Episode 1 or 5 claims).

Against the 30% to 60% target on evidence claims: bots 0 of 9 cells (62.5% to 87.8%; two cells, 4 seats NORMAL and 3 seats NORMAL, are within 1 SE of 60%); lying human 7 of 9 (27.2% and 27.8% at the HARD 4 and 3 seat cells are below); bots and human pooled 9 of 9 (32.2% to 52.7%). The owner named the bot lie target, so the bot figure decides: **not met**.

Why: bots seldom lie on evidence claims (in Episode 2, about 2% to 3% of bot claims; in Episode 4, 2 to 59 bot lies per 1,800 games), and a bot lies only when its forecast of the call risk says the lie pays. The few lies it tells are the ones the table is least likely to call, such as an effort claim its income does not contradict. The scripted liar always overclaims, even when its income gives it away, and is caught far more (Episode 2: 10% to 35% through). Pushing bot evidence lies into range would mean changing how bots choose to lie (lying where they expect a call), which the owner's instruction did not ask for; the stop rule applies.

### "Why no call" (D-251)

When a lie nobody could check got through uncalled this episode (an Episode 1 or 5 vote promise, an Episode 3 risk card), the summary's More view adds one row, "Why no call": "Nobody could check that promise, so nobody called it." (Episode 3: "Nobody could check a risk card, so nobody called that lie."). The flag is computed from the claim log and the calls when the episode ends, so nothing new is shown during play. Test: `tests/engine/play-unchecked.test.ts`.

### Checks (V12.1)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run build` | pass |
| `npx vitest run` | 31 files, 284 tests pass (new: `play-unchecked.test.ts`, 1 test; the rules hash was regenerated) |
| `tests/engine/golden.test.ts` | pass |
| `tests/engine/plain-english.test.ts` | pass |
| e2e: `PW_EXECUTABLE=/opt/pw-browsers/chromium PW_NO_ROOM=1 npx playwright test --trace off` | 48 passed, 32 skipped (30 of them the fit sweep on the desktop project, which sweeps the phone width only) |
| e2e multiplayer and versions specs | NOT RUN: they need Amir's local room server |

The rules hash changed because the episode result gains the `unchecked` flag (`src/engine/play/table.ts`, `src/engine/engine.ts`). No bank, bot decision, call or random draw changed: the V12 simulator numbers above reproduce the V12 table on the same seeds.

### Needs Amir (V12.1)

- The evidence-based bot lie target is not met (D-252). Choose: accept it (bots lie rarely on checkable claims and pick safe spots; pooled with a lying human it is in range), set the target on the human or pooled figure, or change how bots choose to lie.
- The fit sweep adds about 3 minutes to the e2e suite at 4 workers.
- The fourth fit step shortens the "Last round" note to one line on the fullest screens; the cut text is the note's tail (for example "The table voted: Keep the market.").
- V13 was not started.

Rules hash: `86e702db2c0dc4b6`

Human validation: NOT DONE
