# V15 report: fixes from Amir's play on the live site

Branch `v15` from `origin/main` at `d52aa12`. Not merged. Decisions D-263 to D-267 in DECISIONS.md.

## What changed

| Item | Result | Where |
|---|---|---|
| 1 Desktop: two columns from 1024 px (stage left, decision right); phone layout unchanged | Done | `src/ui/play/OnAir.tsx`, `src/index.css`, `tests/e2e/desktop.spec.ts` (D-263) |
| 2 Claims and calls from Episode 1 in a life, a single episode and a room | Done; bots in a life still call from Episode 3 (see below) | `src/ui/play/logic.ts`, `PlayGame.tsx`, `HowItWorks.tsx`, `sim/v15-verbs.ts` (D-264) |
| 3 Chat in Play rooms: 3 lines per player per round, 80 characters, public, bubble above the sender, log in the menu; none in solo | Done | `src/engine/play/chat.ts`, `src/ui/play/Chat.tsx`, protocol and room (D-265) |
| 4 Finale line on paid votes | Done | `paidVotes5` in `src/ui/play/Episode5.tsx` (D-266) |
| 5 Full gate with the room specs on a local server, plus a room chat test | See Gate | `tests/e2e/multiplayer.spec.ts` |

Also: the life and episode simulator now skips the near-miss replays as G.2 requires (`sim/episodes.ts`); same output, 3.6 times faster (D-267).

## Screenshots, before (main) and after (v15)

Solo Play, Normal, 4 seats, reduced motion. Episode 1 vote: single Episode 1, seed `v15-shot-1`. Episode 3 decision: single Episode 3, seed `v15-shot-3`, the cover choice.

| Screen | Before (main) | After (v15) |
|---|---|---|
| Episode 1 vote, 375 x 760 | ![](v15-shots/before-ep1-vote-375x760.png) | ![](v15-shots/after-ep1-vote-375x760.png) |
| Episode 1 vote, 1280 x 800 | ![](v15-shots/before-ep1-vote-1280x800.png) | ![](v15-shots/after-ep1-vote-1280x800.png) |
| Episode 3 decision, 375 x 760 | ![](v15-shots/before-ep3-decision-375x760.png) | ![](v15-shots/after-ep3-decision-375x760.png) |
| Episode 3 decision, 1280 x 800 | ![](v15-shots/before-ep3-decision-1280x800.png) | ![](v15-shots/after-ep3-decision-1280x800.png) |

At 375 x 760 the before and after files are byte-identical (`cmp`): the phone layout did not change. At 1280 x 800 the before is one 480 px column in the middle of the screen with the main button near the bottom; the after puts the stage on the left and the question, choices and button on the right, all above the fold.

A room's chat line above its sender, from the room test (375 x 760, Ben's screen, Ana's line): ![](v15-shots/chat-bubble-375.png)

## Claims and calls from Episode 1 (item 2)

`sim/v15-verbs.ts`, 200 lives per cell, Normal, seeds `v15-*`. One seat is played by the timeout rule; the rest are bots. A claim screen is a round where that seat is asked what to tell the table (Episode 1 claim, Episode 2's claim screen, Episode 3 claim while the pool is open, Episode 4 claim; Episode 5 has none, D-233). A call chance is a move screen of that seat (Episode 1 vote, Episode 2 prize vote, Episode 3 move, Episode 4 HireBot when it is the judge) with at least one other player's claim to call. Mean per life ± SE. These numbers describe bots and a scripted seat, not people.

| Seats | Claim screens before | Claim screens after | Call chances before | Call chances after |
|---|---|---|---|---|
| 2 | 7.65 ± 0.05 | 9.65 ± 0.05 | 4.17 ± 0.07 | 9.08 ± 0.08 |
| 3 | 7.67 ± 0.05 | 9.66 ± 0.05 | 3.58 ± 0.06 | 8.57 ± 0.06 |
| 4 | 8.75 ± 0.06 | 10.78 ± 0.06 | 3.73 ± 0.06 | 8.75 ± 0.06 |

Per episode the gain is all in Episodes 1 and 2: claims 0 to 2 in Episode 1; calls 0 to 2 in Episode 1 and 0 to about 3 in Episode 2. A room life before v15 already had the Episode 1 claims (2 more than solo) but not the Episode 1 and 2 calls.

**Bots were left as they were.** Moving bot calls in a life to Episode 1 as well (`CALL_BOTS_LIFE_FROM` 3 to 1) was simulated on the full grid and not kept, because it broke a gate the baseline passes:

| Cell | E2 claimed minus true effort, hours (gate: > 0), bots from Ep3 | Same, bots from Ep1 | E4b (gate: at most 10%), bots from Ep3 | Same, bots from Ep1 |
|---|---|---|---|---|
| 2 seats Normal | 0.991 ± 0.053 | 0.105 ± 0.032 | 19.4% ± 4.9 FAIL | 29.4% ± 5.5 FAIL |
| 3 seats Normal | 0.927 ± 0.038 | 0.082 ± 0.026 | 5.1% ± 2.0 | 12.7% ± 3.1 FAIL |
| 4 seats Easy | 0.124 ± 0.022 | -0.065 ± 0.016 FAIL | 23.8% ± 3.1 FAIL | 37.0% ± 3.3 FAIL |
| 4 seats Normal | 0.389 ± 0.026 | -0.087 ± 0.014 FAIL | 0.0% ± 0.0 | 0.0% ± 0.0 |
| 4 seats Hard | 0.735 ± 0.029 | -0.035 ± 0.017 FAIL | 0.0% ± 0.0 | 0.0% ± 0.0 |

So in a life a person can now call bots from Episode 1, while bots start calling in Episode 3. Amir to decide (below).

## Confirming run (G.2)

Whole lives, 2, 3 and 4 seats x Easy, Normal, Hard, 400 lives per cell, seeds `v15-confirm-*`, saved in `docs/sim-baselines/32827025ab3c6750/`. Bots are unchanged by v15, so this is also the baseline for the next run. Gate failures: E4b ("passing Squares hired complex in round 1 without Hiring Spree", at most 10%) fails in 4 of 9 cells: 2 seats Easy 21.7% ± 4.9, 2 seats Normal 19.4% ± 4.9, 3 seats Easy 23.5% ± 4.0, 4 seats Easy 23.8% ± 3.1. Every other gate passes in every cell. v15 does not change bot play (one cell re-run on the final code matches line for line), so these E4b failures come from main, not from v15; no earlier life grid at these seeds exists to say when they began. Reported fun targets that miss: F-c and F-d at 2 seats, on every difficulty.

## Gate

| Check | Result |
|---|---|
| Typecheck (app and server) | pass |
| Build with rules-version check | pass, rules hash `32827025ab3c6750` |
| `npm test` | 35 files, 317 tests, all pass (golden included); new: `tests/server/room-chat.test.ts` (8), `tests/ui/v15.test.ts` (2) |
| Privacy test (`tests/server/room-privacy.test.ts`) | 16 of 16 pass, unchanged |
| e2e (`PW_NO_ROOM=1`), final code | 60 passed, 0 failed, 44 skipped by project rules; includes the 30-seed fit sweep at 360 x 760 and the new desktop checks |
| Desktop checks (`tests/e2e/desktop.spec.ts`) | 4 of 4 pass: 1280 x 800 and 1920 x 1080, five episodes and a life (115 stage screens at 1280 x 800), and each episode's first room decision screen |
| Room specs on a local server (`multiplayer.spec.ts`, `versions.spec.ts`) | 6 of 6 pass with `wrangler dev` on 127.0.0.1:8788 (economics room, Play room, new chat room, three version checks); server stopped afterwards |
| Walkthrough, Episodes 1 to 5 at 375 x 760 | 64 screens, tallest 760 px, 0 overlaps, 0 horizontal scroll |
| Sim speed check (G.2) | 50 lives, 4 seats, Normal: 15 s (was 54 s before D-267; limit 60 s) |
| Confirming sim grid | see above: E4b fails in 4 of 9 cells, the same cells and values as main's code (bots unchanged) |

Three fixes came out of the gate: the life e2e still asserted the old rule (no claims in a life's Episode 1) and now requires the claim screen; the new paid-votes line pushed the life's Episode 5 summary to 56 words (cap 50), so it now takes the existing ballot line's place instead of adding one (D-266); and the chat test's fourth line was first refused by the connection's rate limit (5 messages a second), so the test now waits a second before it. The first room run also failed because a vite server I had started by hand (without the room server address) was reused; with it stopped, Playwright started its own and all six passed.

## Needs Amir

1. **Bots in a life call from Episode 3, people from Episode 1** (D-264). Moving bots to Episode 1 too breaks the E2 gate at 4 seats (bots stop overclaiming effort when they can be called in Episode 2). Keep, or move bots and retune Episode 2.
2. **E4b fails on main's code** in 4 of 9 life cells (Easy at every seat count, 2 seats Normal; about 20% against a 10% cap). Not caused by v15; it needs a look in Episode 4.
3. **Chat limits** (D-265): 3 lines per round, 80 characters, a 5-second bubble, any decision screen including ones where only someone else is deciding (Episode 4's HireBot). All in `PLAY.CHAT`. There is no moderation or filter on the text beyond trimming and removing control characters.
4. **Desktop widths** (D-263): stage column up to 40rem, decision column up to 28rem. The checks pass, but nobody has looked at it on a real monitor.

## Appendix: commands

```
npm run typecheck && (cd server && npm run typecheck)
npm run rules-version && npm run build
npm test
PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off
cd server && npm ci && npx wrangler dev --var DEV:1 --port 8788 --ip 127.0.0.1   # background
NO_PROXY=127.0.0.1,localhost PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test tests/e2e/multiplayer.spec.ts tests/e2e/versions.spec.ts --workers=1 --project=desktop --trace off
pkill -f wrangler; pkill -f workerd
npx tsx sim/v15-verbs.ts --games 200 --players 2,3,4 --difficulty NORMAL
npx tsx sim/v15-verbs.ts --games 200 --players 2,3,4 --difficulty NORMAL --bots-from 1
npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players N --difficulty D --seed v15-confirm
npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players N --difficulty D --seed v15-confirm --play '{"CALL_BOTS_LIFE_FROM":1}'
```

Rules hash 32827025ab3c6750.

Human validation: NOT DONE
