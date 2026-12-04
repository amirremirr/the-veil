# V16 report: chat delivery and layout, chat controls, the life's bot-call line, the E4b diagnosis

Branch `v16` from `origin/main` at `b723b40`. Not merged. Decisions D-268 to D-272 in DECISIONS.md. Source: an external code audit of v15; each point was checked against the code before it was changed (D-268 and D-270 say what was found).

## What changed

| Item | Result | Where |
|---|---|---|
| 1 Chat delivery | Done. The draft stays until the server confirms the line (`CHAT_OK` with the line's id); no connection, a refusal or no answer in 6 s shows "Not sent. Try again." with the reason in the sheet, and Send works again; a retry reuses the id, so a line is never shown twice | `src/ui/room.ts`, `src/ui/play/Chat.tsx`, `server/src/room.ts`, `server/src/protocol.ts`, `src/engine/play/chat.ts` (D-268) |
| 2 Chat bubbles | Done. One shared strip just below the name plates, one line per sender; no overlap with lines, names or avatars at 360 x 760, 1280 x 800, 1920 x 1080 | `src/ui/play/Cast.tsx`, `tests/e2e/chat-overlap.spec.ts` (D-270) |
| 3 History | Done. The sheet lists every line of the round (up to 12), scrolling, newest in view | `Chat.tsx` (D-270) |
| 4 Chat controls | Done. Host: "Turn chat off for everyone" (server-enforced). Anyone: "Mute Ana", on their own screen only. No filter | `SET_CHAT`, `LOBBY.chatOff`, `toggleMute` (D-269) |
| 5 Bot calls in a life | Rule unchanged (3). Episode 3's opening card in a life: "From now on, bots call out lies too." Life against single episode in DECISIONS and README | `HowItWorks.tsx`, `tests/ui/v16.test.ts` (D-272) |
| 6 E4b diagnosis | Done, nothing tuned. Cause below | `sim/v16-e4b.ts`, `docs/sim-baselines/v16-e4b/` (D-271) |
| 7 README | Updated: claims and calls from Episode 1, bots call from Episode 3 in a life, rooms play Play, chat, desktop layout, current episode names | `README.md` |
| 8 Full gate | Passed; see Gate | |

The overlap test also found a v15 bug, fixed: room views hide the seed, and the page keyed "already seen" chat lines by seed and line id, so after "Same table again" the new game's first lines never showed on the stage (D-270).

## Chat strip (item 2)

Why a shared strip and not narrower or staggered bubbles: at 4 seats and 360 px a column is about 75 px, so an 80-character line in a column-wide bubble is 8 to 9 text lines or must be cut to a few words; staggering needs one row per sender and still meets the name plates. A strip as wide as the stage holds a whole line in about two text lines, and lines stacked one under another cannot overlap. It was first put above the avatars; the overlap test showed that on a phone the avatars sit right under the top bar, so lines went off the top of the screen. It now sits below the name plates, over the screen's text, for 5 seconds; a tap hides it.

| Size | Episodes | Senders | Result |
|---|---|---|---|
| 360 x 760 | 1, 2, 3, 4, 5 (first decision screen) | 2, 3, 4 (80-character lines) | 0 overlaps (line/line, line/avatar, line/name), every line inside the viewport, no horizontal scroll |
| 1280 x 800 | 1, 3 | 2, 3, 4 | same |
| 1920 x 1080 | 1, 3 | 2, 3, 4 | same |

Screenshots: `docs/v16-shots/chat-strip-ep{1,3}-{360x760,1280x800,1920x1080}.png` (4 senders).

![](v16-shots/chat-strip-ep3-360x760.png)

## E4b in a life (item 6)

`sim/v16-e4b.ts`, 400 lives and 400 single Episode 4 games per cell, bots only, seeds `v15-confirm-0..399`; round 1 of Episode 4 without Hiring Spree; passing Squares only. The life column equals V15's confirming grid in every cell. E4b counts Squares who passed the test and were hired for the complex job, trained or not.

| Cell | E4b life | E4b single episode | Life: claimed TRAINED / trained | Life: hired among claimants | Life: mean claim weight k of claimants | Hires that a fresh record would not give |
|---|---|---|---|---|---|---|
| 2 seats Easy | 21.7% ± 4.0 (n 69) | 1.8% ± 1.7 (n 55) | 23.2% / 15.9% | 93.8% (n 16) | 0.245 | 9 of 15 |
| 2 seats Normal | 19.4% ± 5.0 (n 67) | 0.0% (n 53) | 28.4% / 13.4% | 68.4% (n 19) | 0.233 | 13 of 13 |
| 3 seats Easy | 23.5% ± 4.2 (n 119) | 0.0% (n 116) | 27.7% / 13.4% | 84.8% (n 33) | 0.237 | 28 of 28 |
| 4 seats Easy | 23.8% ± 3.0 (n 189) | 0.0% (n 200) | 28.6% / 14.3% | 83.3% (n 54) | 0.237 | 45 of 45 |
| 3 seats Normal (passes) | 5.1% ± 2.2 (n 117) | 0.0% (n 114) | 16.2% / 12.0% | 31.6% (n 19) | 0.220 | 6 of 6 |
| 4 seats Normal, all Hard | 0.0% | 0.0% | 7.1% to 7.7%, equal | 0% | 0.190 to 0.217 | none |

In a single episode, the share of passing Squares who claim equals the share who trained in every cell (3.5% to 9.1%): no untrained bot claims.

**Cause.** One rule, read by two bots. `claimCred` (`src/engine/play/ep4.ts`) weights a TRAINED claim by k = 0.25 x (kept + 2 x table honesty) / (made + 2), using the claim record `s.reliability`, which in a life holds every claim from Episodes 1 to 3 (about 7 to 8 per bot, nearly all kept on Easy). The hiring line is 0.6 and a passing Square's test meter is 0.533, so a claim lifts the read over the line exactly when k >= 0.238. A single episode starts with no record (k = 0.25 x table honesty, 0.13 to 0.21 in the failing cells), so almost nobody crosses; a clean three-episode record lifts claimants to 0.233 to 0.245. HireBot (`botHire`) then hires 68% to 94% of passing Squares who claim, and workers (`chooseClaim` via `claimGain`, which uses the same k) start claiming when untrained, because the claim now pays: 33% to 77% of the E4b hires in the failing cells are untrained. On Hard, bots lied more earlier, records are worse (kept/made 0.81 to 0.89), k stays below 0.238, and E4b is 0%. Options for Amir are in D-271; nothing was retuned.

## Gate

| Check | Result |
|---|---|
| Typecheck (app and server) | pass |
| Build with rules-version check | pass, rules hash `e33e79f5718106d4` (engine chat code changed) |
| `npm test` | 36 files, 322 tests, all pass (golden included); new: 4 in `tests/server/room-chat.test.ts`, 1 in `tests/ui/v16.test.ts` |
| Privacy test (`room-privacy.test.ts`) | 16 of 16 pass, unchanged; a line's id is in the sender's view only (unit test) |
| Plain-English test | pass with the new copy |
| e2e (`PW_NO_ROOM=1`) | 63 passed, 0 failed, 47 skipped by project rules; includes the 30-seed fit sweep at 360 x 760, the desktop checks and the new chat overlap spec (3 tests) |
| Room specs on a local server (`multiplayer.spec.ts`, `versions.spec.ts`) | 7 of 7 pass with `wrangler dev` on 127.0.0.1:8788 (economics room, Play room, chat room with the refusal reason in the sheet, new delivery test, three version checks); server stopped afterwards |
| Walkthroughs at 375 x 760 | Episodes 1 to 5: 64 screens; a whole life: 72 screens; tallest 760 px, 0 overlaps, 0 horizontal scroll |
| Sim speed check (G.2) | 50 lives, 4 seats, Normal: 13.4 s (limit 60 s) |
| Confirming sim | Bots unchanged: base grid `32827025ab3c6750` reused; one cell (4 seats Normal, 400 lives) re-run on the final code is identical line for line; E4b grid reproduced in all 9 cells by the diagnosis script |

The new room delivery test: the connection drops before Send; the sheet shows "Not sent. Try again." and keeps the text; the connection returns; Send again; the line arrives once on both screens and costs one message. Then the server's answer is made to look lost and Ana retries: still one line, one message used. Then mute (Ben no longer sees Ana's line; she still does) and the host switch (button gone on both screens, a line sent anyway is refused with "The host turned chat off."). In that test the host is Ben, because Ana's dropped connection passed the host to him, as a drop always does.

Fixes during the gate: two test lines were over 80 characters; the strip moved below the name plates (above, it left the screen on phones); the seen-line bug above; the mute test expected a log list when every line of the round was muted (the sheet then shows "No messages yet." and "1 hidden (muted).").

## Needs Amir

1. **E4b in a life** (D-271): the claim record from Episodes 1 to 3 carries into Episode 4's claim weight and tips passing Squares who claim over the hiring line on Easy and at 2 seats Normal. Choose: a fresh record for Episode 4, only Episode 4 claims in `claimCred`, a cap on k, or a different E4b cap for lives.
2. **The chat strip covers the screen's text below the stage for up to 5 seconds** (a tap hides it). Nobody has used it in a real room.
3. **Chat off hides the lines already sent** (D-269), on the guess that a host turns chat off because of them. They come back if chat is turned on again.
4. **No content filter**, as asked; mute is per device and not told to anyone.
5. A **dropped host loses the host role** to the next person, and with it the chat switch (existing room rule); unchanged.

## Appendix: commands

```
npm run typecheck && (cd server && npm run typecheck)
npm run rules-version && npm run build
npm test
PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off
V16_SHOTS=docs/v16-shots PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test tests/e2e/chat-overlap.spec.ts --project=desktop --trace off
cd server && npm ci && npx wrangler dev --var DEV:1 --port 8788 --ip 127.0.0.1   # background
NO_PROXY=127.0.0.1,localhost PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test tests/e2e/multiplayer.spec.ts tests/e2e/versions.spec.ts --workers=1 --project=desktop --trace off
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --episode N        # N = 1..5
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --mode LIFE
npm run sim -- --ruleset PLAY --mode LIFE --games 50 --players 4 --difficulty NORMAL --seed v16-speed
npx tsx sim/v16-e4b.ts --games 400 --players N --difficulty D --seed v15-confirm                 # 9 cells
npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players 4 --difficulty NORMAL --seed v15-confirm
```

V16 rules hash e33e79f5718106d4.

## V16.1: earlier episodes' claims at half weight in Episode 4 (D-273)

Owner's instruction, on `v16` after `9b87929`. Not merged. In Episode 4, when HireBot weighs a "trained" claim (`claimCred` in `src/engine/play/ep4.ts`), claims from earlier episodes of a life now count at half weight (`PLAY.MEMORY_WEIGHT`, the weight bots give a remembered record from a previous game since v13) and Episode 4's own claims at full weight. The record as it stood when Episode 4 began is kept in `P4State.earlier`. Nothing else changed. New unit test: `tests/engine/play-ep4-v161.test.ts` (3 tests).

**Target missed in one cell.** The instruction was to report the closest result and stop if E4b stayed above 10% in any life cell; it did (2 seats Easy). The owner then asked for the gate and the push of this partial fix, so it is on `v16`.

Seeds and cells as in the D-271 diagnosis: `v15-confirm-0..399`, 400 bot games per cell, LIFE and single Episode 4. Before: the base grid `docs/sim-baselines/32827025ab3c6750/` (rules unchanged between it and `9b87929` for bots, D-271) and `before-ep4-*` re-run at `9b87929`. After: `docs/sim-baselines/v16.1/`.

### E4b: passing Squares hired for the complex job (target at most 10%)

| Cell | LIFE before | LIFE after | Single Episode 4, before = after |
|---|---|---|---|
| 2 seats Easy | 21.7% ± 4.9 | **18.8% ± 4.6 (FAIL)** | identical |
| 2 seats Normal | 19.4% ± 4.9 | 4.5% ± 2.6 | identical |
| 2 seats Hard | 0.0% | 0.0% | identical |
| 3 seats Easy | 23.5% ± 4.0 | 5.9% ± 2.2 | identical |
| 3 seats Normal | 5.1% ± 2.0 | 0.0% | identical |
| 3 seats Hard | 0.0% | 0.0% | identical |
| 4 seats Easy | 23.8% ± 3.1 | 0.0% | identical |
| 4 seats Normal | 0.0% | 0.0% | identical |
| 4 seats Hard | 0.0% | 0.0% | identical |

Single Episode 4 output is identical line for line in all 9 cells: a single episode has no earlier claims, so the weight is the same as before.

### Who claims, who trained, and the claim weight (LIFE, round 1 of Episode 4, passing Squares)

| Cell | Claimed TRAINED, before | Claimed TRAINED, after | Trained | Clean-record k, after (n) |
|---|---|---|---|---|
| 2 seats Easy | 23.2% | 23.2% | 15.9% | 0.241 (16) |
| 2 seats Normal | 28.4% | 16.4% | 13.4% | 0.235 (6) |
| 3 seats Easy | 27.7% | 16.0% | 13.4% | 0.236 (18) |
| 3 seats Normal | 16.2% | 12.0% | 12.0% | 0.225 (6) |
| 4 seats Easy | 28.6% | 14.3% | 14.3% | 0.233 (22) |
| Hard, 4 seats Normal | equal to trained | equal to trained | 7.1% to 7.7% | 0.210 to 0.222 |

A claim moves a passing Square's read (test meter 0.533) over the hiring line (0.6) exactly when k >= 0.238. Clean record: every earlier claim kept (about 7 to 8 claims by Episode 4). For a clean record of 8 kept claims at each cell's table honesty, k with full weight / half weight / no record: 2 seats Easy 0.242 / 0.237 / 0.210; 3 seats Easy 0.241 / 0.235 / 0.205; 4 seats Easy 0.241 / 0.235 / 0.206; 2 seats Normal 0.236 / 0.227 / 0.180.

**Why 2 seats Easy still fails.** Its table honesty is the highest of the nine cells, so even with no record the weight is 0.210, and a clean record at half weight lands on the line. With a fresh record on the same reads, 8.7% ± 3.0 of passing Squares there would be hired, so the earlier record is not the whole cause in that cell, and untrained Squares there still claim (23.2% claim, 15.9% trained). Nothing else was tuned, as instructed. Options for Amir are under Needs Amir below.

### Other Episode 4 checks and the life

E4a (Circle minus Square gap positive, bot judges) passes everywhere, within 2 points of before: 73.5, 75.3, 74.8, 75.8, 73.8, 74.5, 86.0, 85.0, 86.0% (2, 3, 4 seats x Easy, Normal, Hard). In the life grid the only status changes are E4b passing at 2 seats Normal, 3 seats Easy and 4 seats Easy; every other check keeps its before status (Episode 3 E3a and E3c, F-c and F-d at 2 seats; bank by seat at 3 and 4 seats), with values within about 0.3 points. The single Episode 4 checks (lie success, B.1, S-a to S-c, contested hires, F-d, F-f) are unchanged, line for line.

### Gate (V16.1)

| Check | Result |
|---|---|
| Typecheck (app and server) | pass |
| Build with rules-version check | pass, rules hash `1aeb06b451cb1f03` (engine changed) |
| `npm test` | 37 files, 325 tests, all pass (golden included); new: 3 in `tests/engine/play-ep4-v161.test.ts` |
| e2e (`PW_NO_ROOM=1`) | 63 passed, 0 failed, 47 skipped by project rules (same counts as V16), including the 30-seed fit sweep at 360 x 760 |
| Room specs on a local server (`multiplayer.spec.ts`, `versions.spec.ts`) | 7 of 7 pass with `wrangler dev` on 127.0.0.1:8788; server stopped afterwards. `npm ci` in `server/` was not run: it deletes `node_modules`, which A.2 forbids; the installed packages were used |
| Walkthroughs at 375 x 760 | Episode 4: 19 screens; a whole life: 72 screens; tallest 760 px, 0 overlaps, 0 horizontal scroll |
| Sim speed check (G.2) | 50 lives, 4 seats, Normal: 13.4 s (limit 60 s) |
| Confirming sim | the 9-cell grid above, LIFE and single Episode 4, cached under `docs/sim-baselines/1aeb06b451cb1f03/`; 2 seats Easy re-run after the hash was regenerated is identical line for line (`confirm-2seats-EASY-final-code.txt`); the simulator exits 1 because of the reported and gate failures listed above |

### Needs Amir (V16.1)

1. **E4b at 2 seats Easy in a life: 18.8% ± 4.6** against a cap of 10%. Choices: count only Episode 4's own claims (memory weight 0 in `claimCred`); a lower weight for earlier claims in Episode 4 only; cap k below 0.238 for a passing Square; or a different E4b cap for 2-seat Easy lives. Not chosen here, as instructed.
2. Claims from earlier episodes now count at half in Episode 4 in a life, so a player's honest record from Episodes 1 to 3 helps less there than before. No one has played it.

### Time per phase (V16.1)

| Phase | Wall clock |
|---|---|
| Reading and coding (`claimCred`, `P4State.earlier`, diagnosis script) | 11:42 to 11:44, 2 min |
| Simulations (speed check, 9 cells x LIFE, single Episode 4 before and after, diagnosis) | 11:44:38 to 11:52:36, 8 min |
| Reading the results and the stop report | 11:52 to 11:54, 2 min |
| Waiting for the owner's decision | 11:54 to 12:00, 6 min |
| Typecheck, build, unit tests | 12:00 to 12:02, 2 min |
| e2e (unit test and docs written meanwhile) | 12:02 to 12:08, 6 min |
| Room specs on the local server | 12:08 to 12:11, 3 min |
| Walkthroughs and the confirming cell | 12:11 to 12:14, 3 min |

### Commands (V16.1)

```
npx tsx sim/v16-e4b.ts --games 400 --players N --difficulty D --seed v15-confirm                       # 9 cells, LIFE and EPISODE
npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players N --difficulty D --seed v15-confirm    # 9 cells
npm run sim -- --ruleset PLAY --mode EPISODE --episode 4 --games 400 --players N --difficulty D --seed v15-confirm
```

Rules hash 1aeb06b451cb1f03.

Human validation: NOT DONE
