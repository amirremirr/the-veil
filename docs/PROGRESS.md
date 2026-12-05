# AUTORUN progress

Run mode: all tasks T0 to T9 in one session (owner's instruction for this run), started 2026-11-05 01:21 Istanbul time.

| Task | Status | Commits | Notes |
|---|---|---|---|
| T0 smoke | DONE | (this commit) | SMOKE OK: golden test 19/19 passed, no prompts |
| T1 AI playtest Ep3 | DONE | see log | AI playtest (proxy, not human evidence); 4 copy fixes (D-150) |
| T2 Episode 4 | DONE | see log | E4 passes; claims give training away (B.1), lie metrics off (D-151) |
| T3 Episode 1 | DONE | see log | E1 passes; bots never lie about votes (D-152) |
| T4 Episode 2 | DONE | see log | E2 and added check pass; lie metrics off (D-153) |
| T5 Episode 5 | DONE | see log | E5 passes (programmed); claim screen 45 words (D-154) |
| T6 LIFE, Receipts, result card | DONE | see log | all E checks pass in a life; F-f 0.1% (D-155) |
| T7 AI playtest life, polish | DONE | see log | AI playtest (proxy); 7 clarity fixes; axe 0 violations (D-156) |
| T8 Retention (conditional) | DONE | see log | Daily Life, share grid, 12 achievements, rival line; party link and multiplayer skipped (D-157) |
| T9 Report | DONE | see log | docs/AUTORUN_REPORT.md, README Status updated |

## Needs Amir

- D-230 (V8, measurement only): Episode 4 bots value policies with the judge at base pay and no quota step, so Blind Hiring wins votes it would not win on outcomes (the quota would). Decide whether to give `botPolicy` the quota and judge pay (rules hash changes), and whether the quota then needs a cost.
- D-230: Episode 3 F-f is per table, so it falls with seat count (about 9% per contestant at 2, 3 and 4 seats). Decide: a per-contestant or seat-adjusted debt target, or loss 220 at 3 seats only. Loss 220 at 2 seats makes most debt come from paying for cover.

- D-150: e2e runs here without the multiplayer and versions specs (they need wrangler, which this run must not start). Run the full e2e with the room server before merging.

- D-151: Episode 4 claims reveal training (98.9% with the claim) and bots lie almost only when sure to win (S-a 90%, lie success 36%). Needs a second motive or a different claim rule; choice made: report, not invent.
- D-151: E4b is measured without Hiring Spree in round 1 (15% with it). Alternative: keep Spree out of round 1.
- D-151: F-f (someone in debt) 28% at 4 seats, 12% at 2 seats in Episode 4; not tuned.

- D-152: Episode 1 bots keep claimed votes (0.03% broken), so lie success and S-b are degenerate. A claim would need a payoff (for example, others' votes reacting to it) for bots to lie. F-f 17% at 4 seats.
- D-152: the life's first fair-tax answer is deferred to LIFE mode (T6).

- D-153: Episode 2 claim moved onto the effort screen (decision budget) and luck dice hidden until the end. Alternatives: claim after the reveal (11 decisions), or show dice (luck no longer hides effort).
- D-153: Episode 2 lie success 13.5%, S-a 82%: lies are rare but nearly always taken when they pay, and seldom win.

- D-154: Episode 5 claim screen can reach 45 words with 4 amendments (limit 40). Alternative: one claim per amendment on its vote screen (adds no decisions, but claims then come one at a time).
- D-154: Episode 5 donations replace the 0/5/10 gift on that screen.

- D-155: in a life nobody goes into debt (F-f 0.1%): Episode 3's stakes were tuned for a 10-coin start. Needs a life-level tuning of LIVING_COST or the Episode 3 loss.
- D-155: bot judges now read only the meter (spec). Claims then never pay, so Episode 4 has no bot lies.
- D-155: the first fair answer is asked in Episode 5, not Episode 1 (v1).

- D-157: party link and Play multiplayer not built (they need the room server redeployed).

## Stashes and wip branches

None.

## Log

- T0: SMOKE OK. `git status` clean except an untracked `.claude/launch.json` (left alone, not committed). Golden test passed (19 tests).
- T1: AI playtest (proxy, not human evidence) of Episode 3 as Skimmer, Careful, Bluffer: `docs/playtest/ai-ep3.md`, screenshots in `docs/playtest/shots/`. Fixed 4 copy problems (D-150). Gate: typecheck, build, 183 unit tests, e2e 14 passed (no room-server specs), walkthrough Ep3 4 seats Normal: 28 screens, 9 decisions, 1,465 words, every screen 760 px, no hscroll. Sim 500 games (seed t1, engine unchanged): E3a 2.76 ± 0.21, E3b +24.3% ± 1.9, E3c 64.5% ± 1.7, E3d +33.8% ± 3.4, lie success 69.6% ± 2.0, F-f 35.4% ± 2.2, all gating pass; bar recall 31.1% and S-b 82.9% still fail as reported in D-149.
- Environment note: node_modules was missing; installed with `npm ci`. Playwright 1.50 needs `PW_EXECUTABLE=/opt/pw-browsers/chromium` here.
- T2: Episode 4 built (engine `src/engine/play/ep4.ts`, UI `src/ui/play/Episode4.tsx`, sim `sim/episodes.ts` + `sim/metrics.ts`, tests `tests/engine/play-ep4.test.ts`). Gate: typecheck, build, unit tests (188), e2e 14 passed (no room-server specs), walkthrough Ep4 4 seats Normal 25 screens / 9 decisions / every screen 760 px, 2 seats Hard 26 screens. Sim table in D-151 (2,000 games): E4a 89.7% ± 0.6, E4b 0.0%.
- T3: Episode 1 built (engine `src/engine/play/ep1.ts`, UI `src/ui/play/Episode1.tsx`, tests `tests/engine/play-ep1.test.ts`). Gate: typecheck, build, 191 unit tests, e2e 14 passed, walkthrough Ep1 4 seats Normal 19 screens / 6 decisions / 760 px, 2 seats Hard 18 screens. E1 +22.5 points ± 1.6 (D-152).
- T4: Episode 2 built (`src/engine/play/ep2.ts`, `src/ui/play/Episode2.tsx`, `tests/engine/play-ep2.test.ts`). Gate: typecheck, build, 193 unit tests, e2e 14 passed, walkthroughs 4 seats Normal and 2 seats Hard, every screen 760 px. E2 slope -5.37 ± 0.08 (D-153). Session restarted once mid-task; work was intact.
- T5: Episode 5 built (`src/engine/play/ep5.ts`, `src/ui/play/Episode5.tsx`, `tests/engine/play-ep5.test.ts`). Gate: typecheck, build, 195 unit tests, e2e 14 passed, walkthroughs 4 seats Normal (16 screens, 8 decisions) and 2 seats Hard, every screen 760 px. E5 -0.175 ± 0.003 (D-154).
- T6: LIFE mode (engine, menu, comeback card, per-episode near-miss snapshot), the Receipts, result card v2 (`src/ui/play/LifeEnd.tsx`, `tests/engine/play-life.test.ts`). Gate: typecheck, build, 198 unit tests, e2e 14 passed, life walkthrough 111 screens all 760 px, 9.9 min at pace. Life sim 1,000 lives: every E check passes (D-155). Two worker restarts during T6; no work lost.
- T7: AI playtest (proxy, not human evidence) of a full life: `docs/playtest/ai-life.md`. Fixes in D-156. axe on 74 screens: 0 violations. Gate: typecheck, build, 198 unit tests, e2e 14 passed, life walkthrough 111 screens, all 760 px, 9.9 min at pace.
- T8: Daily Life, share text, achievements, rival line (`src/ui/play/retention.ts`, `tests/engine/play-retention.test.ts`, `tests/e2e/life.spec.ts`). Gate: typecheck, build, 200 unit tests, e2e 15 passed, Daily Life walkthrough 110 screens all 760 px. Party link and Play multiplayer skipped: need the room server.
- T9: final report `docs/AUTORUN_REPORT.md`; README Status table updated. Episode 3 confirming run under the final rules (500 games): every gate passes. Human validation (Gates 1 and 2) NOT DONE. Merging to `main` needs the room server redeployed first.

ALL DONE

## Round 2

| Task | Status | Notes |
|---|---|---|
| R1 Ep5 donations follow promises | DONE | S-a 24%, lie success 41%, took-and-voted-no 24% of games, E5 passes (D-158) |
| R2 Ep4 judges read claims | DONE | E4a/E4b pass, S-a 43%, lie success 35%; read with claim 99.5% and contested 13% fail (D-159) |
| R3 LIFE stakes | DONE | F-f 48.5%; E3a-d pass in a life; F-a 1.89, F-b 18%, F-d 88% fail (D-160) |
| R4 First fair answer | DONE | asked before birth in Episode 1 of a life; E5 passes (D-161) |
| R5 Ep2 lying | DONE | S-a 82% to 54% (target 50%); E2 checks pass; lie success 14% (D-162) |
| R6 Ep1 claims as polls | DONE | S-a 22%, lie success 72%, E1 +52.6 points; S-b 84% (D-163) |
| E1 Fresh eyes | DONE | two AI reviewers (proxy), verbatim in docs/playtest/fresh-eyes.md |
| E2 Design audit | DONE | docs/review/design-audit.md (AI judgment, proxy) |
| E3 Logic audit | DONE | one fixed rule beats adaptive (Ep3 never give, +1.8 ± 0.7); Help the Poorest nearly dead (1.8%) |
| E4 UX audit | DONE | docs/review/ux-audit.md (AI judgment, proxy) |
| E5 Fixes | DONE | 15 of 20 ranked fixes; Reviewer B re-run (D-164) |
| F1 Playtest kit | DONE | ?playtest=1, survey, results code, ?playtest=results (D-166) |
| F2 Case study | DONE | docs/CASE_STUDY.md (D-165) |
| R7 Report | DONE | Round 2 section at the top of docs/AUTORUN_REPORT.md; README updated |

### Round 2 log

- R1: Episode 5 reordered (proposal with the second fair answer, claims, then donations); donors fund yes-claimers; Episode 5 walkthrough 15 screens, all 760 px, claim screen 35 words; 200 unit tests, e2e passed (D-158).
- R2: Bayes reading of claims in Episode 4, weight 0.25, credibility value 25; 200 unit tests, e2e 15 passed, Episode 4 walkthrough every screen 760 px (D-159).
- R3: life start 10, living cost 45, Episode 3 loss 220 in a life; 200 unit tests, e2e 15 passed, life walkthrough 111 screens all 760 px (D-160).
- R4: first fair answer in Episode 1 (LIFE), Episode 5 asks only the second in a life; 201 unit tests, e2e 15 passed, life walkthrough all 760 px (D-161).
- R5: Episode 2 credibility value 17; 201 unit tests, e2e passed (D-162).
- R6: Episode 1 claims pay through strategic votes; credibility value 0.5; 201 unit tests, e2e 15 passed, Episode 1 walkthrough all 760 px (D-163). Also committed: `sim/audit.ts` (for E3) and a first draft of `docs/CASE_STUDY.md` (for F2).
- E1: full life (107 screens) and Episode 3 Hard (26) captured; Reviewer A (designer) and Reviewer B (casual) saved verbatim. Both: the bank math and the ranking are never explained; A: the Mission and odds labels do the thinking; B: wanted to stop at the HireBot screen and the finale claims.
- E2: design audit; weakest: Ep3 on Normal (no wheel hits), Ep4 judge screen, Ep5 claims and donations, the unexplained score.
- E3: `sim/audit.ts`, 150 games per rule per episode; tables in docs/review/logic-audit.md. E4: heuristic, feel and voice review (40 lines in a life, 33 distinct).
- E5 (group 1): 14 fixes from the ranked list (D-164); gate green.
- F1: playtest kit (`src/ui/playtest.ts`, `src/ui/play/Playtest.tsx`, `tests/engine/playtest.test.ts`, `docs/playtest/HOW_TO.md`). F2: case study draft. Gate: 204 unit tests, e2e 15 passed, walkthroughs unchanged with playtest mode off.
- R7: report section and README updated. Next: the improvement loop until 10:15 (owner's instruction), logged in docs/review/loop-log.md.

ROUND 2 DONE

### Improvement loop (after round 2)

- 19 cycles, 05:30 to 09:40 Istanbul time, logged one line each in docs/review/loop-log.md; fixes D-167 to D-186 (presentation only, no rule changes); fix list and won't-fix list in docs/review/fix-list.md.
- Gate at the last loop commit: 206 unit tests, e2e 15 passed, walkthroughs green.
- docs/MORNING_SUMMARY.md written for Amir; AUTORUN_REPORT.md has a loop section at the top.
- Next run: start with fix list item 25 (a full per-round ledger).

LOOP DONE

## Round 3 (game rules and bots)

| Task | Status | Notes |
|---|---|---|
| G1 Money ledger | DONE | "See the money" on every result; 50-seed sum test per episode; Episode 1 rounding fixed (D-187) |
| G2 Bots play to missions | DONE | all paths use the Play score; the Bar now counts the target's lost cover; Ep5 Play-value proposals tested and not kept (lie success 39% to 30%); per-mission table in D-188 |
| G3 Giving must sometimes pay | PARTIAL | never give fixed in Ep3 (+1.8 to -0.1); never bar +2.1 ± 1.3 and three claim rules (0.6 to 1.5 points) still beat adaptive by over 1 SE; D-189 |
| G4 Episode 2 lies | PARTIAL | finer luck die: lie success 13.6% to 19.0% (target 30%), contested 27.7%, effort share 50.2% to 53.0%, E2 passes; D-190 |
| G5 Dead options | DONE | Help the Poorest and an 80% tax kept as real (usually mistaken) choices, reasons in D-191 |
| G6 Life fun targets | PARTIAL | card 120/40, living 40: F-a 1.95 (target 2), F-b 24.0% (pass), F-d 86.7% (miss); 1,000 lives, E checks pass; D-192 |
| G7 Improvement loop | DONE | 2 cycles (designer, casual); fixed lies under Security Cameras (D-193) and two HireBot lines; final audit of all five episodes in docs/review/logic-audit-data-r3.json |
| G8 Report | DONE | Round 3 section at the top of docs/MORNING_SUMMARY.md and docs/AUTORUN_REPORT.md |

ROUND 3 DONE

## Round 4: Call it

| Task | Status | Notes |
|---|---|---|
| H1 The rule | DONE | `src/engine/play/calls.ts`; consequences in all five episodes; spec 3.7; tests/engine/play-calls.test.ts |
| H2 Bots | DONE, bot calls off | bots call by expected Play value; claims weigh call risk; a call reveals the fact |
| H3 Tune and check | PARTIAL | 4 sweeps; bot calls right 0% to 18% (target 40% to 70%); fallback CALL_BOTS off; audit unchanged from Round 3; E checks unchanged (D-194) |
| H4 Screens and voice | DONE | chips on all move screens, stamps, 12 Dash lines, Receipts, explainers, About; Ep3 move 71 words, Ep4 hire 80 (over 65, mostly pre-existing) |
| H5 Report | DONE | Round 4 section at the top of docs/MORNING_SUMMARY.md and docs/AUTORUN_REPORT.md |

ROUND 4 DONE

## V8 (measurement only, branch v8)

| Task | Status | Rules hash | Gate | Notes |
|---|---|---|---|---|
| 1 Episode 4 policy payoffs | DONE | 583fc014cb82eb51 (unchanged) | typecheck, build, 236 unit (golden included), e2e 18 passed 2 skipped (PW_NO_ROOM) | 36 cells of 400 forced-policy games; docs/v8/ep4-forced-policies.md |
| 2 Episode 3 debt at 2 and 3 seats | DONE | unchanged | same | 6 sweep runs of 500, confirming grid 2,000 / 1,000; docs/v8/ep3-*.txt |

Report: docs/V8_REPORT.md. Human validation: NOT DONE.

## V10 (from Amir's playtest, branch v10 from origin/v8; origin/v9 does not exist)

| Item | Status | Notes |
|---|---|---|
| 1 ON AIR removed | DONE | top bar keeps round, bank, sound, menu |
| 2 Dash removed | DONE | 138 host lines + 5 en.json lines deleted; facts now plain text (D-234) |
| 3 Study missions removed | DONE | D-231; golden re-recorded in its own commit e505e97 (D-232) |
| 4 Episode 5 | DONE | 6 screens, 3 decisions at 360 x 760 (D-233); no human claims or calls in the finale |
| 5 Plain English | DONE for en.json, events, bot lines, wheel | scanner test; archives.json not rewritten (D-234) |
| 6 Fit 360 x 760 | DONE | every Play screen fits in a whole life; decision screens at most 45 words |

Needs Amir: (a) origin/v9 was missing, v10 is built on v8; (b) the human makes no vote claims and no call in the finale (D-233); (c) the new names (Fixed Share, Hard Work Prize, First Job, minimum everyone gets); (d) archives.json is still above B1. Report: docs/V10_REPORT.md. Human validation: NOT DONE.

## V9 (branch v9 from origin/main at 5c9b385)

| Task | Status | Notes |
|---|---|---|
| 1 A bad hire costs something | DONE | option (ii), MISTAKE_COST 140 (D-235) |
| 2 Bots see each policy's payoffs | PARTIAL | model done, training responds; vote target met in 1 of 9 cells (D-236) |
| 3 Episode 3 F-f per contestant | DONE | target 5% to 15%, measured 6.9% to 10.1% (D-237) |
| Copy | DONE | "A Job for Each Group"; policy screen at its 30-word limit (D-238) |

Needs Amir: (a) the vote target cannot be met with payoff-true bots at 2 and 4 seats (D-236); (b) the Study label was renamed too (D-238); (c) MISTAKE_COST 140 and the 5% to 15% F-f range. Report: docs/V9_REPORT.md. Human validation: NOT DONE.

## V9.1 (branch v9, from 5414dd4)

| Item | Status | Notes |
|---|---|---|
| 1 C adds only a worker who passed | DONE | engine and bots' model (D-239) |
| 2 C description | DONE | 14 words; policy screen at 30 words |
| 3 Vote target replaced | DONE | worse-off check passes in 4 of 9 cells; best-vote share 37% to 63% (D-240, D-241) |
| 4 Task 1 targets, final bots | DONE | gap 41 to 65 coins everywhere; C not highest beyond noise; E4a, E4b pass |

Needs Amir: (a) B and C are nearly the same at 2 and 3 seats, so the worse-off check fails there (D-241); (b) the C description was reworded to fit 15 words. Report: docs/V9_REPORT.md, section V9.1. Human validation: NOT DONE.

## V11 (branch v11 from origin/v9 at f0f0d5e)

| Item | Status | Notes |
|---|---|---|
| 1 Claim records under avatars | DONE | icon line, hidden at fit level 3 (D-246) |
| 2 One free guess per episode | DONE | five guesses, stored, shown in summary and playtest codes (D-242) |
| 3 Summary: knew, said, did, happened | DONE | grid plus "More" panel; 50-word limit kept (D-243) |
| 4 Hidden reason | DONE | checked findings only (D-244) |
| 5 Turning point | DONE | from the near-miss replay (D-245) |
| 6 "You played like..." claims and calls | DONE | D-246 |

Needs Amir: (a) Episode 1's guess moved from "Which rule wins?" to "Will anyone else peek?" for fit (D-242); (b) biggest lie and near miss are now one tap deeper under "More" (D-243); (c) one Life screen (Episode 3 round 2, 3 seats, Easy) is 762 px at 360, also on v9. Report: docs/V11_REPORT.md. Human validation: NOT DONE.

## V12 (branch v12 from v11 at d94a2e4)

| Item | Status | Notes |
|---|---|---|
| 0 Why bot calls were off | DONE | D-194, D-228: callers kept calling true claims once bots stopped lying (D-247) |
| 1 Bots call by personality | DONE | Chet by expected coins, Dot suspicious of effort and training, Marigold trusting, Ugo between (D-247) |
| 2 Simulator targets | PARTIAL | honest never worse off; lying human 30% to 60% in some cells; bot lies 69% to 91%, target not met (D-249) |
| 3 Confidence stakes | DONE | 5, 10 or 20 in the bubble; no target worse; on by default (D-248) |
| 4 No human call in Episode 5 | KEPT | D-233 |

Stop rule: a target is not met, so V13 was not started. Needs Amir: (a) the bot lie-success target (D-249); (b) bots call the human from Episode 3 of a life; (c) stakes on by default; (d) the tuned CALL_LIE_SHARE values; (e) Episode 2's E2 gate fails before and after on the v12m seeds. Report: docs/V12_REPORT.md. Human validation: NOT DONE.

## V12.1 (branch v12, follow-up)

| Item | Status | Notes |
|---|---|---|
| 1 Screen fit, 30-seed sweep in e2e | DONE | 8 over-tall screens found (762 to 812 px), fixed by layout and wording; 30 of 30 seeds pass (D-250) |
| 2 Evidence-based bot lie target | NOT MET | bot lies on Episode 2 and 4 claims get through 62.5% to 87.8% (9 of 9 cells above 60%); lying human in range in 7 of 9, pooled 9 of 9 (D-252) |
| 3 "Why no call" line under More | DONE | shown only when an unchecked lie got through uncalled (D-251) |

Stop rule: the evidence-based bot target is not met, so V13 was not started. Needs Amir: (a) accept the bot figure, move the target to the human or pooled figure, or change how bots choose to lie (D-252); (b) the fit sweep adds about 3 minutes to e2e; (c) the one-line "Last round" note on the fullest screens. Report: docs/V12_REPORT.md (V12.1). Rules hash 86e702db2c0dc4b6. Human validation: NOT DONE.

## V13 (branch v13 from v12 at edf7217)

| Item | Status | Notes |
|---|---|---|
| 1 Same table again | DONE | episode and life end screens; same bots, new seed (D-253) |
| 2 Solo bots remember your record | DONE | half weight, your own record only, "last k/m" on your podium; not in the Daily Life (D-254) |
| 3 Rooms store nothing across sessions | DONE | by construction; rooms play Study rules today (D-255) |
| 4 Simulator | DONE | liar remembered: calls on an honest player 2.1% to 3.9%, on a repeat liar 21.1% to 23.4% (D-256) |
| 5 Full gate | PARTIAL | unit, build, e2e with fit sweep, walkthroughs pass; multiplayer and versions specs NOT RUN (local room server start denied) |

Needs Amir: (a) run the multiplayer and versions specs locally; (b) the Daily Life ignores the remembered record (D-254); (c) rooms play Study rules, so Play records are not in rooms yet (D-255); (d) three buttons on the end screens. Report: docs/V13_REPORT.md. Rules hash 204feb8addcf0579. Human validation: NOT DONE.

## V14 (branch v14 from origin/v13 at f8b1038)

| Item | Status | Notes |
|---|---|---|
| 1 Rooms offer Play | DONE | whole life or one episode, 2 to 4 seats, difficulty; economics second (D-257) |
| 2 Play features in rooms | DONE | claims, calls with stakes, records, guesses, summaries, "Same table again" in the room (D-258, D-259) |
| 3 Privacy per seat | DONE | `stateMessage` + `tests/server/room-privacy.test.ts`; 3 injected leaks caught (D-260) |
| 4 Timeouts and drops | DONE | shared flow unchanged; every Play decision screen tested idle and dropped (D-261) |
| 5 Multiplayer e2e | WRITTEN, NOT RUN | room server start denied; server-free room screen spec passes (D-262) |
| 7 Guesses shown in rooms | DONE | everyone's guess beside the outcome; guess record on podiums; no coins (D-258) |
| 6 Full gate | PARTIAL | typecheck, build, 307 unit tests, e2e 56 passed incl. 30-seed fit sweep, 375 px room screens, sim identical to v13; multiplayer and versions specs NOT RUN |

Needs Amir: (a) run `tests/e2e/multiplayer.spec.ts` and `tests/e2e/versions.spec.ts` with the local room server (G.3); the Play room test has never run; (b) bots in a room remember each person's last-game record at half weight after "Same table again" (D-259); (c) marked guesses are visible to every seat, also in solo views (D-258); (d) a room's guess line may fold under "More" on full summaries. Report: docs/V14_REPORT.md. Rules hash bfa17ccbccf4f9f1. Human validation: NOT DONE.

## V15 (branch v15 from origin/main at d52aa12)

| Item | Status | Notes |
|---|---|---|
| 1 Desktop layout | DONE | two columns from 1024 px, phone unchanged (byte-identical shots); `tests/e2e/desktop.spec.ts` at 1280 x 800 and 1920 x 1080 (D-263) |
| 2 Claims and calls from Episode 1 | DONE | life, episode and room alike; claim screens per life about +2, call chances about +5 (D-264); bots in a life still call from Episode 3 |
| 3 Chat in Play rooms | DONE | engine-enforced limits, bubble above the sender, log in the menu, none in solo; unit tests and room e2e (D-265) |
| 4 Finale paid-votes line | DONE | takes the ballot line's slot when you paid someone (D-266) |
| 5 Full gate | DONE | typecheck, build, 317 unit tests, e2e 60 passed incl. fit sweep and desktop checks, 6 room specs on a local server, walkthroughs Ep1 to Ep5, confirming life grid |

Needs Amir: (a) bots calling from Episode 3 while people call from Episode 1 in a life; moving bots breaks E2 at 4 seats (D-264); (b) E4b fails on main's code in 4 of 9 life cells; (c) chat limits and no text filter (D-265); (d) the desktop layout on a real monitor. Report: docs/V15_REPORT.md. Rules hash 32827025ab3c6750. Human validation: NOT DONE.

## V16 (branch v16 from origin/main at b723b40)

| Item | Status | Notes |
|---|---|---|
| 1 Chat delivery | DONE | draft kept until CHAT_OK; "Not sent. Try again." with the reason; retry reuses the line id, never shown twice; room test passes (D-268) |
| 2 Chat bubbles | DONE | one strip below the name plates; overlap spec 2/3/4 senders at 360 x 760, 1280 x 800, 1920 x 1080: 0 overlaps (D-270) |
| 3 History | DONE | whole round (up to 12), scrolling (D-270) |
| 4 Chat controls | DONE | host chat off for the room (server-enforced), mute per device, no filter (D-269) |
| 5 Bot calls in a life | DONE | rule kept at 3; one line on Episode 3's card in a life (D-272) |
| 6 E4b diagnosis | DONE | the Episodes 1 to 3 claim record lifts `claimCred` past the 0.238 knife edge; not tuned (D-271) |
| 7 README | DONE | |
| 8 Full gate | DONE | typecheck, build, 322 unit tests, e2e 63 passed incl. fit sweep, desktop and overlap; 7 room specs on a local server; walkthroughs Ep1 to Ep5 and a life; one sim cell identical to the base |

Needs Amir: (a) E4b in a life: fix the record carry-over or change the cap (D-271); (b) the strip covers text under the stage for up to 5 s; (c) chat off hides earlier lines; (d) no filter, mute per device. Report: docs/V16_REPORT.md. Rules hash e33e79f5718106d4. Human validation: NOT DONE.

## V16.1 (branch v16, on 9b87929)

| Item | Status | Notes |
|---|---|---|
| E4b fix (D-273) | PARTIAL | earlier episodes' claims at half weight in `claimCred`; E4b in a life now passes in 8 of 9 cells; 2 seats Easy 21.7% to 18.8% ± 4.6 (cap 10%): FAIL, reported as the closest result, nothing else tuned |
| Measurement | DONE | D-271 seeds and cells, 400 games, LIFE and single Episode 4; single Episode 4 identical line for line; E4a passes everywhere |
| Full gate | DONE | typecheck, build, 325 unit tests, e2e 63 passed incl. fit sweep, 7 room specs on a local server, walkthroughs Ep4 and a life, one sim cell identical |

Needs Amir: E4b at 2 seats Easy in a life (D-273 lists the choices). Report: docs/V16_REPORT.md (V16.1). Rules hash 1aeb06b451cb1f03. Human validation: NOT DONE.

## Redesign brief, stages 1 to 5 (v17 to v21)

| Stage | Branch | Head | Rules hash | Status |
|---|---|---|---|---|
| 1 Foundation | v17 | 5641f97 | 1aeb06b451cb1f03 | DONE |
| 2 Episodes 1 and 2 | v18 | 820dd01 | 1aeb06b451cb1f03 | DONE |
| 3 Episodes 3 and 4 | v19 | 337dcbe | 1aeb06b451cb1f03 | DONE |
| 4 Episode 5 | v20 | 4da5a3f | 1aeb06b451cb1f03 | DONE |
| 5 Shared systems and flow | v21 | d31cd31 | 1aeb06b451cb1f03 | DONE |

## V22: Episode 5 payment timing and one money baseline

| Item | Status | Notes |
|---|---|---|
| 1 Payment timing (D-305) | DONE | humans pay at LOBBY, after every proposal and claim, as bots; two steps kept; new room spec |
| 2 One baseline (D-306) | DONE | the starting rules everywhere the finale says what a change does to your money; payments and calls named |
| 3 Simulations | DONE | Episode 5 and lives, 2 to 4 seats, every difficulty, 400 games, seeds v15-confirm |
| 4 Full gate | DONE | see docs/V22_REPORT.md |

Report: docs/V22_REPORT.md. Rules hash 4537dc15105a5300. Human validation: NOT DONE.

## V23 to V25: the reactive finale prototype (flags, all off by default)

| Stage | Branch | Status | Notes |
|---|---|---|---|
| V23 step 0 and E5-1 ballots (D-307) | v23 | DONE | flags off identical to main (T-a, grid); step 0: offers in 42.5% of 4-seat single finales, under half, fallbacks written; ballots behind `REACTIVE_BALLOTS`; gate: 1 e2e failure from the base commit (Daily Life, Episode 4 copy, 46 of 45 words); 4-seat life finale pace 2.6 min against 2.5 |

Report: docs/V23_REPORT.md. Rules hash 3d9b5de150439f37. Needs Amir: the fallback choice, the pace, the Daily Life Episode 4 word count. Human validation: NOT DONE.
