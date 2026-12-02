# Gameplay audit report

Branch `audit-fixes`, made from `main` at `ef05e1c` (V6 merged). Decisions D-222 to D-229 in `DECISIONS.md`. Rules hash `a2718a284d20dc10` to `583fc014cb82eb51`. Not merged, not deployed: the room server must be redeployed with the new hash before rooms work with this branch. Study is untouched and its golden test passes.

Every number below comes from bot-only simulation. It describes the bots, not people. No person has played this version.

## 1. What was already done before this work

The audit was written against `dd7c29d` (V5). `main` had since merged V6, which fixed two audit items:

- **Episode 4 judge rotation (audit P0.2).** D-217: the first judge is drawn at random and the order goes round the table; at 3 seats the episode has 3 rounds, so every seat judges exactly once. Measured here: judge turns per seat are 2.00 / 1.00 / 1.00 at 2 / 3 / 4 seats, unequal in 0% of 400 games at each size. The test that encoded fixed seat order was already replaced.
- **Episode 4 judge screen (audit P2.2).** D-218: one worker at a time, the test stamp, the claim, one suggestion line; probability detail behind "Why?".

## 2. Mechanics changed

| ID | Audit item | Change |
|---|---|---|
| D-222 | P0.4 | Help the Poorest (P4) is claimable, so every Episode 1 vote can be claimed truthfully. Bots claim P4 when they vote it but do not bluff with it (see section 4). |
| D-223 | P0.1 | A tie in the Hustle Prize vote goes to the audience: it backs the tied contestant who looks hardest-working from public facts (this round's income and claim, weighed by the speaker's record). At 2 seats this decides every round. |
| D-224 | P0.3 | The Bar needs a strict majority of the other members and at least two votes. Nobody can be barred at 2 seats. Formula, comments, copy, bot options and tests agree. |
| D-225 | P1.1 | Cheaper Childcare is funded by an equal levy on every contestant, shown as "Childcare levy". Bots count the expected levy when voting. |
| D-226 | P1.3 | Receipts: a lie is "exposed" only if a call caught it, otherwise "unchallenged". No receipt says a lie paid. |
| D-227 | P1.5 (your decision) | Give is off for human players (engine and UI). Bots still give. The "Open hand" challenge is removed. |
| D-228 | P1.2 (your decision) | Bot calls stay off; no recalibration. Solo players are told "Only you can call: bots never do." |
| D-229 | P1.4, P2.3 | Second Chance explains score versus bank; the finale beat says rows are score and podiums are banks. The finale sims report redistribution instead of "the Episode 4 leader loses". Play copy states the lower-middle tax vote at 2 and 4 seats. |

Not changed: 2-seat Episode 3 risk deals stay independent. A forced HIGH/LOW mix at 2 seats would tell each player the other's card. Tables with one risk type: 50.5% at 2 seats, 0% at 3 and 4.

## 3. Results, before and after

400 bot games per seat count per episode (seeds `ga`), NORMAL. Before = `main` (`a2718a284d20dc10`).

**Hustle Prize (Episode 2)**

| Seats | Rounds split, before | After | Ties decided by the audience, after |
|---|---|---|---|
| 2 | 100.0% | 10.9% | 100% |
| 3 | 17.9% | 4.5% | 18.8% |
| 4 | 25.2% | 5.8% | 26.3% |

At 2 seats, "the prize misses the hardest worker in some round" went from 0.0% (the prize was always split) to 27.2%, and overclaiming effort won or shared the prize 38.0% of the time instead of 100%.

**The Bar and the pool (Episode 3, 1,000 games for the E checks)**

| Seats | Bars per game, before / after | Bars that hit a high-risk player | Rounds after launch with nobody insured |
|---|---|---|---|
| 2 | 0.73 / 0 | 38.8% / n.a. | 74.3% / 55.3% |
| 3 | 1.19 / 0.10 | 79.3% / 100% | 66.3% / 55.4% |
| 4 | 0.61 / 0.35 | 89.9% / 95.8% | 53.8% / 51.9% |

At 2 seats the old bar mostly excluded low-risk players. E3a to E3d pass at 3 and 4 seats before and after. E3a fails at 2 seats both before and after (1.55, target 2).

**Policy vote (Episode 4)**

| Seats | A | B (Blind Hiring) | C | D (Cheaper Childcare) |
|---|---|---|---|---|
| 2, before / after | 9.0% / 11.0% | 57.3% / 62.0% | 8.5% / 11.5% | 25.3% / 15.5% |
| 3, before / after | 9.0% / 10.8% | 63.0% / 71.0% | 6.5% / 9.0% | 21.5% / 9.3% |
| 4, before / after | 1.3% / 5.3% | 71.5% / 78.3% | 4.0% / 7.8% | 23.3% / 8.8% |

D was never dominant (B was). With the levy, D is chosen less, as expected once it has a cost. E4a passes at every size before and after.

**Episode 1 claims.** At 4 seats the claim mix and the share of kept claims (88.0%) are identical to before. Bots now claim P4 at 2 and 3 seats when they vote it (293 and 30 claims).

**Finale (300 lives, 4 seats, seeds `ga-run`)**

| | Before | After |
|---|---|---|
| Gap compression by the finale rule (earnings since Ep1) | not measured | 29.9% ± 2.0 |
| Bottom earner's change from the rule | not measured | +44.6 ± 3.3 coins |
| Coins moved to those helped | not measured | 62.2 ± 4.6 |
| Floor above someone's earnings | not measured | 6.0% of lives |
| Rule keeps the earnings order | | 100% of lives (as the math says) |
| Ep4 leader loses the finale | 10.0% (target 20%) | 9.7% (reported only) |
| Final order = order after Ep2 | 9.7% | 10.3% |
| Born poorest wins | 39.7% | 38.3% |
| Score gap 1st to 4th, median share | 51.9% | 51.5% (target 40%, missed before and after) |

**Calls.** 0 bot calls in 200 lives: bots never call, by design. Accuracy and false-positive rates were not re-measured (your decision not to retry bot calls).

**Episode 2 tax, lower median.** Tax 0% wins in 71.8% / 46.0% / 71.0% of games at 2 / 3 / 4 seats. The 3-seat table uses the true median; at 2 and 4 seats the lower middle vote pulls toward low tax. The rule is unchanged; only the copy now says so.

## 4. Problems found while fixing

- **P4 as a bluff.** With P4 claimable, bots at 4 seats used it as a bluff: kept claims fell from 88% to 47%. Episode 1's lie cost was tuned when only P1 to P3 could be claimed. Fixed by leaving P4 out of the bots' bluff set.
- **Episode 3 F-f at 3 seats now fails its gate.** "Some contestant goes into debt" fell from 36.0% to 23.2% (target 30% to 70%), because fewer people are barred and left uninsured. At 2 seats it was already failing (21.7% to 12.6%). At 4 seats it still passes (31.0%).

## 5. Validation

- `npm test`: 236 passed (24 files), golden Study test included.
- `npm run build`: passes.
- `npm run e2e`: run with `PW_EXECUTABLE=/opt/pw-browsers/chromium` (this machine has a different Playwright browser build). Full suite: 19 passed, 6 skipped, 3 failed, all caused by this work (an Episode 3 spec clicked the removed Give bar; the Policy D line pushed the policy screen to 31 words). Both fixed; the two affected spec files then passed 10 of 10 that ran. The full suite was not rerun after the fix.
- Sims: `npm run sim -- --ruleset PLAY --mode EPISODE --episode N --players 2|3|4` for every episode, NORMAL only, plus `sim/gameplay-audit.ts` and `sim/runaway.ts`. EASY and HARD were not swept (HARD covered only by a 2- and 3-seat bar unit test).

## 6. Decisions for the owner

1. **The Bar at 3 seats.** Strict majority means both other members must agree, so bars almost vanish (0.10 per game) and F-f fails at 3 seats. Options: accept it; or allow one of two voters at 3 seats only (the old rule there) and keep the 2-seat ban; or raise Episode 3's loss at 3 seats to bring debt back.
2. **Blind Hiring dominates Episode 4's vote** (62% to 78% after). It may need its own trade-off, as D now has.
3. **Lower-median tax.** Keep (now disclosed), or use the upper or true median at even seat counts.
4. **The score gap target** (median 51.5%, target 40%) is still missed; it was missed before.
5. **Merge and room server redeploy** with `583fc014cb82eb51`.

## 7. Still needs people

- Whether the audience tie-break feels fair at 2 seats, or arbitrary.
- Whether players notice and understand the childcare levy line.
- Whether "Only you can call" reads as an advantage or as a missing feature.
- Whether players miss Give, or never wanted it.
- Whether the Second Chance and finale notes stop the "why them, not me?" confusion.
- Episode 3's load: claim, bar, cover, gym and the wheel in one round. Not changed here; it needs observation first.
