# V19 report: Stage 3 of the redesign brief (Episodes 3 and 4)

Branch `v19` from `v18` at `820dd01`. Not merged. Source: `docs/REDESIGN_BRIEF.md` sections 7, 8 and 16 (Stage 3). Decisions D-286 onward in DECISIONS.md.

## Removals

None. No mechanic, screen, decision or string was removed. One local change of behaviour: Episode 4's round result button always says "Tap to continue" now (it leads to "Why each hire"); the next round's number shows on the next screen.

## Plan (written before the code changed)

Every "current behaviour" line was checked in the code on `v18`.

### Episode 3

#### 7.A The pool

- **Current.** The pool is last round's buyers (`membersOf`, `src/engine/levels/level3.ts:420`). Next round's price is LOADING x PRICE_LOSS x the mean base risk of this round's buyers (`premiumFor`, `level3.ts:190`, applied at `level3.ts:939`); the gym does not lower the price (base risk). With no buyers SafeHands leaves for good (`insurerActive = false`). A barred applicant gets no cover that round and so is not in the next pool (`level3.ts:899`). The screens show the price and a one-line reason ("Last round's buyers were mostly high risk.", `play.l3.reason*`) and the rules card says "Its price follows who buys it." Nothing says who is in the pool, how the price is computed, or what leaving and barring do to it.
- **Change.** A new in-flow screen before round 2's first decision, "How SafeHands sets the price": the pool is last round's buyers ("{k} of {n} bought"), the price formula in words with the numbers from the view (loss, SafeHands' cut), what happens when low-risk players leave (the average risk and the price go up), that with no buyers SafeHands leaves for good, and what barring does. Uses public facts only (who bought is public).

#### 7.B The launch round

- **Current.** In round 1 the engine buys cover for everyone at the pooled price (`isLaunch`, `level3.ts:414`; D-121). The move screen says "SafeHands signed everyone up: {p} coins." only on the decision screen, after the claim.
- **Change.** A new screen before round 1's claim, "Round 1: the launch": SafeHands signs everyone up this round at {p}, the price for a table of average risk; from round 2 you choose, and the price follows who bought.

#### 7.C Worrier and Calm

- **Current.** "Your secret cards" shows the Worrier card and its interest (`MyCardsBeat`, `Episode3.tsx:136`). Nothing says that buying cover is not a signal of high risk.
- **Change.** One line on that screen: "Buying cover is not proof of high risk. A Worrier may buy it to stay out of debt." In the end reveal, one computed line: how many low-risk players bought cover and how many of them were Worriers.

#### 7.D The Bar

- **Current.** "Keep someone out of the pool?" with "Faces show the audience's read. It needs over half the others' votes, and at least two." (`play.move.barHow`). The rule (D-224): a strict majority of the other members, at least two votes; never at 2 seats. Consequences not said.
- **Incentives (reviewed, no rule change).** For a voting member the bar is free: no cost, no stake. Its effects: the barred applicant gets no cover this round (a hit costs the full loss) and is out of next round's pool, so the price next round is the average of the others; barring a low-risk player raises everyone's price. Bots bar only when their expected price saving, weighed by their mission, is positive (`barGain`, `level3.ts:451`), so a bot does not bar a player it believes is low risk. A human can bar anyone for free. Making the bar cost something would change payoffs and the E checks; it is left to Amir (Needs Amir).
- **Change (as built).** A screen of its own before your first bar question says what happens (two lines on the bar screen itself overflowed 360 x 760): who can be barred (an applicant enough members could vote against), what happens to them, to the pool, and to you ("It costs you nothing now. A riskier pool raises your price.").

#### 7.E The market-or-mandatory vote

- **Current.** `RegimeScreen` (`Episode3.tsx:440`): "Which rule for round 4?", three tiles with a short line each. No trade-offs, no preview.
- **Change.** A new screen before the vote, "Round 4's rule": the trade-off in two lines (the market: you choose, low-risk players can leave and the price climbs; cover for all: everyone pays in, nobody can leave or be barred, low-risk players pay more than their risk and high-risk players less), and a preview table: the average cost of a round for a low-risk and a high-risk player, with no gym, under each rule. Market: the cheaper of the current price and risk x loss; half cover: the plan's share plus half the expected loss; full cover: the plan's share. The plan's share uses the table's average risk, as the move screen already does ("roughly"), so the table is marked "estimate". Both risk types are shown, so nothing private is revealed.

#### 7.F Events

Every Episode 3 event but one lasts one round and is reversible (the next round is back to normal); each is announced by its own event screen before the round's first decision (`EventBeat`). Leaked is the exception: once the risk cards are shown they stay shown for the rest of the episode, and risk claims stop (`level3.ts:789`, `level3.ts:1084`).

| Event | What it changes | Who | Keep? |
|---|---|---|---|
| Storm | risk x 1.5, capped at 90% | everyone | keep: raises the stakes of buying |
| Gym Sale | gym costs 3 | everyone | keep: the gym decision changes |
| Price War | price x 0.8 this round only | buyers | keep: a cheap round to join |
| Breakthrough | the loss is 50 | everyone | keep: cover is worth less |
| Leaked | every risk card is shown, for the rest of the episode; claims stop | everyone | keep: the bar becomes informed, and the event card says it |
| Paperwork | the plan costs 5 more | under cover for all | not in the deck (`L3_DECK`), D-115 |

No event is removed: each changes one decision and is said on its own screen.

### Episode 4

8.A and 8.B were done in Stage 1 (D-278): every policy has a short line, Cheaper Childcare says everyone pays, and the explainer before the vote gives the full rules.

#### 8.C HireBot

- **Current.** The judge screen shows the test stamp, the claim bubble and "HireBot says: hire for the complex job." from the meter and the hiring line; "Why?" shows the group, HireBot's belief and the meter (`JudgeScreen`, `Episode4.tsx:172`). Not said in one place: that the meter starts from last year's belief about the group, the test is wrong sometimes (an untrained worker passes {passU} of the time), the judge can give any job, what a wrong hire costs the judge and the table.
- **Change.** A new screen before the first time you judge, "How HireBot decides": what it uses (last year's belief about the group, the test, the claim weighed by the worker's record), what the suggestion means (complex from {line} sure), that you choose, why it can be wrong, and what a bad hire costs (you -{judgeLoss}, the table {mistake}).

#### 8.D Consequences

- **Current.** After hiring, GOOD HIRE and BAD HIRE stamps land on the workers and the judge's pay rows show (`HiresBeat`, at most 45 words). Not shown: what HireBot suggested, whether the judge followed it, or the group belief behind it.
- **Change.** A new screen after each round's hires, "Why each hire": one row per worker (test, HireBot's suggestion, the job given, followed or overruled, good or bad hire) and one line with HireBot's belief about each group before the round (`priorsBefore`).

#### 8.E The worker

- **Current.** "Train this round?": train costs {c} and passes {passT}; skip passes {passU} (`TrainScreen`). Your group and childcare are on "Your card". The pay of each job is not on any worker screen before the hire.
- **Change.** A new screen before your first training decision, "You are a worker": what training costs you and buys, what a pass does, what each job pays, what childcare costs on the complex job, that your group sets HireBot's starting belief, and that the rule voted after round {k} can change this.

#### 8.F The hiring simulation (E4b)

- **Already investigated** in D-271 (diagnosis) and D-273 (partial fix): untrained Squares are hired for the complex job in a life because a long, clean claim record from Episodes 1 to 3 raises the weight HireBot gives a TRAINED claim (`claimCred`, `src/engine/play/ep4.ts:178`) past the point (k >= 0.238) where a claim lifts a passing Square's read over the hiring line, and untrained bots then claim because the claim pays. D-273 halved the weight of earlier episodes' claims; E4b now fails only at 2 seats Easy in a life (18.8% ± 4.6 against 10%), where table honesty alone puts k at 0.210.
- **Human and bot behaviour.** A human judge sees the same suggestion as a bot judge; a human worker's claim gets the same weight from its record. The mechanism is the intended "record pays" effect taken past the line, not a bug in the hiring rule. Not retuned here (the brief says not to move thresholds until tests pass); the choices in D-271 stay with Amir.

### Economics

No rule or payoff changes in this stage. If the rules hash stays `1aeb06b451cb1f03`, the cached grid stands for before and after.

## Results

- **7.A to 7.E (D-286 to D-290).** New screens: the launch (round 1), the price and the pool (round 2), the Bar's consequences (your first bar question), and round 4's rule with a cost preview. Example (4 seats, Normal, fit-a, before the vote): average cost of a round, low risk 10% / high risk 40%: keep the market 14 / 46, half cover 26 / 47, full cover 39 / 39. "Your secret cards" says cover is not proof of risk; the end reveal counts low-risk buyers and Worriers among them.
- **7.F, 8.F (D-294).** Events reviewed (table above); E4b as D-273 left it.
- **8.C to 8.E (D-291 to D-293).** "How HireBot decides" the first time you judge, "Why each hire" after every round, "You are a worker" before your first training decision.

New unit tests: `tests/ui/v19.test.ts` (the regime preview against `mandatoryContribution` and `premiumFor`; "why each hire" rows against the round record on two seeds).

## Economics

No file under `src/engine` or `src/shared/flow.ts` changed. `npm run build` reports `rules hash 1aeb06b451cb1f03 is current`; the cached grid stands for before and after. No E or F check can change. E4b at 2 seats Easy in a life was failing before this stage and still fails (D-273); it is not a new failure.

## Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `1aeb06b451cb1f03` |
| unit tests | 41 files, 339 tests, all pass |
| fit sweep at 360 x 760 | 30 passed (after two fixes: the bar lines moved to their own screen; the regime preview lost one line and some row padding, it was 778 px) |
| rest of the local e2e | 33 passed, 17 skipped (room specs, below) |
| room specs on a local server | 7 passed |
| walkthroughs Episode 3 and 4 at 360 x 760 | every screen 760 px high; the new screens checked by eye ("HireBot said" became "The meter said" in "Why each hire", since the judge is HireBot) |

## Time per phase

Plan (reading Episode 3 and 4 engine and screens): about 15 min. Code: about 20 min. Tests and build: about 5 min. e2e with two fit fixes: about 25 min. Room specs: 3 min. Report: about 5 min.

## Needs Amir

- [AUTORUN, review] The Bar is free for the voter (D-290). Options: leave it (bots only bar on a price saving), make a bar cost the voter a few coins, or let a barred player's next price fall if they were low risk. Any of these changes payoffs and needs the E checks.
- [AUTORUN, review] E4b at 2 seats Easy in a life (D-273, D-294): the choices in D-271 stand.
- [AUTORUN, review] Episode 4 now has a "Why each hire" screen every round (4 more taps). If it slows the episode, it could show only in rounds where the judge overruled the meter or made a bad hire.

Rules hash: `1aeb06b451cb1f03`

Human validation: NOT DONE
