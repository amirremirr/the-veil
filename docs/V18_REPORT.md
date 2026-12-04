# V18 report: Stage 2 of the redesign brief (Episodes 1 and 2)

Branch `v18` from `v17` at `5641f97`. Not merged. Source: `docs/REDESIGN_BRIEF.md` sections 5 and 6 and 16 (Stage 2). Decisions D-280 onward in DECISIONS.md.

## Removals

Each was traced with grep over `src/`, `tests/` and `scripts/` before it went (no other reader).

- `play.l2.tax.none` and `play.l2.tax.shared` ("No tax", "Shared out" on the tax tiles): replaced by what one more hour pays. D-281.
- `play.did.worked` (the round result's mixed "You worked {e} hours (pay minus the cost of your hours)" row): split into talent x hours, the cost of hours, and base pay. D-284.
- The separate audience-read paragraph was never added to the last round's prize result: the line joins the prize-votes paragraph there, so the screen fits 360 x 760.

No mechanic, screen or decision was removed.

## Plan (written before the code changed)

Every "current behaviour" line was checked in the code on `v17`.

### Episode 1

#### 5.A Explain the four rules

- **Current.** The vote tiles say one short line each: "No tax.", "Everyone gets at least {floor}.", "Gap at most {gapCap}.", "Poorest gets most." (`play.l1.rule.*.desc`, read in `VoteScreen1`, `src/ui/play/Episode1.tsx:95`). The rules card (`play.howto.L1`) says the tax is shared and some leaks. Nothing says who gains most from each rule, what it costs, or that the leak makes the total smaller. The engine computes each rule's tax with `solvePrinciple` and the after-tax money with `afterTaxEqualRebate` (`outcome1`, `src/engine/play/ep1.ts:70`); cards are dealt uniformly from the public deck (`shuffle(P.deck).slice(0, n)`, `ep1.ts:233`), so the expected result of each rule for each card can be computed from public facts only.
- **Problem.** A player votes without seeing the trade-off; "leaks" is never connected to "the total shrinks".
- **Change.** A new in-flow screen before round 1's claim, "Four rules for sharing": a table with one row per rule and three numbers, computed by the engine's own `outcome1` over every possible deal (`orderedDraws`): what you keep on average if you get the lowest card, if you get the highest card, and how many coins the leak takes from the table. Under it, two lines: tax money is shared equally; some leaks away, so more tax means a smaller total. The numbers use only the public deck and this round's event (a Strike doubles the leak), never anyone's card. Marked "average over every deal".
- **Files.** new `src/ui/play/preview1.ts`, `Episode1.tsx`, `PlayGame.tsx` (`DecisionFlow1`), `en.json`.
- **Risks.** Fit at 360 x 760 (a 4-row table); the preview must match the engine (unit test against `outcome1` on a hand-checked case).

#### 5.B The Peek

- **Current.** "New incomes this round. See yours first for {c} coins." and "Everyone sees that you peeked, not what you saw." (`play.l1.peek.how`, `.public`; `PeekScreen`, `Episode1.tsx:38`). The engine shows the peeker only its own card (`privateInfo.income`, `ep1.ts:281`).
- **Problem.** It does not say that you see only your own card, not the others', nor why that might change your vote.
- **Change.** Two lines: "You see only your own card, not anyone else's." and "If you know your card, you can vote for the rule that pays it best." The cost and the public mark stay.

#### 5.C Claims and calls in Episode 1

- **Current.** Every round has a claim screen ("What do you tell the table?") and the vote screen carries optional call chips (`ClaimScreen1`, `VoteScreen1`). The rules card names both. Bots read claims, weighed by record (`predictVote`, `ep1.ts:89`).
- **Evaluation (no human data).** The claim is the one public signal in Episode 1 and the only way the vote becomes social; removing it would leave a silent secret ballot. Calls are already optional chips, not a screen. The risk the brief names is overload on the first screens; the new rules screen goes before the claim, so the first claim is made after the rules are explained.
- **Change.** None to the mechanics. Recorded as [AUTORUN, review]: human testing should check whether first-time players understand the claim in round 1.

#### 5.D The final reveal

- **Current.** `CardsReveal1` (`Episode1.tsx:154`) stamps every claim TRUE or LIE, lists peekers' votes next to their incomes, and names the biggest promise breaker. The rounds' results screens show each player's income and money after the rule (`IncomesBeat`).
- **Problem.** It does not say how your own card fared under each rule, nor what the episode shows.
- **Change.** A new beat after the reveal, "Your card under each rule": for the last round, your income under each of the four rules (exact, `outcome1` on the real incomes of that round, before peek costs and gifts), the winner marked; whether you kept your claim; and one computed line: how many peekers voted for the rule that paid their own card best ("2 of 2 peekers voted for the rule that paid their own card best.") or, with no peekers, "Nobody peeked. Every vote was made behind the veil."

### Episode 2

#### 6.A The tax decision

- **Current.** `TaxScreen` (`src/ui/play/Episode2.tsx:57`): "The middle vote wins... Tax is shared, and some is lost." Tiles: "No tax" or "Shared out". The engine: money = (1 - t) y + R / n - cost, with R = t Y (1 - kappa t) (`wealth`, `src/engine/play/ep2.ts:72`), and the tax holds for all rounds (`l.t` set once, `ep2.ts:347`).
- **Change.** Each tile says what one more hour pays you at that tax, before the cost of the hour: talent x pay per hour x ((1 - t) + t (1 - kappa t) / n), from your own talent card (exact, the derivative of the engine's formula). A line says the tax holds for all {rounds} rounds.

#### 6.B Talent, effort and luck in the round result

- **Current.** The round's "What your choices did" (`choiceRows`, `src/ui/play/Choices.tsx:101`) has one row "You worked {e} hours (pay minus the cost of your hours)" that mixes base pay, talent x hours and the cost of hours; the die and the tax are separate rows.
- **Change.** Split into: "Talent {a} x {e} hours x {m}." (the talent-and-effort earnings, exact: income minus base pay minus die), "The cost of {e} hours." (the hours line), the die row as now, the tax row as now, and base pay goes into the usual row ("Base pay and living costs."). The rows still add up to the bank change.

#### 6.C The Hard Work Prize

- **Current.** The vote screen says "They win the {n}-coin Hard Work Prize. Not you. A tie goes to the audience's pick." The 2-seat case is already handled (D-223): the vote is filled in and a line says the audience decides; the engine sends every 2-seat tie to the audience's read. A caught liar cannot win (`ep2.ts:380`), which no screen says.
- **Change.** A new screen before the first prize vote of the episode, "The Hard Work Prize": what you vote on (who worked the most hours this round), what you can see (incomes, claims, the audience poll where shown), what is hidden (hours, talent and dice), what the winner gets ({prize} coins), how it is decided (most votes, never yourself; a tie goes to the audience's read of income and claims; someone caught lying cannot win). At 2 seats the screen says the audience decides every round. Later rounds go straight to the vote.

#### 6.D Repetition

- **Current per round:** hours, claim, prize vote with optional call, a free guess on the hours screen (`GuessRow`).
- **Evaluation.** Each has its own decision: hours set income and cost; the claim is the only signal about hours; the prize vote is the judgment; the call punishes a lie. None is removed. What repeats is reading: the prize rules are now explained once (6.C) and the vote screen keeps one short line. The round result now says what the audience believed about you (6.E), which gives the round 2 and 3 claims a new piece of information.

#### 6.E Feedback

- **Change.** On the next round's first screen (and the last round's prize result), one more line: "The audience thought you worked a lot: {p}." from the poll the engine already computes (`poll`, `ep2.ts:455`), not shown on Hard (D-164). In the final reveal, one computed line for "two people with different hours": the round where someone worked more hours than another but made less ("Round 2: Ana worked 8 hours and made 90. Ben worked 3 hours and made 120. Talent and dice did the rest.").

### Economics

No rule or payoff changes. Every number is read from the engine's functions and settings. If the rules hash stays `1aeb06b451cb1f03`, the cached grid stands for before and after.

## Results

- **5.A and 5.B (D-280).** "Four rules for sharing" before round 1's claim. Example at 4 seats, Normal, deck 10/40/110/300: Free Market 10 / 300 / lost 0; Safety Net 41 / 230 / 23; Middle Way 61 / 148 / 90; Help the Poorest 68 / 83 / 166. The Peek screen says you see only your own card and why it can change your vote.
- **5.C (D-285).** Claims and calls kept; the rules screen now comes before the first claim.
- **5.D (D-283).** "Your card under each rule" after the reveal, exact for the last round, with your claims kept and what the peekers did.
- **6.A (D-281).** Tax tiles: "1 more hour: +3.2" at 0% down to "+1.2" at 80% (talent 1.6 x 4 per hour, 4 seats); the tax holds for all rounds.
- **6.B and 6.E (D-284).** Round result rows: talent x hours, cost of hours, die, tax and share, base pay with living costs; they add up to the bank change. The audience's read of you each round. The surprising pair in the final reveal.
- **6.C (D-282).** The prize explained once; the 2-seat case already handled (D-223).
- **6.D (D-285).** No interaction removed; the reading that repeated is gone.

New unit tests: `tests/ui/v18.test.ts` (the preview against `outcome1`, Free Market leaks nothing at 2, 3 and 4 seats, the tax tile against a finite difference of the money formula, the round rows add up on three seeds).

## Economics

No file under `src/engine` or `src/shared/flow.ts` changed. `npm run build` reports `rules hash 1aeb06b451cb1f03 is current`, so the cached grid in `docs/sim-baselines/1aeb06b451cb1f03/` is before and after. No E or F check can change.

## Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `1aeb06b451cb1f03` |
| unit tests (incl. `golden.test.ts`, plain English, setting numbers) | 40 files, 337 tests, all pass |
| fit sweep at 360 x 760 | 30 passed (after a fix: the Peek screen was 792 px high and one last-round prize result 776 px; the Peek title is a size smaller and the audience line joined the votes paragraph) |
| rest of the local e2e (desktop, life walkthrough, chat overlap, play) | 33 passed, 17 skipped (room specs, below) |
| room specs on a local server | 7 passed |
| walkthroughs Episode 1 and 2 at 360 x 760 | every screen 760 px high; the new screens checked by eye |

## Time per phase

Plan (reading Episode 1 and 2 code, writing the plan): about 12 min. Code: about 15 min. Unit tests and build: about 5 min. e2e and fit fix: about 10 min. Room specs: 3 min. Report: about 5 min.

## Needs Amir

- [AUTORUN, review] The rules table shows averages over every deal. With 2 or 3 seats the lowest card may not be dealt; the column is "if you get it". Check that players read "Card 10" as "if you get the 10".
- [AUTORUN, review] Episode 1 keeps claims and calls (D-285). A human test should check whether the round 1 claim is understood.
- [AUTORUN, review] The prize screen says hours are hidden until the end; the Security Cameras event shows them for one round, which the event card says.

Rules hash: `1aeb06b451cb1f03`

Human validation: NOT DONE
