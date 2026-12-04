# V14 report: rooms play Play

Branch `v14` from `origin/v13` at `f8b1038`. Not merged. Decisions D-257 to D-262 in DECISIONS.md.

## What changed

| Item | Result | Where |
|---|---|---|
| 1 Rooms offer Play (life or episode, 2 to 4 seats, difficulty); economics as the host's second option | Done | `src/ui/screens/Friends.tsx`, `server/src/protocol.ts`, `server/src/room.ts` (D-257) |
| 2 Claims, calls with stakes, records, guesses, summaries, "Same table again" in the same room | Done | AGAIN message, `server/src/room-rules.ts`, `src/ui/play/AgainButtons.tsx` (D-259) |
| 3 Each device gets only its seat's private data; a test inspects every seat's messages | Done | `stateMessage`, `tests/server/room-privacy.test.ts` (D-260) |
| 4 Timeouts and drops on every Play decision screen as in Study rooms | Done | shared flow unchanged; tested idle and dropped (D-261) |
| 5 Three-person Play room e2e, Study room test kept | Written, NOT RUN | `tests/e2e/multiplayer.spec.ts` (D-262) |
| 7 Everyone's guess beside the outcome; guess accuracy on the avatars; no coins | Done | `src/engine/play/table.ts`, `view.ts`, `src/ui/play/Table.tsx` (D-258) |

One bug found and fixed on the way: screens that play themselves (`AutoAct`) read the solo game, so in a room they did nothing and waited for their 30-second timer (D-257).

## Gate

| Check | Result |
|---|---|
| Typecheck (app and server) | pass |
| Build with rules-version check | pass, rules hash `bfa17ccbccf4f9f1` |
| `npm test` | 33 files, 307 tests, all pass (golden included) |
| e2e (`PW_NO_ROOM=1`) | 56 passed, 0 failed, 40 skipped by project rules; fit sweep 30 of 30 seeds |
| Room screens at 375 x 760 (no server) | 6 of 6 pass: Episodes 1 to 5 decision screen and summary (host, guest), life end |
| `multiplayer.spec.ts`, `versions.spec.ts` with local room server | NOT RUN: starting `wrangler dev` was denied twice |
| Privacy test, sensitivity | 3 hand-made leaks (guesses, Episode 3 risk cards, Episode 2 hours) each fail it |
| Sim speed check (G.2) | 50 games, 4 seats, Normal, Episodes 2 to 4, 5 arms: 38 s (limit 60 s) |
| Sim: bots unchanged | 2 seats Easy, 400 games, same seeds as v13: output identical to the v13 baseline |

## Simulation check (bots only and one scripted seat; not people)

`sim/v13-memory.ts`, 400 games per episode, 2 seats, Easy, seeds `v13-*`. The v14 run and the v13 baseline match line for line, so v14 changes no bot or rule behavior. Excerpt (rate ± SE):

| Arm | Claims called | Lies through | Money |
|---|---|---|---|
| Honest, no memory | 0.6% ± 0.1 | n/a | 155.8 ± 2.3 |
| Liar, no memory | 14.5% ± 0.6 | 67.0% ± 1.3 | 140.8 ± 2.9 |
| Liar, liar remembered | 17.5% ± 0.7 | 61.8% ± 1.3 | 139.3 ± 2.9 |

The full 9-cell grid was not re-run: the engine change is a new field on a marked guess and view filters, and the identical cell plus the golden test show the bots play as before. Confidence that bot behavior is unchanged: high.

## Needs Amir

1. Run the two room specs with the local room server (commands below). The Play room test has never run, so it may need fixes to selectors or timing.
2. After "Same table again" in a room, bots remember each person's last-game claim record at half weight, as in solo play (D-259).
3. Marked guesses are visible to every seat; solo players see no difference because bots do not guess (D-258).
4. On a full summary the room's guess line sits under "More", like the solo guess line.

## Time per phase (wall clock, this session)

| Phase | From | To | Minutes |
|---|---|---|---|
| Reading | 00:04 | 00:07 | 3 |
| Coding (with targeted tests) | 00:07 | 00:21 | 14 |
| Tests (final gate) | 00:21 | 00:30 | 8 |
| Simulations | 00:30 | 00:31 | 1 |
| Report and docs | 00:31 | 00:34 | 3 |

## Appendix: commands

```bash
npm run rules-version && npx tsc --noEmit -p . && (cd server && npx tsc --noEmit -p .) && npm run build
npm test
PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off
npx tsx sim/v13-memory.ts --games 50 --players 4 --difficulty NORMAL
npx tsx sim/v13-memory.ts --games 400 --players 2 --difficulty EASY
```

Room specs (G.3), not run here:

```bash
cd server && npm ci
npx wrangler dev --var DEV:1 --port 8788 --ip 127.0.0.1
NO_PROXY=127.0.0.1,localhost npx playwright test tests/e2e/multiplayer.spec.ts tests/e2e/versions.spec.ts --workers=1 --project=desktop
```

Raw sim output: `docs/sim-baselines/bfa17ccbccf4f9f1/`.

Rules hash: bfa17ccbccf4f9f1

Human validation: NOT DONE
