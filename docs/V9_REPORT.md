# V9 report: a bad hire costs something, bots see each policy, Episode 3 debt per person

Branch `v9`, made from `origin/main` at `5c9b385` (rules hash `ad93af408e7348f2`, which already includes V10). Baseline: `docs/V8_REPORT.md`. The "before" Episode 4 grid reproduces V8's numbers exactly on the same seeds (for example C's table total at 4 seats NORMAL is 713.2 ± 5.8 in both), so V10 did not change Episode 4. Only Play changed. Study rules are untouched and `tests/engine/golden.test.ts` passes. Decisions: D-235 to D-238.

Every number here comes from bots. It describes the bots, not people. SE is the standard deviation over games divided by the square root of the number of games, except the `npm run sim` checks, which use its bootstrap SE.

## Summary

| Target | Result |
|---|---|
| Task 1: trained earn clearly more than untrained, every policy | Met with the Task 1 bots (26 to 73 coins). With the final bots, met everywhere except C at 2 seats (26.1 ± 11.8 NORMAL, -4.3 ± 1.3 HARD) |
| Task 1: C not highest table total by construction | Met. With the Task 1 bots, C is never highest and is the lowest in every cell. With the final bots, C is highest again at 2 and 3 seats and ties B at 4 seats. That comes from behaviour (almost nobody untrained), not from bad hires adding coins |
| Task 1: every policy leaves some group worse off | Met with the Task 1 bots (9 of 9 cells). With the final bots, met at 4 seats only. At 2 and 3 seats nobody is worse off under C |
| Task 1: E4a, E4b | Pass in all 9 cells |
| Task 2: judge valued by real gains and losses, quota step applied | Done |
| Task 2: training responds to the policy | Done (table below) |
| Task 2: no policy wins more than 60% of votes | **Not met** in 8 of 9 cells. Tuning stopped. Reason below |
| Task 3: per-contestant debt rate | Done. Target 5% to 15%. Measured 6.9% to 10.1% |
| Copy | Done. The policy screen is at its 30-word limit |

## Task 1. A bad hire must cost something

### What was wrong

An untrained worker in a complex job earned the full complex pay (180 on long hours). Under policy C, each group with no complex hire gets its top worker hired complex. So C pushed untrained workers into complex jobs, and each one added about 100 coins to the table. C had the highest table total in all 9 cells before V9, and it left no group worse off than any other policy.

### Options tested

Both options were tested with the V8 forced-policy method in `sim/v9-ep4-policy.ts`, using the bots as they were (Task 1 bots):

- Each seed is played four times, once per forced policy. Everything up to the vote is identical.
- 400 seeds `v8e4-<seats>-<difficulty>-<k>` per cell, at 2, 3 and 4 seats × EASY, NORMAL and HARD.

The options:

- **(i)** An untrained complex hire earns the simple wage plus a share of the extra pay. `UNTRAINED_SHARE` 0.5 and 0.25.
- **(ii)** Each untrained complex hire charges the table `MISTAKE_COST`, shared equally by every player. 50, 100 and 140.

That is five settings, within RUNPLAN A.6. Per cell, the table below shows:

- which policy has the highest table total;
- which policies leave **no** group worse off than some other policy by more than 2 SE ("none" means the target is met);
- the smallest trained minus untrained gap in coins (mean ± SE), and the policy it occurs under.

| Seats, difficulty | before V9 | (i) 0.5 | (i) 0.25 | (ii) 50 | (ii) 100 | **(ii) 140** |
|---|---|---|---|---|---|---|
| 2, EASY | C top; C; C 2.6 ± 2.1 | C; none; C 42.0 | B; B; B 51.3 | C; none; C 27.3 | B; B; C 52.6 | **B; none; B 58.0 ± 2.5** |
| 2, NORMAL | C; C; C -0.3 ± 2.0 | C; none; C 40.8 | B; B; B 48.3 | C; none; C 25.0 | B; none; C 49.6 | **B; none; B 56.4 ± 2.3** |
| 2, HARD | C; C; C 0.6 ± 2.0 | C; none; C 39.2 | B; B; B 47.7 | C; none; C 25.8 | B; B; C 50.7 | **B; none; B 57.5 ± 2.3** |
| 3, EASY | C; C; C 11.3 ± 2.1 | B; B, C; C 42.9 | B; B; B 49.7 | C; none; C 21.9 | B; none; C 32.8 | **B; none; C 40.5 ± 2.1** |
| 3, NORMAL | C; C; C 12.1 ± 2.0 | B; B; C 42.1 | B; B; B 49.0 | B; none; C 21.4 | B; none; C 31.4 | **B; none; C 39.2 ± 2.1** |
| 3, HARD | C; C; C 12.8 ± 2.0 | B; C; C 43.3 | B; B; B 46.7 | B; none; C 21.8 | B; none; C 30.7 | **B; none; C 37.2 ± 2.0** |
| 4, EASY | C; C; C 17.9 ± 1.9 | B; none; C 44.6 | B; none; B 48.6 | B; none; C 22.7 | B; none; C 27.9 | **B; none; C 31.0 ± 2.0** |
| 4, NORMAL | C; C; C 17.8 ± 1.9 | B; none; C 43.9 | B; B; B 48.2 | B; none; C 22.7 | B; none; C 27.6 | **B; none; C 31.3 ± 2.0** |
| 4, HARD | C; C; C 15.8 ± 2.0 | B; none; C 43.7 | B; B; B 46.7 | B; none; C 19.8 | B; none; C 23.6 | **B; none; C 26.5 ± 2.0** |

Only (ii) at 140 meets all three targets in all 9 cells. Under (i), Blind Hiring stops costing anyone: under every policy, untrained hires lose their own pay, which hurts A more than B.

**Chosen: option (ii), `MISTAKE_COST` 140** (D-235). 140 is WAGE_GREEDY − WAGE_SIMPLE, the complex job's full extra pay, so a bad hire adds nothing to the table. It is taken from the payoffs, not tuned. "Clearly more" was read as at least 20 coins and more than 2 SE.

Judge pay is unchanged. JUDGE_LOSS / (JUDGE_GAIN + JUDGE_LOSS) = 30 / 50 = 0.6 = the threshold, and a unit test checks it.

Table total per game with the Task 1 bots and (ii) 140 (C was the highest before V9: 329 at 2 seats NORMAL, 713 at 4):

| Seats, difficulty | A | B | C | D |
|---|---|---|---|---|
| 2, NORMAL | 231.7 ± 3.6 | 261.3 ± 4.9 | 184.9 ± 4.9 | 236.4 ± 3.5 |
| 3, NORMAL | 372.6 ± 6.5 | 423.5 ± 8.1 | 269.4 ± 8.7 | 384.3 ± 6.2 |
| 4, NORMAL | 515.3 ± 7.6 | 603.0 ± 10.3 | 400.6 ± 9.0 | 535.0 ± 7.1 |

All cells are in `docs/v9/sweep/t1-ii140/`.

## Task 2. Bots see what each policy does

### What changed in `src/engine/play/ep4.ts`

`model4` values one round. It enumerates every combination of each worker's training and test result (at most 3 workers, 64 cases):

- The judge hires by the hiring line on the test meter.
- Under C, the quota step then hires each group's top-meter worker, with ties split evenly.
- Each player's money includes the judge's real expected gains (+20 per good hire) and losses (−30 per bad hire), the childcare share and the mistake share.

`trainModel` sets each worker's chance of training: the share of cost options at which training pays in coins, given how the others train (two passes from an even chance). `botPolicy` scores each policy with these two over the policy rounds, using expected training costs. `botTrain` and the judge's gift use the same model.

### Training share of worker-rounds (%), forced policies, mean ± SE

| Seats, difficulty | before A | before B | before C | before D | after A | after B | after C | after D |
|---|---|---|---|---|---|---|---|---|
| 2, EASY | 44.0 ± 1.8 | 67.6 ± 1.7 | 43.8 ± 1.8 | 50.5 ± 1.8 | 55.9 ± 1.8 | 93.9 ± 0.8 | 99.0 ± 0.4 | 57.4 ± 1.7 |
| 2, NORMAL | 48.0 ± 1.8 | 73.8 ± 1.6 | 47.5 ± 1.8 | 52.9 ± 1.8 | 57.8 ± 1.7 | 96.2 ± 0.7 | 98.8 ± 0.4 | 58.2 ± 1.7 |
| 2, HARD | 44.8 ± 1.8 | 71.1 ± 1.6 | 44.6 ± 1.8 | 50.5 ± 1.8 | 55.8 ± 1.8 | 95.5 ± 0.7 | 99.8 ± 0.2 | 57.5 ± 1.7 |
| 3, EASY | 43.1 ± 1.2 | 62.2 ± 1.2 | 44.7 ± 1.2 | 48.0 ± 1.2 | 53.6 ± 1.2 | 86.5 ± 0.9 | 88.3 ± 0.8 | 55.7 ± 1.2 |
| 3, NORMAL | 42.9 ± 1.2 | 67.2 ± 1.2 | 44.1 ± 1.2 | 48.2 ± 1.2 | 50.6 ± 1.3 | 89.9 ± 0.8 | 89.1 ± 0.8 | 53.1 ± 1.2 |
| 3, HARD | 43.2 ± 1.2 | 68.0 ± 1.2 | 43.8 ± 1.2 | 48.9 ± 1.3 | 50.9 ± 1.3 | 89.8 ± 0.8 | 88.1 ± 0.8 | 53.6 ± 1.2 |
| 4, EASY | 42.5 ± 1.0 | 62.8 ± 1.0 | 43.2 ± 1.0 | 47.3 ± 1.0 | 50.6 ± 1.0 | 85.4 ± 0.7 | 78.9 ± 0.8 | 53.5 ± 1.0 |
| 4, NORMAL | 43.4 ± 1.0 | 68.4 ± 0.9 | 44.2 ± 1.0 | 49.8 ± 1.0 | 50.5 ± 1.0 | 86.2 ± 0.7 | 80.0 ± 0.8 | 53.7 ± 1.0 |
| 4, HARD | 43.5 ± 1.0 | 70.8 ± 0.9 | 44.6 ± 1.0 | 48.0 ± 1.0 | 49.8 ± 1.0 | 87.5 ± 0.7 | 81.1 ± 0.8 | 51.8 ± 1.0 |

Before V9 the bots trained under C exactly as under A, because their model had no quota step. Now training follows what it pays under each policy:

- **Under A and D it pays least.** A Square who passes is still not hired, so these two have the fewest trainers.
- **Under B it pays more.** A pass gets a Square hired.
- **Under C it pays most.** A worker the quota will hire anyway saves their own share of the mistake cost by training (70 coins at 2 seats, 35 at 4).

The share also rose under A and D, because a bad hire now costs the worker a share of 140.

### Vote won (share of games, ± SE), the real vote before forcing, 400 seeds

| Seats, difficulty | before A | before B | before C | before D | after A | after B | after C | after D |
|---|---|---|---|---|---|---|---|---|
| 2, EASY | 14.2 ± 1.7 | 47.8 ± 2.5 | 21.5 ± 2.1 | 16.5 ± 1.9 | 2.0 ± 0.7 | 8.2 ± 1.4 | **84.8 ± 1.8** | 5.0 ± 1.1 |
| 2, NORMAL | 11.2 ± 1.6 | **61.3 ± 2.4** | 11.2 ± 1.6 | 16.2 ± 1.8 | 0.5 ± 0.4 | 2.0 ± 0.7 | **95.2 ± 1.1** | 2.2 ± 0.7 |
| 2, HARD | 11.0 ± 1.6 | **64.8 ± 2.4** | 9.2 ± 1.4 | 15.0 ± 1.8 | 0.0 ± 0.0 | 0.0 ± 0.0 | **99.0 ± 0.5** | 1.0 ± 0.5 |
| 3, EASY | 16.8 ± 1.9 | 54.8 ± 2.5 | 15.8 ± 1.8 | 12.8 ± 1.7 | 9.0 ± 1.4 | 56.2 ± 2.5 | 22.8 ± 2.1 | 12.0 ± 1.6 |
| 3, NORMAL | 9.5 ± 1.5 | **71.2 ± 2.3** | 8.8 ± 1.4 | 10.5 ± 1.5 | 2.2 ± 0.7 | **64.2 ± 2.4** | 24.2 ± 2.1 | 9.2 ± 1.4 |
| 3, HARD | 7.2 ± 1.3 | **76.8 ± 2.1** | 7.8 ± 1.3 | 8.2 ± 1.4 | 1.2 ± 0.6 | **68.8 ± 2.3** | 20.5 ± 2.0 | 9.5 ± 1.5 |
| 4, EASY | 11.8 ± 1.6 | **65.2 ± 2.4** | 9.0 ± 1.4 | 14.0 ± 1.7 | 5.2 ± 1.1 | **81.2 ± 2.0** | 2.0 ± 0.7 | 11.5 ± 1.6 |
| 4, NORMAL | 5.8 ± 1.2 | **76.8 ± 2.1** | 7.0 ± 1.3 | 10.5 ± 1.5 | 1.5 ± 0.6 | **88.8 ± 1.6** | 0.2 ± 0.2 | 9.5 ± 1.5 |
| 4, HARD | 4.2 ± 1.0 | **84.2 ± 1.8** | 4.8 ± 1.1 | 6.8 ± 1.3 | 1.5 ± 0.6 | **91.8 ± 1.4** | 0.5 ± 0.4 | 6.2 ± 1.2 |

Bold: above 60%. The target is met in 3 of 9 cells before V9 and in **1 of 9 after**: only 3 seats EASY, where B wins 56.2% ± 2.5.

The `npm run sim` Episode 4 runs (2,000 games, seeds `v9e4`) agree:

- C wins 82.7%, 95.5% and 98.0% at 2 seats.
- B wins 77.6%, 87.8% and 89.8% at 4 seats.
- B wins 57.6%, 65.3% and 66.3% at 3 seats.

### Why the vote target cannot be met here, and why tuning stopped

**At 2 seats, C is at least as good as every other policy for everyone.**

- There is one worker per round, so C always gives that worker the complex job.
- Training then always pays: the worker's share of a bad hire (70) exceeds every training cost (15 to 60).
- The judge always gets a good hire.

In the forced runs, C is the policy where no group is worse off at 2 seats. Its least favourable comparison is Circles against B, and even there Circles get +28.4 ± 2.7 more under C. Bots that read the payoffs correctly vote C.

**At 4 seats, B gives Squares about 58 coins more than A** (155.6 against 97.8 at NORMAL). It costs Circles 6.8 ± 1.8 coins against D and childcare workers little. The judge earns the most under B, because more workers train.

**Why no tuning fixes it:**

- **Lowering MISTAKE_COST.** At 2 seats C still wins on everything at any cost of about 120 or more, and below about 110 a bad hire adds coins to the table again: Task 1's problem.
- **Changing the bots' noise (λ) or their valuation.** That would make the bots ignore the payoffs, which breaks RUNPLAN B.2.

So I stopped, as instructed. The closest result over the settings tested was the bots before V9: 3 of 9 cells. Among payoff-true settings, the chosen one gives 1 of 9.

Two ways to change the game rather than the bots, not done:

- Let C hire through the quota only when the group's top worker passed the test.
- Run the quota only when a group has two or more workers.

Both are rule changes for Amir to decide.

### Task 1 targets checked again with the final bots

| Seats, difficulty | Highest table total | Policies that leave no group worse off | Smallest trained minus untrained gap |
|---|---|---|---|
| 2, EASY | C (338) | C | C: 41.6 ± 10.5 |
| 2, NORMAL | C (335) | C | C: 26.1 ± 11.8 |
| 2, HARD | C (332) | C | C: -4.3 ± 1.3 |
| 3, EASY | C (513) | C | C: 32.7 ± 3.1 |
| 3, NORMAL | C (514) | C | C: 28.4 ± 3.1 |
| 3, HARD | C (513) | C | C: 28.1 ± 3.0 |
| 4, EASY | C (666), B 663 ± 9 | none | C: 36.7 ± 2.2 |
| 4, NORMAL | C (666), B 664 ± 9 | none | C: 37.1 ± 2.2 |
| 4, HARD | C (674), B 664 ± 9 | none | C: 35.7 ± 2.3 |

**C's high total is behaviour, not construction.** Under C almost every worker trains, so there are almost no bad hires and every complex job pays in full:

- At 2 seats NORMAL, untrained complex hires fall to near zero.
- With the Task 1 bots and the same rule, C was the lowest table total (185 against 261 for B).

**The 2-seat gap under C is small** because almost nobody stays untrained there (0.2% to 1.2% of worker-rounds). The few who do still get the job and lose only their 70-coin share, so the gap is noisy and, on HARD, slightly negative.

Trained minus untrained gap, coins per worker-round, final bots:

| Seats, difficulty | A | B | C | D |
|---|---|---|---|---|
| 2, NORMAL | 52.9 ± 2.6 | 47.8 ± 2.1 | 26.1 ± 11.8 | 57.1 ± 2.6 |
| 3, NORMAL | 56.4 ± 2.0 | 45.4 ± 1.8 | 28.4 ± 3.1 | 61.2 ± 1.9 |
| 4, NORMAL | 56.8 ± 1.7 | 41.7 ± 1.6 | 37.1 ± 2.2 | 62.4 ± 1.6 |

(before V9, 4 seats NORMAL: A 56.1 ± 1.9, B 43.0 ± 1.8, C 17.8 ± 1.9, D 58.3 ± 1.8)

### E4 checks, `npm run sim`, 2,000 games per cell, seeds `v9e4`

| Seats, difficulty | E4a before | E4a after (≥ 70%) | E4b before | E4b after (≤ 10%) | Gap before | Gap after | Lie success before | Lie success after |
|---|---|---|---|---|---|---|---|---|
| 2, EASY | 75.8% ± 0.9 | 78.3% ± 0.9 | 0.3% ± 0.4 | 0.3% ± 0.4 | 38.2 ± 1.1 | 38.4 ± 1.0 | 61.9% ± 11.1 | 66.7% ± 32.0 |
| 2, NORMAL | 76.6% ± 0.9 | 77.6% ± 0.9 | 0.0% | 0.0% | 38.8 ± 1.0 | 37.8 ± 1.0 | 42.1% ± 12.3 | n=0 |
| 2, HARD | 76.8% ± 0.9 | 77.6% ± 1.0 | 0.0% | 0.0% | 39.0 ± 1.1 | 37.5 ± 1.0 | 40.9% ± 11.3 | n=0 |
| 3, EASY | 76.6% ± 1.0 | 75.9% ± 0.9 | 0.0% | 0.0% | 32.9 ± 0.9 | 31.3 ± 1.0 | 39.1% ± 7.5 | 44.4% ± 12.5 |
| 3, NORMAL | 75.3% ± 1.0 | 75.1% ± 0.9 | 0.0% | 0.0% | 31.7 ± 1.0 | 30.7 ± 1.0 | 30.0% ± 6.4 | 46.7% ± 13.9 |
| 3, HARD | 74.9% ± 1.0 | 74.7% ± 0.9 | 0.0% | 0.0% | 31.3 ± 1.0 | 30.2 ± 1.0 | 24.1% ± 8.0 | 0.0% |
| 4, EASY | 89.1% ± 0.7 | 87.4% ± 0.8 | 0.0% | 0.0% | 37.6 ± 0.7 | 35.9 ± 0.7 | 40.2% ± 4.9 | 34.7% ± 5.8 |
| 4, NORMAL | 89.8% ± 0.7 | 87.5% ± 0.8 | 0.0% | 0.0% | 36.7 ± 0.7 | 34.8 ± 0.7 | 30.8% ± 3.9 | 33.3% ± 4.5 |
| 4, HARD | 89.6% ± 0.7 | 87.2% ± 0.8 | 0.0% | 0.0% | 36.4 ± 0.7 | 34.6 ± 0.7 | 34.1% ± 5.1 | 42.0% ± 7.2 |

E4a and E4b pass in every cell, before and after.

Lie success (reported, not gated) now has very few or no cases at 2 seats, because C wins and almost everyone trains under it. This is a side effect of the vote result: the claim layer is nearly idle at 2-seat tables. Full outputs: `docs/v9/before/ep4-sim-*.txt` and `docs/v9/after/ep4-sim-*.txt`.

## Task 3. Episode 3: per-contestant debt rate

The gated F-f in `sim/play.ts` is now "a contestant goes into debt (per contestant)": the share of a table's contestants who end at least one round in debt, averaged over games. **Target 5% to 15%** (D-237).

- V8 measured about 9% at every table size; 5% to 15% is centered near that.
- It is wide enough for EASY and HARD.
- Below 5%, debt would be rare even at 2 seats. Above 15%, one player in seven ends in debt, which makes debt routine rather than a threat.
- At 4 seats, 5% to 15% per contestant is a 19% to 48% chance that some contestant goes into debt, near the old 30% to 70%.

The old per-table measure is still printed, reported only. No Episode 3 rule changed: on the same seeds (`v9e3`, 2,000 games per cell), every other line of the Episode 3 output is identical before and after.

| Seats, difficulty | Old F-f per table, before (30% to 70%) | New F-f per contestant, after (5% to 15%) |
|---|---|---|
| 2, EASY | 13.0% ± 0.7, FAIL | 6.9% ± 0.4, pass |
| 2, NORMAL | 15.4% ± 0.8, FAIL | 8.2% ± 0.5, pass |
| 2, HARD | 16.1% ± 0.9, FAIL | 8.5% ± 0.5, pass |
| 3, EASY | 20.1% ± 0.9, FAIL | 7.6% ± 0.4, pass |
| 3, NORMAL | 22.9% ± 0.9, FAIL | 8.5% ± 0.4, pass |
| 3, HARD | 24.4% ± 0.9, FAIL | 9.2% ± 0.4, pass |
| 4, EASY | 27.7% ± 1.0, FAIL | 8.1% ± 0.3, pass |
| 4, NORMAL | 31.5% ± 1.0, pass | 9.3% ± 0.3, pass |
| 4, HARD | 33.8% ± 1.0, pass | 10.1% ± 0.4, pass |

At 2 seats the run still exits with one gating failure: E3a (1.53 ± 0.07 at NORMAL, target 2), which was known in V8 and D-224.

## Copy

- Policy C is now "A Job for Each Group" everywhere it appears: the policy name, the "Hired by A Job for Each Group" tag on a quota hire, "What was really going on?", and the simulator label. Study Level 4 shares the same text key, so its label changed too (D-238). Study's rules did not change. In the Study walkthrough one Level 4 screen, which already scrolled, grows from 1,192 px to 1,208 px.
- **Episode 4 policy screen.** It gains "Untrained hires struggle in the job." The screen's limit is 30 words of its own (e2e `life.spec.ts`), and it is at exactly 30 (walkthrough, 375x760). To fit:
  - the title is now "HireBot's new rule?";
  - C has no short line, because its name says what it does;
  - D's short line is "Long hours cost 20." Who pays stays in the Why panel.
- The Why panel adds "Each such hire costs the table 140 coins, split equally."
- The cost shows as "Bad hire cost" in See the money, and as one line in "What your choices did": "Bad hires: everyone pays an equal share of the cost."

## Testing

- `npm run typecheck`: passes.
- `npm test`: 28 files, 261 tests pass, including the Study golden test and the new `tests/engine/play-ep4-v9.test.ts`.
- `npm run build`: passes, including the rules-version check.
- `npm run e2e` with `PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off`: 18 passed, 2 skipped. **Not run:** the multiplayer and versions specs, which need Amir's local room server.
- Walkthrough, Episode 4 at 375x760: 19 screens, 8 decisions, the tallest screen 760 px, no horizontal scroll, decision screens at most 30 words (`docs/v9/walkthrough-ep4-after.txt`). The Study walkthrough is in `docs/v9/walkthrough-study-after.txt`.
- The simulator and e2e runs were not run at the same time.

### Exact commands (identical seeds and settings before and after)

"Before" ran on unchanged `origin/main` `5c9b385`. The Episode 3 "before" runs used a clean worktree of it; the Episode 4 "before" runs were made before any file was edited. "After" ran on this branch.

```bash
npx tsx sim/v9-ep4-policy.ts --games 400 --players N --difficulty D --seed v8e4 --json docs/v9/{before,after}/ep4-forced-N-D.json
```

```bash
npm run -s sim -- --ruleset PLAY --mode EPISODE --episode 4 --games 2000 --players N --difficulty D --seed v9e4
```

```bash
npm run -s sim -- --ruleset PLAY --mode EPISODE --episode 3 --games 2000 --players N --difficulty D --seed v9e3
```

N is 2, 3 or 4 and D is EASY, NORMAL or HARD. The forced-policy script runs on the "before" code because `--play` and the `jobPay` field it reads already exist there.

Task 1 sweep, with the Task 1 bots (the engine at the point where option (ii) was in place and the bot model was not yet changed; outputs in `docs/v9/sweep/t1-*`):

```bash
npx tsx sim/v9-ep4-policy.ts --games 400 --players N --difficulty D --seed v8e4 --play '{"L4":{"UNTRAINED_SHARE":0.5}}'
```

The same command was run with `{"L4":{"UNTRAINED_SHARE":0.25}}`, `{"L4":{"MISTAKE_COST":50}}`, `{"L4":{"MISTAKE_COST":100}}` and `{"L4":{"MISTAKE_COST":140}}`. With the final bots: option (i) as `{"L4":{"MISTAKE_COST":0,"UNTRAINED_SHARE":0.25}}` (`docs/v9/sweep/t2-i25`) and the chosen setting (`docs/v9/sweep/t2-a`, identical to `docs/v9/after`).

## DECISIONS entries

- **D-235** Option (ii), MISTAKE_COST 140 (WAGE_GREEDY − WAGE_SIMPLE), shared equally. UNTRAINED_SHARE kept at 1. "Clearly more" means at least 20 coins and more than 2 SE. Branch `v9` from main, on the owner's instruction (RUNPLAN names `autorun`).
- **D-236** The bots' round model (`model4`, `trainModel`). The vote target is met in 1 of 9 cells and tuning stopped. Why, and two rule changes for Amir.
- **D-237** Episode 3 F-f is per contestant, with target 5% to 15%.
- **D-238** The rename (including Study's shared label), and the policy screen copy within 30 words.

## Needs Amir

1. **The vote target.** With bots that value the payoffs, C dominates at 2 seats and B at 4 seats. Accept this, or change C's rule: quota only for a group's top worker who passed, or only when a group has two or more workers.
2. **Study's label** was renamed with Play's (one shared key). The alternative is a Play-only key.
3. **The values chosen:** MISTAKE_COST 140 and the F-f range 5% to 15%.
4. **The policy screen:** C has no short line, to stay within 30 words.

Rules hash: `ad93af408e7348f2` before, **`e19dd9089337f3e9`** after.

Human validation: NOT DONE
