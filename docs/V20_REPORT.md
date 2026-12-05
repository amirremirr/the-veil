# V20 report: Stage 4 of the redesign brief (Episode 5)

Branch `v20` from `v19` at `337dcbe`. Not merged. Source: `docs/REDESIGN_BRIEF.md` sections 9 and 16 (Stage 4). Decisions D-295 onward in DECISIONS.md.

## Removals

- `play.l5.prop.submit` ("Propose this change"): the proposal is now two short steps of one decision, so the button became "Next: pay for votes?" on the first step and "Propose and pay {name} {n}" or "Propose without paying" on the second. Traced with grep over `src/`, `tests/` and `scripts/`: no other reader. D-297.
- The payment chips left the "Propose a change?" screen; they are on the second step. No mechanic, decision or screen was removed.

## Plan (written before the code changed)

Every "current behaviour" line was checked in the code on `v19`.

### 9.A How the first rules are set

- **Current.** `VeilScreen` (`src/ui/play/Episode5.tsx:103`) says "You do not know your coins yet." and shows two chip rows, tax and minimum. The engine sets the rules to the lower middle of the tax votes and, separately, the lower middle of the minimum votes (`lowerMedian`, `src/engine/play/ep5.ts:469`). The bank screen (`IncomesScreen`, `Episode5.tsx:171`) says "The middle vote won: {rules}." Nothing says the two are counted apart, or that the pair can be one nobody chose.
- **Change.** One line on the vote screen: tax and minimum are counted apart, the middle vote wins each, and the pair can be one nobody picked. On the bank screen, when no one's vote equals the adopted pair (public after the vote), one more line says so.
- **Files.** `Episode5.tsx`, `en.json`. **Risk.** Fit at 360 x 760.

### 9.B Proposal decision support

- **Current.** `ProposeScreen` (`Episode5.tsx:136`): two steppers and the payment chips; no number says what the change would do. The votes screen (`VotesScreen`, `Episode5.tsx:199`) lists each proposal's tax and minimum only.
- **What is computable and public.** In a single episode the rules act on the dealt incomes (`constitutionWealth`, `src/engine/levels/level5.ts:95`), which every player sees on the bank screen. In a life they act on each player's earnings since Episode 1 (`wholeBankRule` on bank minus `bankBase`, `ep5.ts:111`, `ep5.ts:128`), and banks and the Episode 1 bank are public. So the exact effect of a change on everyone, before payments and calls (which are not known when you propose), can be computed from public numbers only.
- **Change.** A preview box under the steppers, live as you change them: your coins if it passes, each other player's, the coins moved between players, and the coins lost to the tax leak (the change in the total). Marked "Exact, before payments and calls." The votes screen gets a "You" column: what each proposal does to your money against the rules now. New `src/ui/play/preview5.ts` calls the engine's own functions; nothing private is used.
- **Risk.** Fit (the box adds four lines); the life base must match the engine (unit test).

### 9.C Lobbying payments

- **Current.** Done in part by D-279 (Stage 1): "They can still vote no. They keep the coins even if your change fails." The engine moves the coins in finalize whatever the vote (`withDonations`, `ep5.ts:84`, applied in `roundW`, `ep5.ts:128`); the payee is free to vote no. Not said: when the coins move, and that in a life they land before the final rules (so the rules tax them too).
- **Change.** "The coins move at the end." added to the rule line, and in a life one more line: "In a life, the coins land first, so the final rules count them too." Who receives is the player you pick; refund: none; failure: they keep it. All five of the brief's questions are now answered on the screen where you pay.

### 9.D The final reveal

- **Current.** The result reveal (`EpisodeSummary`, `src/ui/play/PlayGame.tsx:612`) shows each change's ballot with every voter's YES or NO and the BROKE stamp for a broken claim (`ballots5`, `Episode5.tsx:256`), then the final rules, who you paid and how they voted, your score and place; per-player money is on the cast's banks and in "Details". Not said in one place: how the rules moved from the veil vote, whether your own change passed and by how much, and what the rules did to your money.
- **Change.** A "How your finale went" beat after the ballots: the rules from the veil vote to the end (or that they stayed), your change passed or failed with its yes votes and the votes needed (or that you proposed none), and what the final rules did to your money (the engine's ledger line `rule`).

### 9.E Claims and calls in the finale

- **Current.** The finale already has a commitment mechanic for bots: before the votes each bot may claim YES or NO on each change (`CLAIM` step, `ep5.ts:355`), the ballot reveal stamps a broken claim BROKE, and a human voter can call a claim. Humans make no claims.
- **Evaluation.** A human claim step would add a decision screen and change payoffs and bots' reading of claims, so the E checks; the bots' public promises already make the vote social and let the human punish a broken one. Not added. [AUTORUN, review]

### Economics

No rule or payoff changes. If the rules hash stays `1aeb06b451cb1f03`, the cached grid stands for before and after.

## Results

- **9.A (D-295).** The vote screen says the two are counted apart; the bank screen says "Nobody voted for exactly this pair. It is the middle tax with the middle minimum." when that happens (seen at 4 seats, fit-a: the rules were 10%, 40 and no one had voted that pair).
- **9.B (D-296).** Example (4 seats, Normal, fit-a, proposing 30%, 25 against 10%, 40): "If it passes, you: −38. Others: Marigold +6, Ugo +18, Dot −10. Coins moved: 24. Lost to the leak: 23. Exact, before payments and calls." The votes screen's "You" column shows −109, 0, −88, 0 for the four proposals.
- **9.C (D-297).** The payment is a second step of the proposal (the preview and the payment chips together were 787 to 793 px high at 360 x 760): "Pay someone to vote yes?", your change, the chips, the rule line, the life line, "Propose and pay {name} {n}" or "Propose without paying", and "Back to the change". Nothing is sent until the last button.
- **9.D (D-298).** "How your finale went" is a tap screen between the ballots and the ranking (a reveal step would have been skipped with reduced motion): "The rules went from Tax 10%, minimum 40 to Tax 30%, minimum 40. Your change passed: 3 of 4 voted yes. Against no tax and no minimum, the final rules moved your money by +12."
- **9.E (D-299).** No new mechanic; recorded for review.

New unit tests: `tests/ui/v20.test.ts` (the money under each rule against `constitutionWealth` in a single episode on two seeds and against `wholeBankRule` with the engine's `bankBase` in a life; the effects add up to the total, the leak only takes coins, an unchanged rule moves nothing).

## Economics

No file under `src/engine` or `src/shared/flow.ts` changed. `npm run build` reports `rules hash 1aeb06b451cb1f03 is current`; the cached grid in `docs/sim-baselines/1aeb06b451cb1f03/` is before and after. No E or F check can change. E4b at 2 seats Easy in a life was failing before this run (D-273) and is unchanged.

## Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `1aeb06b451cb1f03` |
| unit tests | 42 files, 342 tests, all pass |
| fit sweep at 360 x 760 | 30 passed |
| rest of the local e2e | 33 passed, 17 skipped (room specs, below) |
| room specs on a local server | 7 passed |
| walkthrough Episode 5 at 360 x 760 | every screen 760 px high |
| proposal, payment and finale screens at 360 x 760 (scratch Playwright check, 2 to 4 seats, Easy to Hard, a change and a payment chosen) | every screen 760 px high after two fixes: the preview lines were shortened (787 px), and the payment moved to its own step (793 px) |

## Time per phase

Plan (reading Episode 5 engine and screens): about 15 min. Code: about 25 min. Unit tests and build: about 5 min. e2e, fit checks and the two fixes: about 35 min. Room specs: 3 min. Report: about 5 min.

## Needs Amir

- [AUTORUN, review] The preview is exact before payments and calls. In a life the rules also act on the payments; the preview leaves them out, and says so.
- [AUTORUN, review] The finale's money line is against no tax and no minimum (the engine's ledger), not against the veil vote's rules. The preview and the "You" column are against the rules in force.
- [AUTORUN, review] No human claim step in the finale (D-299). Bots' YES and NO claims and the BROKE stamp stay the commitment mechanic.
- [AUTORUN, review] The proposal is two taps longer when you propose a change (the payment step).

Rules hash: `1aeb06b451cb1f03`

Human validation: NOT DONE
