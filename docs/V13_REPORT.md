# V13 report: the table remembers

Branch `v13` from `origin/v12` at `edf7217`. D-252 is settled (Amir accepts the bot lie figure; the human and pooled figures are the lie-success targets, both met in V12.1), so lying was not tuned. Decisions: D-253 to D-256 in DECISIONS.md.

**Stage result: every item is built. The multiplayer and versions e2e specs were NOT RUN: starting the local room server (`wrangler dev`) was denied by this session's permissions.**

## What changed

| Item | Result |
|---|---|
| 1 "Same table again" | Third button on the end screen of a single episode and of a life: new game, same bots, new seed (D-253). |
| 2 Solo bots remember you | Your own record from the last solo game on this device (localStorage, try/catch), at half weight when bots judge your claims; shown on your podium as "last k/m" (D-254). Not used in the Daily Life. |
| 3 Rooms | Nothing is stored across sessions; a room's records are its game's own (D-255). Rooms play Study rules today, so Play records do not appear there yet. |
| 4 Simulator | Bots that remember a liar call that player more; see below (D-256). |

## Do remembering bots change their calls on last game's liar? (D-256)

`sim/v13-memory.ts`. For each game a "last game" is played (same episode, own seed) by the scripted human as a LIAR and as HONEST (the policies of `sim/v12-calls.ts`); its record is what bots remember. "This game" is then played on one seed in five arms: the human is HONEST or LIAR now, with bots that remember nothing or the LIAR's last record, plus HONEST now with bots that remember the HONEST last record. Same seed in every arm, so differences are paired (mean ± SE over games). Episodes 2 to 4, 400 games per cell, 2/3/4 seats x EASY/NORMAL/HARD, near-miss replays skipped (G.2). The remembered liar records kept 16,029 of 29,186 claims (55%); the honest ones all of 26,494.

All cells pooled (n = claims; about 26,600 honest and 29,200 liar claims per arm):

| Human now | Bots remember | Human's claims called | Human's lies through | Human's episode money |
|---|---|---|---|---|
| HONEST | nothing | 2.1% ± 0.1 | | 153.6 ± 0.8 |
| HONEST | the liar record | 3.9% ± 0.1 | | 153.9 ± 0.8 |
| HONEST | the honest record | 1.2% ± 0.1 | | 153.4 ± 0.8 |
| LIAR | nothing | 21.1% ± 0.2 | 55.6% ± 0.4 | 123.1 ± 1.3 |
| LIAR | the liar record | 23.4% ± 0.2 | 52.9% ± 0.4 | 122.0 ± 1.3 |

Paired differences, memory minus no memory, per game:

| Case | Calls on the human per game | Human's money |
|---|---|---|
| Lied last game, honest now | +0.046 ± 0.003 | +0.4 ± 0.0 |
| Lied last game, lies again | +0.061 ± 0.004 | -1.1 ± 0.2 |
| Honest last game, honest now | -0.021 ± 0.001 | -0.2 ± 0.0 |

By cell, share of the human's claims a bot called (no memory / liar memory) and the paired change in calls per game:

| Seats | Difficulty | Honest now | Liar now | Liar now, change per game | Liar now, lies through |
|---|---|---|---|---|---|
| 2 | EASY | 0.6% / 1.9% | 14.5% / 17.5% | +0.077 ± 0.010 | 67.0% / 61.8% |
| 2 | NORMAL | 2.3% / 4.1% | 17.8% / 19.3% | +0.038 ± 0.009 | 61.2% / 60.7% |
| 2 | HARD | 3.5% / 4.1% | 22.7% / 22.8% | +0.003 ± 0.008 | 54.3% / 55.0% |
| 3 | EASY | 0.6% / 3.0% | 17.3% / 22.3% | +0.130 ± 0.012 | 62.7% / 54.9% |
| 3 | NORMAL | 1.5% / 3.7% | 22.2% / 23.8% | +0.041 ± 0.011 | 53.5% / 52.6% |
| 3 | HARD | 3.7% / 5.5% | 25.0% / 26.0% | +0.026 ± 0.011 | 47.8% / 46.6% |
| 4 | EASY | 0.9% / 3.6% | 17.4% / 24.0% | +0.200 ± 0.017 | 64.1% / 53.2% |
| 4 | NORMAL | 1.6% / 3.9% | 24.2% / 24.5% | +0.010 ± 0.014 | 48.3% / 50.7% |
| 4 | HARD | 4.1% / 5.5% | 28.0% / 28.9% | +0.026 ± 0.012 | 43.4% / 42.9% |

Reading: yes, remembering bots call last game's liar more, in every cell for an honest player now (wrong calls, which pay the player: +0.4 coins a game) and for a repeat liar in every cell (beyond 2 SE in 7 of 9). The effect is largest on Easy (+0.08 to +0.20 calls a game) and small on Normal and Hard, where bots already doubt a lying record from this game's claims. A remembered honest record lowers calls on an honest player (2.1% to 1.2%). The money effects are about a coin a game: memory changes who gets called, not the episode's outcome. These are bots and a scripted seat, not people.

Lie success under memory is not a target here. The human and pooled lie-success targets (V12.1) are measured in games without memory, and those games are unchanged: `npx tsx sim/v12-calls.ts --games 200 --players 2 --difficulty EASY --seed v12` reproduces the V12 table exactly (bot lies 89.4% ± 4.5 n=47, lying human 68.9% ± 1.8, honest minus liar 14.0 ± 1.6).

Speed check (G.2): 50 games at 4 seats NORMAL, Episode 2, 7 runs per game: 1.7 s. The confirming run took 1,216 s.

## Checks

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run build` (rules-version check) | pass, hash 204feb8addcf0579 current |
| `npm test` | 32 files, 291 tests pass (new: `tests/engine/play-memory.test.ts`, 7 tests); golden and plain-English pass |
| e2e without the room server (`PW_NO_ROOM=1`), includes the 30-seed fit sweep | 50 passed, 34 skipped (desktop skips the phone-only specs) |
| New e2e: `tests/e2e/table-remembers.spec.ts` | 2 pass: record kept, same bots with a new seed, "last k/m" on the podium, summary fits 360 x 760; the Daily Life ignores the record |
| e2e `multiplayer.spec.ts` and `versions.spec.ts` (G.3) | NOT RUN: starting `npx wrangler dev` locally was denied by this session's permissions. The multiplayer spec gains a check that no device holds a claim record after a room game; it has not run. |
| Walkthrough 375 x 760, Episodes 1 to 5 (4 seats NORMAL) and a life (`playtest-2`, 4 seats NORMAL) | all PASS |

## Needs Amir

- Run the multiplayer and versions specs with the local room server (they were not run here).
- The Daily Life ignores the remembered record so every player gets the same daily game (D-254).
- Rooms play Study rules, so Play's claim records do not show in rooms yet (D-255).
- The end screens now have three buttons in one row with smaller text.
- `PLAY.MEMORY_WEIGHT` = 0.5 is the owner's number; it was not tuned.

## Appendix: commands

```
npx tsx sim/v13-memory.ts --games 50 --players 4 --difficulty NORMAL --episodes 2 --seed speed
npx tsx sim/v13-memory.ts --games 400 --seed v13      # raw output: docs/sim-baselines/204feb8addcf0579/v13-memory.txt
npx tsx sim/v12-calls.ts --games 200 --players 2 --difficulty EASY --seed v12
PW_EXECUTABLE=/opt/pw-browsers/chromium PW_NO_ROOM=1 npx playwright test --trace off
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --episode N --width 375
```

Rules hash: `204feb8addcf0579`

Human validation: NOT DONE
