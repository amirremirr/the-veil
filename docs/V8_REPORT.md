# V8 report: Episode 4 policy payoffs and Episode 3 debt

Branch `v8`, made from `origin/main` at `39b4aa9` (rules hash `583fc014cb82eb51`). Measurement only: no game rule, parameter, engine file or rules hash was changed. Two simulator scripts were added (`sim/v8-ep4-policy.ts`, `sim/v8-ep3-debt.ts`); raw outputs are in `docs/v8/`. Choices made without asking are recorded as D-230 [AUTORUN, review].

Every number here comes from bots. It describes the bots, not people. Standard errors (SE) are the standard deviation over games divided by the square root of the number of games, except the E3 checks, which come from `npm run sim` and use its bootstrap SE.

## Task 1. Episode 4 policy payoffs

### Method

Each seed was played four times, once per policy. Everything up to the policy vote is identical across the four runs, because the seed and the bots are the same. The vote still happens and is recorded. Then the simulator replaces the winning policy with the forced one before the first policy round, exactly as the engine's own vote resolution sets it (Blind Hiring also gets the pooled belief). 400 seeds for each of 2, 3 and 4 seats at EASY, NORMAL and HARD: 36 cells of 400 games.

"Coins" are a contestant's round money over the rounds that run under the policy (two rounds at every table size): pay or HireBot pay, minus training, minus the childcare levy, plus gifts and calls, before living cost. Before the vote all four runs of a seed are the same, so only the policy rounds can differ. Shape groups and childcare duty are fixed for the episode, so they are compared within the same seed (paired). Trained and untrained are choices that change with the policy, so those rows show levels, not paired effects.

### Coins per player by group, NORMAL

| Seats | Group | A | B | C | D |
|---|---|---|---|---|---|
| 2 | Circle | 138.1 ± 2.8 | 143.9 ± 2.9 | 145.1 ± 1.6 | 142.5 ± 2.7 |
| 2 | Square | 99.8 ± 1.2 | 132.7 ± 2.4 | 183.4 ± 1.8 | 98.0 ± 1.3 |
| 2 | childcare duty | 101.9 ± 1.2 | 119.7 ± 1.9 | 158.0 ± 1.5 | 105.7 ± 1.4 |
| 2 | no childcare duty | 137.4 ± 3.0 | 155.0 ± 3.2 | 169.8 ± 1.8 | 136.1 ± 3.0 |
| 2 | worker-round, trained | 101.2 ± 2.9 | 98.3 ± 2.2 | 130.3 ± 1.4 | 102.0 ± 2.7 |
| 2 | worker-round, untrained | 44.7 ± 0.9 | 57.0 ± 2.3 | 130.7 ± 1.5 | 44.6 ± 1.0 |
| 2 | judge-round | 47.1 ± 0.5 | 50.9 ± 0.5 | 33.8 ± 0.9 | 45.3 ± 0.5 |
| 2 | table total per game | 237.9 ± 3.3 | 276.6 ± 4.1 | 328.6 ± 2.3 | 240.5 ± 3.3 |
| 3 | Circle | 161.7 ± 3.2 | 162.1 ± 3.3 | 178.5 ± 2.7 | 166.7 ± 3.1 |
| 3 | Square | 99.4 ± 1.5 | 145.2 ± 2.6 | 184.7 ± 2.3 | 96.7 ± 1.7 |
| 3 | childcare duty | 101.8 ± 1.2 | 130.3 ± 2.0 | 157.4 ± 2.0 | 105.7 ± 1.6 |
| 3 | no childcare duty | 160.0 ± 3.4 | 178.2 ± 3.5 | 196.2 ± 3.0 | 156.8 ± 3.4 |
| 3 | worker-round, trained | 106.6 ± 2.1 | 100.5 ± 1.6 | 124.2 ± 1.4 | 105.1 ± 2.0 |
| 3 | worker-round, untrained | 44.7 ± 0.6 | 56.2 ± 1.4 | 112.1 ± 1.4 | 41.5 ± 0.6 |
| 3 | judge-round | 52.5 ± 0.6 | 59.3 ± 0.7 | 30.1 ± 1.0 | 51.7 ± 0.5 |
| 3 | table total per game | 390.0 ± 6.1 | 462.5 ± 7.2 | 530.0 ± 4.8 | 392.1 ± 6.1 |
| 4 | Circle | 178.5 ± 3.0 | 175.4 ± 3.2 | 185.2 ± 2.4 | 184.6 ± 2.9 |
| 4 | Square | 98.0 ± 1.2 | 157.1 ± 2.4 | 171.4 ± 1.4 | 94.8 ± 1.4 |
| 4 | childcare duty | 103.3 ± 1.2 | 136.4 ± 1.8 | 146.3 ± 1.5 | 110.3 ± 1.6 |
| 4 | no childcare duty | 176.3 ± 3.3 | 198.6 ± 3.4 | 210.8 ± 2.9 | 171.2 ± 3.4 |
| 4 | worker-round, trained | 104.7 ± 1.7 | 101.6 ± 1.3 | 118.0 ± 1.4 | 103.2 ± 1.6 |
| 4 | worker-round, untrained | 48.6 ± 0.8 | 58.6 ± 1.2 | 100.2 ± 1.4 | 44.8 ± 0.9 |
| 4 | judge-round | 57.6 ± 0.8 | 68.5 ± 1.0 | 32.4 ± 1.0 | 57.8 ± 0.7 |
| 4 | table total per game | 553.0 ± 6.9 | 664.9 ± 8.8 | 713.2 ± 5.8 | 558.8 ± 6.8 |

EASY and HARD are in `docs/v8/ep4-forced-policies.md`. They show the same pattern within a few coins.

### Does Blind Hiring (B) leave any group worse off?

Paired difference per seed, B minus the other policy, mean ± SE. Negative means the group is worse off under B.

| Seats, difficulty | Group | B - A | B - C | B - D |
|---|---|---|---|---|
| 2, EASY | Circle | 4.2 ± 1.3 | -4.8 ± 2.8 | 3.1 ± 1.5 |
| 2, EASY | Square | 33.2 ± 2.4 | -52.3 ± 2.3 | 33.0 ± 2.5 |
| 2, EASY | childcare duty | 14.8 ± 1.7 | -39.5 ± 2.1 | 12.7 ± 1.9 |
| 2, EASY | no childcare duty | 17.9 ± 2.3 | -19.4 ± 3.4 | 18.8 ± 2.3 |
| 2, EASY | everyone | 18.7 ± 1.5 | -28.5 ± 1.9 | 18.1 ± 1.6 |
| 2, NORMAL | Circle | 5.8 ± 1.1 | -1.2 ± 2.9 | 1.5 ± 1.5 |
| 2, NORMAL | Square | 32.9 ± 2.3 | -50.8 ± 2.3 | 34.6 ± 2.4 |
| 2, NORMAL | childcare duty | 17.9 ± 1.7 | -38.2 ± 2.2 | 14.1 ± 2.0 |
| 2, NORMAL | no childcare duty | 17.6 ± 2.0 | -14.8 ± 3.4 | 19.0 ± 2.1 |
| 2, NORMAL | everyone | 19.4 ± 1.5 | -26.0 ± 1.8 | 18.0 ± 1.5 |
| 2, HARD | Circle | 6.5 ± 1.2 | -1.5 ± 2.7 | 2.1 ± 1.5 |
| 2, HARD | Square | 34.6 ± 2.3 | -47.5 ± 2.2 | 36.5 ± 2.4 |
| 2, HARD | childcare duty | 20.4 ± 1.7 | -32.2 ± 2.1 | 17.1 ± 2.0 |
| 2, HARD | no childcare duty | 20.6 ± 2.3 | -14.5 ± 3.4 | 22.1 ± 2.4 |
| 2, HARD | everyone | 20.5 ± 1.5 | -24.5 ± 1.7 | 19.3 ± 1.5 |
| 3, EASY | Circle | 1.0 ± 1.5 | -17.1 ± 2.9 | -3.6 ± 1.8 |
| 3, EASY | Square | 41.2 ± 2.5 | -43.1 ± 2.4 | 43.0 ± 2.6 |
| 3, EASY | childcare duty | 24.7 ± 1.9 | -28.1 ± 2.3 | 19.4 ± 2.1 |
| 3, EASY | no childcare duty | 15.3 ± 2.3 | -27.9 ± 3.5 | 19.5 ± 2.3 |
| 3, EASY | everyone | 20.6 ± 1.5 | -26.5 ± 1.7 | 19.4 ± 1.6 |
| 3, NORMAL | Circle | 0.4 ± 1.5 | -16.4 ± 3.2 | -4.6 ± 1.8 |
| 3, NORMAL | Square | 45.7 ± 2.5 | -39.5 ± 2.5 | 48.5 ± 2.6 |
| 3, NORMAL | childcare duty | 28.5 ± 1.8 | -27.1 ± 2.3 | 24.6 ± 2.0 |
| 3, NORMAL | no childcare duty | 18.2 ± 2.5 | -18.0 ± 3.4 | 21.4 ± 2.6 |
| 3, NORMAL | everyone | 24.2 ± 1.6 | -22.5 ± 1.8 | 23.5 ± 1.7 |
| 3, HARD | Circle | 2.5 ± 1.4 | -16.9 ± 3.2 | -2.4 ± 1.6 |
| 3, HARD | Square | 44.6 ± 2.5 | -46.6 ± 2.7 | 47.4 ± 2.6 |
| 3, HARD | childcare duty | 26.4 ± 1.8 | -29.8 ± 2.3 | 22.1 ± 2.0 |
| 3, HARD | no childcare duty | 19.1 ± 2.5 | -23.8 ± 4.0 | 22.9 ± 2.5 |
| 3, HARD | everyone | 24.0 ± 1.6 | -25.6 ± 1.8 | 22.9 ± 1.6 |
| 4, EASY | Circle | -5.8 ± 1.7 | -13.6 ± 2.2 | -14.0 ± 2.0 |
| 4, EASY | Square | 53.3 ± 2.4 | -19.3 ± 2.2 | 57.2 ± 2.5 |
| 4, EASY | childcare duty | 28.9 ± 1.9 | -14.0 ± 1.9 | 22.1 ± 2.2 |
| 4, EASY | no childcare duty | 15.4 ± 2.8 | -21.7 ± 3.7 | 19.0 ± 3.0 |
| 4, EASY | everyone | 23.7 ± 1.7 | -16.5 ± 1.8 | 21.6 ± 1.7 |
| 4, NORMAL | Circle | -3.2 ± 1.6 | -9.8 ± 2.2 | -9.3 ± 1.8 |
| 4, NORMAL | Square | 59.1 ± 2.4 | -14.3 ± 2.0 | 62.3 ± 2.5 |
| 4, NORMAL | childcare duty | 33.1 ± 1.8 | -9.9 ± 2.0 | 26.1 ± 2.1 |
| 4, NORMAL | no childcare duty | 22.3 ± 2.8 | -12.2 ± 3.2 | 27.4 ± 2.9 |
| 4, NORMAL | everyone | 28.0 ± 1.6 | -12.1 ± 1.6 | 26.5 ± 1.7 |
| 4, HARD | Circle | -2.3 ± 1.6 | -8.3 ± 2.2 | -8.6 ± 1.8 |
| 4, HARD | Square | 59.8 ± 2.3 | -15.9 ± 2.0 | 64.3 ± 2.3 |
| 4, HARD | childcare duty | 35.8 ± 1.8 | -8.3 ± 2.1 | 30.8 ± 2.0 |
| 4, HARD | no childcare duty | 19.7 ± 2.6 | -15.0 ± 3.0 | 23.6 ± 2.6 |
| 4, HARD | everyone | 28.8 ± 1.6 | -12.1 ± 1.6 | 27.9 ± 1.6 |

**Answer: yes, at 3 and 4 seats.**

- **Circles at 4 seats** are worse off under B than under A: by 5.8 ± 1.7 coins (EASY), 3.2 ± 1.6 (NORMAL, 2 SE) and 2.3 ± 1.6 (HARD, within noise).
- **Circles at 4 seats** are also worse off under B than under D: by 8.6 to 14.0 coins, all more than 4 SE.
- **Circles at 3 seats** are worse off under B than under D by 2.4 ± 1.6 to 4.6 ± 1.8 coins.
- **At 2 seats** no group is worse off under B than under A or D.
- **Against the quota (C), every group is worse off under B** at every table size and difficulty: from 1.2 ± 2.9 coins (Circles, 2 seats, NORMAL, within noise) to 52.3 ± 2.3 coins (Squares, 2 seats, EASY).

**The quota (C) pays most in total.** It has the highest table total everywhere: at 4 seats NORMAL, 713 ± 6 coins against 665 ± 9 for B and 553 ± 7 for A.

- It pays untrained workers about 100 to 131 coins a round, against about 45 under A, because each group's top worker gets the complex job.
- The only role that loses under C is HireBot: about 30 to 34 coins a round, against 49 to 69 under B, from bad hires.

**Blind Hiring is the best policy for Squares after the quota.** At 4 seats NORMAL, Squares earn 157 ± 2 coins under B against 98 ± 1 under A.

- Under A a Square who passes the test is still not hired for the complex job: the posterior is 0.53, under the 0.6 hiring line.
- Under B the pooled belief (0.45 at an even table) lifts a pass to 0.69, so a Square who passes is hired.
- A Circle's pass stays above the line and a fail stays below it either way, which is why B costs Circles little.

### Why bots vote for B (62% to 78% before this run; here 48% to 84% of votes won)

A bot's vote comes from `botPolicy` in `src/engine/play/ep4.ts`. For each policy it adds up everyone's expected money over the policy rounds and scores that vector with its own values trait, then picks by the logit rule. Two simplifications in that model drive the result:

1. **The judge is always valued at the base pay (40).** Good and bad hires are left out, so the judge's losses under C and gains under B are invisible.
2. **There is no quota step.** Workers are hired only by the hiring line, so C is valued almost exactly like A.

What the bots see is therefore mostly B against A: Squares gain a lot, Circles lose a little, care workers gain. The values traits do the rest:

- Rawlsian, Utilitarian and Meritocrat bots care about the poorest, the average or effort-matched pay, and all of those rise under B.
- Only Egoist Circles prefer A or D.

Votes by type, 4 seats NORMAL (1,600 bot votes):

- Circle, childcare duty: A 5%, B 18%, C 9%, D 68% (n=243)
- Circle, no childcare duty: A 23%, B 48%, C 16%, D 13% (n=557)
- Square, childcare duty: A 7%, B 77%, C 8%, D 8% (n=561)
- Square, no childcare duty: A 5%, B 88%, C 6%, D 1% (n=239)
- By values trait: Egoist B 46%, Rawlsian B 64%, Utilitarian B 72%, Meritocrat B 56%.
- C gets 6% to 16% in every type, about the same as A. That is the logit noise you would expect if the bots value C like A.

**Counterfactual: valuing by actual outcomes.** Here each bot keeps its own values trait and λ and the same logit rule, but values each policy by the per-round coins that policy actually paid everyone on its own seed. That is one realized draw per bot, so it is noisy; it is not a model of expected value.

| Seats, difficulty | Vote winner (actual) | Vote share if valued by realized outcomes | Bots voting for their own best realized policy |
|---|---|---|---|
| 2, EASY | A 14.3%, B 47.8%, C 21.5%, D 16.5% | A 5.0%, B 25.9%, C 59.7%, D 9.5% | 25.8% (chance 25%) |
| 2, NORMAL | A 11.3%, B 61.3%, C 11.3%, D 16.3% | A 4.7%, B 31.7%, C 53.8%, D 9.7% | 23.4% (chance 25%) |
| 2, HARD | A 11.0%, B 64.8%, C 9.3%, D 15.0% | A 4.8%, B 29.1%, C 57.4%, D 8.7% | 25.5% (chance 25%) |
| 3, EASY | A 16.8%, B 54.8%, C 15.8%, D 12.8% | A 5.8%, B 29.9%, C 53.9%, D 10.4% | 26.9% (chance 25%) |
| 3, NORMAL | A 9.5%, B 71.3%, C 8.8%, D 10.5% | A 5.2%, B 33.3%, C 52.1%, D 9.3% | 30.5% (chance 25%) |
| 3, HARD | A 7.3%, B 76.8%, C 7.8%, D 8.3% | A 4.3%, B 32.5%, C 55.2%, D 7.9% | 30.8% (chance 25%) |
| 4, EASY | A 11.8%, B 65.3%, C 9.0%, D 14.0% | A 5.9%, B 39.5%, C 43.8%, D 10.8% | 34.9% (chance 25%) |
| 4, NORMAL | A 5.8%, B 76.8%, C 7.0%, D 10.5% | A 4.8%, B 41.9%, C 42.3%, D 11.0% | 38.6% (chance 25%) |
| 4, HARD | A 4.3%, B 84.3%, C 4.8%, D 6.8% | A 4.7%, B 45.4%, C 41.2%, D 8.8% | 38.1% (chance 25%) |

With realized outcomes, the quota (C) would win most votes at 2 and 3 seats (52% to 60%) and tie with B at 4 seats (41% to 45% each).

### Recommendation, Task 1

The condition for proposing trade-offs for B ("B makes no group worse off") does not hold: B costs Circles a few coins at 3 and 4 seats, and every group gets more under C. So I propose no trade-off for B.

The finding that matters is different: B's vote share comes mostly from the bots' simplified valuation, not from B being best for the bots' own goals. I recommend, for owner approval and not applied:

1. **Give `botPolicy` the quota step and the judge's hire bonuses and penalties**, so bots value C and the judge role as the game pays them. This is a bot-behavior change, so it changes the rules hash.
2. **Then decide whether the quota needs its own cost.** Today it pays every worker group more and charges only HireBot. Once bots see that, C will probably become the dominant vote, as the counterfactual suggests.

## Task 2. Episode 3 debt at 2 and 3 seats

### What causes debt now

1,000 games per cell, NORMAL, current rules (`sim/v8-ep3-debt.ts`). Three facts explain it:

1. **Debt is almost only an uninsured wheel hit in round 2 or 3.** It is the cause of a contestant's first debt:
   - 2 seats: 97.3% of first debts (the rest: half cover under a mandate);
   - 3 seats: 98.1% (86.0% did not buy cover, 12.1% were barred);
   - 4 seats (500 games): 98.9%, of which 33.5% were barred.
   
   A loss of 140 on an uninsured contestant (start 10, income 100, living cost 30) always means debt. Nobody goes into debt in round 1, because everyone is covered in the launch round.
2. **The chance that a given contestant goes into debt is about the same at every table size:** 9.3% at 2 seats, 8.8% at 3 and 9.1% at 4 (500 games). Uninsured hits are 7.2%, 7.0% and 7.5% of voluntary contestant-rounds.
3. **F-f counts tables, not people.** It asks whether *some* contestant goes into debt, so it grows with the number of seats. With about 9% each, 1 - 0.91^n gives 17%, 25% and 31% for 2, 3 and 4 seats, close to what is measured.

So the 2- and 3-seat F-f misses are mostly the target's definition meeting smaller tables, not a change in how risky the episode is for one person.

The strict-majority Bar (D-224) lowered debt only modestly: at 3 seats, barred contestants now cause 12% of first debts, against 33.5% at 4 seats where bars are easier.

### Options tested in the simulator only

The sweep was within the RUNPLAN limit: 6 runs of 500 games at NORMAL (`docs/v8/ep3-sweep.txt`):

- loss 180 and loss 220 at 2 and 3 seats;
- one option (b) at 2 and 3 seats.

Then one confirming grid on seeds `v8g`: 2,000 games at NORMAL and 1,000 at EASY and HARD, per seat count and option, through `npm run sim -- --ruleset PLAY --mode EPISODE --episode 3 --play ...` (in memory only).

**Option (a): Episode 3 loss 220 at 2 and 3 seats** instead of 140. A life already uses 220 (`LIFE_L3_LOSS`).

**Option (b): insurer markup (LOADING) 1.3** instead of Study's 1.1, keeping the Bar rule and the loss. The idea: a small pool spreads risk less, so cover costs more, fewer buy it, and more hits land on uninsured players. Loss 180 was dropped after the sweep: F-f 13.4% ± 1.5 at 2 seats and 26.4% ± 2.1 at 3 seats, both misses.

| Seats, difficulty (games) | Option | F-f (30% to 70%) | E3a (at least 2) | E3b (at least +15%) | E3c (at least 60%) | E3d (above 0) |
|---|---|---|---|---|---|---|
| 2, EASY (1000) | current (loss 140) | 13.0% ± 1.1, FAIL | 1.54 ± 0.11, FAIL | +25.7% ± 1.9, pass | n/a (no bars) | +22.9% ± 2.6, pass |
| 2, EASY (1000) | (a) loss 220 | 25.9% ± 1.4, FAIL | 1.46 ± 0.09, FAIL | +18.6% ± 1.4, pass | n/a (no bars) | +28.1% ± 2.0, pass |
| 2, EASY (1000) | (b) loading 1.3 | 15.9% ± 1.2, FAIL | 1.60 ± 0.12, FAIL | +28.4% ± 1.8, pass | n/a (no bars) | +22.5% ± 2.8, pass |
| 2, NORMAL (2000) | current (loss 140) | 14.5% ± 0.8, FAIL | 1.50 ± 0.08, FAIL | +31.6% ± 1.2, pass | n/a (no bars) | +19.8% ± 1.9, pass |
| 2, NORMAL (2000) | (a) loss 220 | 29.9% ± 1.1, FAIL | 1.36 ± 0.06, FAIL | +21.1% ± 0.9, pass | n/a (no bars) | +29.4% ± 1.4, pass |
| 2, NORMAL (2000) | (b) loading 1.3 | 17.5% ± 0.9, FAIL | 1.58 ± 0.09, FAIL | +34.7% ± 1.2, pass | n/a (no bars) | +17.1% ± 2.0, pass |
| 2, HARD (1000) | current (loss 140) | 15.8% ± 1.1, FAIL | 1.55 ± 0.12, FAIL | +35.8% ± 1.4, pass | n/a (no bars) | +16.8% ± 2.6, pass |
| 2, HARD (1000) | (a) loss 220 | 32.7% ± 1.5, pass (at bound) | 1.43 ± 0.09, FAIL | +21.9% ± 1.1, pass | n/a (no bars) | +31.1% ± 1.8, pass |
| 2, HARD (1000) | (b) loading 1.3 | 18.8% ± 1.2, FAIL | 1.63 ± 0.14, FAIL | +38.7% ± 1.4, pass | n/a (no bars) | +11.6% ± 2.5, pass |
| 3, EASY (1000) | current (loss 140) | 20.4% ± 1.3, FAIL | 3.00 ± 0.14, pass | +32.7% ± 1.7, pass | 100.0% ± 0.0, pass | +41.7% ± 2.4, pass |
| 3, EASY (1000) | (a) loss 220 | 34.4% ± 1.5, pass | 2.17 ± 0.09, pass | +17.6% ± 1.6, pass (at bound) | 100.0% ± 0.0, pass | +33.2% ± 1.7, pass |
| 3, EASY (1000) | (b) loading 1.3 | 27.3% ± 1.4, FAIL | 3.43 ± 0.19, pass | +34.3% ± 1.7, pass | 100.0% ± 0.0, pass | +44.7% ± 2.7, pass |
| 3, NORMAL (2000) | current (loss 140) | 22.1% ± 0.9, FAIL | 4.70 ± 0.21, pass | +42.2% ± 1.0, pass | 100.0% ± 0.0, pass | +50.8% ± 2.1, pass |
| 3, NORMAL (2000) | (a) loss 220 | 38.1% ± 1.1, pass | 2.63 ± 0.08, pass | +23.5% ± 1.0, pass | 100.0% ± 0.0, pass | +36.3% ± 1.0, pass |
| 3, NORMAL (2000) | (b) loading 1.3 | 29.3% ± 1.1, FAIL | 5.19 ± 0.25, pass | +43.2% ± 1.0, pass | 100.0% ± 0.0, pass | +50.5% ± 2.4, pass |
| 3, HARD (1000) | current (loss 140) | 24.9% ± 1.4, FAIL | 6.17 ± 0.45, pass | +43.8% ± 1.2, pass | 95.0% ± 2.2, pass | +53.3% ± 2.8, pass |
| 3, HARD (1000) | (a) loss 220 | 43.1% ± 1.5, pass | 2.97 ± 0.13, pass | +25.4% ± 1.3, pass | 96.7% ± 1.2, pass | +35.8% ± 1.3, pass |
| 3, HARD (1000) | (b) loading 1.3 | 31.8% ± 1.5, pass (at bound) | 6.29 ± 0.47, pass | +44.1% ± 1.3, pass | 98.4% ± 1.0, pass | +52.9% ± 3.5, pass |

The other Episode 3 measures for these runs are in `docs/v8/ep3-grid.txt`.

**Option (a), loss 220.**

- **3 seats:** F-f passes at every difficulty (34.4% to 43.1%), and E3a to E3d still pass. E3b is at the bound on EASY (+17.6% ± 1.6).
- **2 seats:** F-f passes only on HARD (32.7% ± 1.5). NORMAL is 29.9% ± 1.1, just under the bound; EASY is 25.9% ± 1.4.
- **It changes what debt means at 2 seats.** Of first debts there, 36.7% now happen with no wheel hit and 23.7% while insured. The higher price of cover itself pushes people into debt. Episode 3's lesson is the opposite (cover protects you), so this is a real cost.
- At 3 seats, 26.6% of first debts are of that kind (no hit, or hit while covered).

**Option (b), loading 1.3.**

- F-f rises less: 15.9% to 18.8% at 2 seats (all FAIL), 27.3% to 31.8% at 3 seats (passes only on HARD, at the bound).
- E3 checks are unchanged in kind, and debt stays the "uninsured hit" kind.

**E3a fails at 2 seats under every option**, including the current rules (1.36 to 1.63, target 2). At 2 seats the risk cards are independent, so half of 2-seat tables have only one risk type and the high-to-low applicant ratio cannot reach 2. This was known (D-224).

### Recommendation, Task 2

1. **Change the measure before changing the rules.** F-f is per table, so it cannot mean the same thing at 2, 3 and 4 seats.
   - The per-contestant debt rate is about 9% everywhere and would be a seat-free target.
   - A seat-adjusted F-f, with the target range applied to 1 - (1 - p)^n, would also work.
   - This changes no game rule, only the simulator's check.
2. **If a rule change is wanted anyway, use loss 220 at 3 seats only.** It passes F-f and all E3 checks at every difficulty, and matches the life's loss.
3. **Do not use loss 220 at 2 seats.** It still misses on EASY and NORMAL and makes most 2-seat debt come from paying for cover.
4. **Option (b) is not recommended.** It does not reach the target.

## Validation

- `npm run typecheck`: passes.
- `npm test`: 236 passed, 24 files, including the Study golden test (19 replays).
- `npm run build`: passes, including the rules-version check (hash unchanged at `583fc014cb82eb51`).
- `npm run e2e`: 18 passed, 2 skipped. It was run with `PW_NO_ROOM=1` (as D-150), so the multiplayer and versions specs did not run. It used `PW_EXECUTABLE=/opt/pw-browsers/chromium` because this machine's Playwright browser build differs.
- No walkthrough: no screen or engine file changed.
- Simulator runs were done before the e2e run, not in parallel with it.

Human validation: NOT DONE
