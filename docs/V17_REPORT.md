# V17 report: Stage 1 of the redesign brief (foundation)

Branch `v17` from `origin/main` at `5b6f02f`. Not merged. Source: `docs/REDESIGN_BRIEF.md` sections 4.1, 4.2 and 16 (Stage 1), plus four fixes named in the run prompt. Decisions D-274 onward in DECISIONS.md.

## Removals

Every removal had its uses traced (grep over `src/` and `tests/`) before it went; each is in DECISIONS.

- `play.opening.c2`, `play.opening.c3.headline`, `play.opening.c3.body`: unused opening card strings (no reader in `src/`). D-274.
- `play.score.bonusLine`, `play.score.piece.bonus` and the "bonus" score piece in `scorePieces` / `ScoreWords` (`PlayGame.tsx`): they showed `guessPoints`, which the engine creates at 0 and never changes. The engine field `guessPoints` stays (it is part of `playScore` and the rules hash). D-274.
- The "Why?" panel on Episode 4's policy vote screen: its content (each policy's full line, the rounds it covers) moved to a new screen before the vote. `WhyButton` and `WhyPanel` stay, used elsewhere. Changes D-218's layout and V9's panel; D-278.
- The empty `play.l4.policy.short.C` (V9's choice, D-239) is replaced by a real line. D-278.

## Plan (written before the code changed)

Every "current behaviour" line below was checked in the code on `origin/main`.

### 4.1 One explanation of what you play for

- **Current.** The score is `playScore` (`src/engine/play/rules.ts:86`): bank minus `bankBase` plus `guessPoints`. `bankBase` (`rules.ts:76`) is 0 in a single episode and, in a life from Episode 2 on, the bank at the end of Episode 1 (`PLAY.LIFE_BANK_FROM = 'EP1_END'`). `guessPoints` is created at 0 (`rules.ts:33`) and never changed anywhere (grep), so the "Second Chance points" shown by `ScoreWords` (`src/ui/play/PlayGame.tsx:592`) can never appear; the Second Chance itself pays coins into the bank (`ep4.ts:535`). Debt is a negative bank, nothing more, except that a Worrier in Episode 3 pays interest on it (`rules.ts:117`). The claim and call records change no score (calls move coins through their stakes, which are bank lines). The ranking is by score (`playRanks`, `rules.ts:172`); the podiums show banks, not scores (`Cast.tsx:380`).
- **Problem.** The opening card says "Score: your bank. The richest at the end wins." (`play.opening.one.win`, `Opening.tsx:54`). That is false in a life: from Episode 2 the score leaves out the Episode 1 bank, so the podium banks and the ranking can disagree. The only explanation of that is behind "See the money" on the summary and on the Second Chance screen (`play.comeback.why`). A life's Episode 1 summary shows "Your score" equal to the birth bank, which then drops to 0 for everyone at Episode 2. Score gaps and the rival line say "points" although the score is in coins. The record's role (bots believe you more or less; no score) is not said anywhere in the game.
- **Change.** One block of copy, `play.goal.*`, read by every place that explains scoring: (1) the opening card's win line, made true in both modes; (2) a "How you win" section in the in-game menu with the whole list (score, life rule, debt, Second Chance, record, place); (3) the life's Episode 1 summary labels its number "Birth money" and says it does not count, instead of "Your score"; (4) "points" become "coins" in the gap and rival lines; (5) the dead "Second Chance points" strings and the always-zero piece leave the UI (the engine field stays, see Removals).
- **Files.** `src/ui/copy/en.json`, `src/ui/play/Opening.tsx`, `src/ui/play/OnAir.tsx`, `src/ui/play/PlayGame.tsx`, new `src/ui/play/Goal.tsx`.
- **Risks.** Word counts on the summary (50-word cap, B.8) and the opening card; the fit sweep. No engine change.

### 4.2 Continuity between episodes

- **Current.** In a life the summary's button reads "On to Episode N" (`PlayGame.tsx:507`) and the next screen is the new episode's rules card (`EpisodeIntro`, `PlayGame.tsx:43`). Nothing says why the next episode follows, what carried over, or how the last one changed your position. The only carried facts the game shows are the bank (top bar and podiums) and the claim record (under podiums).
- **What really carries over in a life** (checked): the bank (`initPlay` once per life; `bankHistory`); the claim and call record (`s.reliability`, read by bots' beliefs in `claims.ts:165` and by HireBot's claim weight at half weight in Episode 4, D-273); the first fair-tax answer from Episode 1 to Episode 5 (R4); effort, used only by Dot's values trait (`playEffortShares`), not shown; the Second Chance before Episode 4. Episode 5's final rules act on everything earned since Episode 1 (`ep5.ts:265`). Hidden cards are dealt again each episode. Nothing else does: for example the Episode 1 rule does not carry into Episode 2.
- **Change.** A "Your life so far" screen before each of Episodes 2 to 5 in a life (a presentation beat in `EpisodeIntro`, before the rules card; no engine step, so rooms and logs are unaffected): one line on why this episode follows, your bank, your score and place with the change since the last episode, your claim record ("Bots remember it", true by the code above), and, only where it is true, the one carry-over that matters next (Episode 2: birth money stays in the bank but the score starts at 0; Episode 5: the final rules act on everything since Episode 1). The summary's place line in a life says the place before the episode ("Place 2 of 4 (was 3)").
- **Files.** new `src/ui/play/Bridge.tsx`, `PlayGame.tsx`, `en.json`.
- **Risks.** One more screen per episode in a life (4 per life; G.5 allows it). The walkthrough and fit sweep must pass at 360 x 760.

### Terminology

- **Current.** "Rank" (`play.bar.rankLabel`, `play.daily.shareRank`, `play.a11y.bankOf`) and "Place" (`play.summary.place`) both name the position; "points" and "coins" both name the score; Episode 3's "What was really going on?" says "insurance" while every screen says "cover".
- **Change.** One glossary (D-275): **bank** (coins you hold; can go below 0), **debt** (a bank below 0), **score** (what ranks you, in coins), **place** (your position by score), **record** (claims kept and calls right), **claim**, **call**, **cover**. Player-facing strings follow it.

### Fix 1: Episode 4 policy C has no short description

- **Current.** `play.l4.policy.short.C` is `""` and `Episode4.tsx:309` leaves the line out (V9, D-239's wording choice).
- **Change.** A short line that says what changes and who pays: "A group with no complex hire gets its best worker who passed." D-239 is named as changed.

### Fix 2: say before the vote that the table pays for Cheaper Childcare

- **Current.** `play.l4.policy.short.D` is "Long hours cost 20." (typed). The table's share appears only in the Why panel (`play.l4.policy.long.D`) and after the round (ledger line "Childcare cost"). The engine: `careSubsidy` (`ep4.ts:132`) and the levy, an equal share of the round's subsidy from every contestant (`ep4.ts:670`).
- **Change.** The tile itself says it: "Childcare long hours cost {sub}, not {full}. Everyone pays the difference in equal shares.", both numbers from `L4.CHAOS_COST_SUBSIDIZED` and `L4.CHAOS_COST`.

### Fix 3: Episode 5, before paying, say the paid player may still vote no and whether the coins come back

- **Current (engine).** A payment is made only with a real proposal (`ep5.ts:487`). The coins move at the end of the finale in every case (`withDonations`, `ep5.ts:83`, applied in `finalize` whether the change passed or failed); nothing returns them. The recipient's vote is its own decision (`VOTES` step, `ep5.ts:497`), so it may vote no. The screen says only "Pay for a yes vote:" (`Episode5.tsx:159`); the rules card says "pay for yes votes".
- **Change.** Under the payment chips: "They can still vote no. They keep the coins even if your change fails." The rules card says "pay someone to vote yes" instead of "pay for yes votes".

### Fix 4: a test that fails when a setting's number is typed into Play's text

- **Current.** About 25 Play strings type a number that is a setting: every Episode 1, 2 and 4 event effect, the Episode 4 training line ("80% ... 30%"), the judge's "Base pay 40", policy D's 20 and 80, Episode 1's rule descriptions (40, 100), the inheritance (60), the Episode 3 storm and price war, the lobbyist (60, 40), Episode 2's "20 base".
- **Change.** `tests/engine/play-numbers.test.ts`: it flattens the Play settings (`PLAY` and the Study level settings Play reads: `L1` to `L5`) into a set of values; it scans every string under `play.*` in `en.json`, strips `{placeholders}`, and fails on any number (or percentage) equal to a setting value, unless the string is on a short allowlist of numbers that are not settings (brand names such as "HireBot 3000", "1970s", the playtest's "10 s"), each with its reason. Every flagged string gets placeholders filled from the setting at the call site.
- **Risk.** Small integers (1 to 4) are rounds, episodes and seat counts as often as settings; the test ignores whole numbers below 5 unless they are percentages, and says so.

### Economics

No rule or payoff changes in this stage, so no simulation is needed beyond confirming the engine is untouched: if the rules hash stays `1aeb06b451cb1f03`, the cached baseline grid in `docs/sim-baselines/1aeb06b451cb1f03/` stands for before and after.

## Results

- **4.1 (D-274).** One block, `play.goal.*`. The opening card's win line is now true in both modes ("Score: the coins you make. Highest score wins. In a whole life, birth money from Episode 1 does not count."). Every Play menu has "How you win" (`GoalMenu`, `src/ui/play/Goal.tsx`): score, the life rule, debt, the Second Chance (life only, its coins from `PLAY.SECOND_CHANCE_COINS`), calls, the record, place, extras. A life's Episode 1 summary labels its number "Birth money" and says everyone's score starts at 0 in Episode 2. A unit test checks that sentence against the engine: at a life's Episode 2 intro every `playScore` is 0 while the banks differ (`tests/ui/v17.test.ts`).
- **4.2 (D-276).** "Your life so far" screen before each of Episodes 2 to 5 in a life (`src/ui/play/Bridge.tsx`, a beat inside `EpisodeIntro`, no engine step): why this episode follows, your bank, your score and place, how your bank moved in the last episode, your claim record when there is one. The summary in a life says the place before the episode ("Place 2 of 4 (was 3)."). The life e2e now checks that the bridge appears at Episodes 2, 3, 4 and 5.
- **Terminology (D-275).** "Place" replaces "rank" in the bar, the share line and the screen-reader label; score gaps and the rival line say "coins"; Episode 3's "What was really going on?" says "cover".
- **Fix 1 and 2 (D-278).** Policy C's tile: "One per group, if one passed."; policy D's tile: "Everyone pays for it." A new screen before the vote, "Four rules for HireBot", gives each policy's full line, including "Childcare long hours cost {careCut}, not {careFull}. Everyone pays the difference, in equal shares." The vote screen stays under D-218's 30 words.
- **Fix 3 (D-279).** Under the payment chips: "They can still vote no. They keep the coins even if your change fails." Checked against the engine: payments move in `finalize` whatever the result (`withDonations`), and the recipient's vote is its own decision. The rules card says "pay others to vote yes".
- **Fix 4 (D-277).** `tests/engine/play-numbers.test.ts` plus `src/ui/play/settingVars.ts`; 29 Play strings now take setting numbers from placeholders; 8 allowlisted strings, each with its reason. The Floor 50 challenge's threshold became a named constant (`FLOOR_CHALLENGE`).

## Economics

No file under `src/engine` or `src/shared/flow.ts` changed. `npm run build` (which runs `rules-version --check`) reports hash `1aeb06b451cb1f03`, the same as `origin/main`, so the cached grid in `docs/sim-baselines/1aeb06b451cb1f03/` is both the before and the after. No E or F check can change.

## Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `1aeb06b451cb1f03` |
| unit tests (vitest, incl. `golden.test.ts`) | 39 files, 333 tests, all pass |
| e2e, local (fit sweep at 360 x 760, desktop, chat overlap, life walkthrough) | 63 passed, 47 skipped (room specs, run below), 4.7 min |
| room specs on a local server (`wrangler dev`, port 8788) | 7 passed (multiplayer 4, versions 3), 2.7 min |
| life walkthrough at 375 x 760 | every screen 760 px high, no overflow |

## Time per phase

Reading RUNPLAN and the brief: about 10 min. Plan and code: about 15 min. Unit tests and build: about 3 min. Local e2e: 5 min. Room specs: 3 min. Report and commit: about 5 min.

## Needs Amir

- [AUTORUN, review] The Episode 4 policy vote is now two screens (explainer, then vote) and the vote screen has no "Why?" panel. If two screens feel slow, the alternative is a shorter long line on each tile and a cap above 30 words.
- [AUTORUN, review] The bridge screen adds 4 screens to a life. Its record line shows only when you have made a claim or call.
- [AUTORUN, review] The life's Episode 1 summary no longer says "Your score"; it says "Birth money" and that it does not count. Check that this reads as intended.

Rules hash: `1aeb06b451cb1f03`

Human validation: NOT DONE
