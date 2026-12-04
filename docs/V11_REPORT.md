# V11 report: read the table

Branch `v11`, made from `origin/v9` at `f0f0d5e` (rules hash before: `91a416e3dc61f25d`). Only Play changed. Study is untouched and `tests/engine/golden.test.ts` passes. Decisions: D-242 to D-246. No new screen: every addition sits on a screen that already existed.

Nothing here was tried by a person. The checks below are tests, walkthroughs and bot simulations.

## Summary

| Item | Result |
|---|---|
| 1 Claim and call records under each avatar | Done. One 13 px icon line under each podium's bank (D-246) |
| 2 One free guess per episode | Done. Five guesses, listed below (D-242) |
| 3 Summary answers knew, said, did, happened | Done. A grid plus a "Happened" line; older detail under "More" (D-243) |
| 4 One hidden reason per summary | Done. Only checked findings; none when none holds (D-244) |
| 5 Turning point | Done. From the existing near-miss replay (D-245) |
| 6 "You played like..." with claims and calls | Done. Two lines on the life end screen (D-246) |
| Economics unchanged | Confirmed: bot-only lives identical before and after (below) |
| 360 x 760 fit | Every Play screen fits in every walkthrough except one Life screen that was already over on v9 (below) |

## The five guesses

| Episode | Guess | About | Screen |
|---|---|---|---|
| 1 | Will anyone else peek? (Yes / No) | people | round-1 claim screen (in a life, the fair-tax screen) |
| 2 | Who earns the most this episode? | outcome | round-1 hours screen |
| 3 | Who will lie about their risk? (a player, or Nobody) | people | round-1 claim screen |
| 4 | Will someone lie about training? (Yes / No) | people | first claim screen it is open on; counts lies from that round |
| 5 | Who finishes first? | outcome | round-1 propose screen |

A guess pays nothing. It is stored in the game state, shown only to its maker, marked right or wrong in the episode summary ("Your guess, Chet: right."), and recorded in `?playtest=1` codes as `p: [episode, question, seat, right]`.

## Episode summary

Word counts at 360 x 760 (content words, limit 50, from the walkthroughs below): 44 to 50 in every episode. Lines are added in this order while they fit: hidden reason, what happened, your guess, the turning point. What does not fit goes into a closed "More" panel on the same screen, with "Who helped and hurt you", the biggest lie and the near miss. In Episode 5 the grid sits under the existing Details.

## Checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run build` (includes the rules-version check) | pass |
| `npx vitest run` | 29 files, 277 tests pass (new: `tests/engine/play-table.test.ts`, 14 tests) |
| `tests/engine/golden.test.ts` | pass |
| `tests/engine/plain-english.test.ts` | pass |
| e2e: `PW_EXECUTABLE=/opt/pw-browsers/chromium PW_NO_ROOM=1 npx playwright test --trace off` | 18 passed, 2 skipped |
| e2e multiplayer and versions specs | NOT RUN: they need Amir's local room server |

Test changes: `tests/e2e/play-mode.spec.ts` now opens "More" before looking for the biggest lie and the near miss (same check, one tap deeper), and checks the grid and the hidden line. `tests/engine/playtest.test.ts` adds a guess to its sample code and checks the new `p` key. No test was weakened.

### Fit at 360 x 760

Commands (each episode 1 to 5, then a life):

```
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --episode N --width 360 --players P --difficulty D
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --mode LIFE --width 360 --players P --difficulty D
```

Episodes: every screen fits at 2 seats (EASY, HARD), 3 seats (EASY, NORMAL) and 4 seats (NORMAL, HARD). Lives: 2 seats HARD and 4 seats NORMAL pass. 3 seats EASY has one screen at 762 px (Episode 3 round 2, the cover screen with last round's results). The same screen is 762 px on `origin/v9`, which had a second over-tall screen (the Episode 2 prize result) that V11 fixed with a smaller title for long headlines. Life pace at 4 seats NORMAL: 7.0 minutes.

## Before and after simulation

The guesses, the grid, the hidden reason and the turning point are computed for human seats only, so bot-only games must not change. Commands, run in a checkout of `origin/v9` and in `v11`, same seeds:

```
npx tsx sim/run.ts --ruleset PLAY --mode LIFE --games 50 --players P --difficulty D --seed v11cmp
```

for P in 2, 3, 4 and D in EASY, NORMAL, HARD. Result: the output of every one of the nine cells is identical line for line between `origin/v9` and `v11`, apart from the rules-hash line (50 lives per cell, 450 in all). V11 changed no money, bot decision or random draw. The unit test `tests/engine/play-table.test.ts` also checks that a game with a guess has the same banks, random streams and messages as the same game without one.

## Needs Amir

- Episode 1's guess was planned as "Which rule wins?" on the vote screen. Four rule buttons made that screen 834 px tall, so it became "Will anyone else peek?" on the claim screen (D-242).
- The biggest lie and the near miss moved one tap deeper, under "More" (D-243).
- The record line is hidden on the fullest screens (one-line podiums). Screen readers still get it (D-246).
- One Life screen at 3 seats Easy is 2 px too tall, as on v9.

Rules hash: `392bba66f1a2bf68`

Human validation: NOT DONE
