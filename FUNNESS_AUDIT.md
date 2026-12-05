# The Veil: funness audit (Play mode, v22)

Baseline: `main` at `c9436d2` ("Merge v22 into main"), rules hash `4537dc15105a5300`. Study mode is out of scope. Nothing in the game was changed for this audit.

## How to read this document

Every finding carries one of three labels.

- **[Fact]** Verified in the source code or measured. Code facts cite `file:line`. Measurements are bot-only simulations or a scripted walkthrough, described in section 3. A measurement says what the system does with bots in the seats; it says nothing about how people feel.
- **[Interp]** A design interpretation: my reading of what a fact means for the player. Reasonable people can disagree.
- **[Hyp]** A hypothesis that only human playtesting can settle.

Nobody has played v22 with real people. The repository says so in every report since V5 ("Human validation: NOT DONE"). The AI "fresh eyes" reviews in `docs/playtest/fresh-eyes.md` were run on a much older build (secret missions, no ledger) and are used here only for the moments they singled out as fun, not for confusion findings that later versions fixed.

---

## 1. Overall diagnosis

The Veil is a good set of economic demonstrations with a social layer that mostly does not reach the human player. The demonstrations work: incomes are dealt behind a veil, the insurance pool unravels, statistical discrimination appears with nobody prejudiced, a constitution gets amended under a supermajority. Seven redesign stages have made them legible.

What it is not yet is a social strategy game. The player rarely faces another player's decision that creates a dilemma for them, and rarely gets to create one. Five verified patterns cause most of this:

1. **The finale, the most social episode, is the one where the human is most passive.** In Episode 5 the human cannot make a promise, cannot call a lie, never receives a payment from a bot, and casts every vote at once before any ballot lands. Bots tell the most lies here (3.4 per finale at 4 seats) and the human has no tool to respond. [Fact, section 4.5]
2. **Episode 1 has no stakes in a life.** Birth money is subtracted from the score (`src/engine/play/rules.ts:75`, `:86`), so in a whole life no vote, peek, claim or call in Episode 1 changes the score. The "fairness versus self-interest" question has no self-interest in it. [Fact]
3. **The strongest player-versus-player lever is hidden.** In Episode 4 the judge decides whether each rival earns 110 to 180 coins or 40 that round, the biggest single swing in the game, but the hire card shows only HireBot's suggestion and the judge's own +20 / -30 (`src/ui/play/Episode4.tsx:172-274`). The episode reads as an accuracy exercise. [Fact for the screen; Interp for the effect]
4. **The claim and call system is alive where the human cannot use it and dead where they can.** Bots lie mostly in Episode 2 and Episode 5. In a life, bots do not call in Episodes 1 and 2, and the human cannot call in Episode 5. In Episodes 3 and 4 bots almost never lie (0.21 and 0.08 lies per episode at 4 seats), so a human call there is nearly always a loss. [Fact]
5. **Bots are consistent but not social.** They choose by expected value under a fixed values trait, they never address the player (`src/ui/copy/play/confessionals.json:2`: "They never name anyone"), and they react to the human only through invisible belief updates. [Fact]

None of these is fixed by adding content. Each is a connection that already exists in the engine for bots and is not offered to the human, or a stake that exists but is not shown.

Confidence in the diagnosis: medium-high for the structural facts (they are in the code and measurable), medium for the claim that fixing them makes the game more fun (that needs people).

Already good, and worth protecting:

- The peek in Episode 1 (public, costly signal) and its reveal ("Dot peeked. Got 300. Voted Free Market.").
- The luck die in Episode 2 ("effort is invisible, luck is loud").
- Being barred in Episode 3, and the insurance pool collapsing because of choices the table made.
- The money ledger and the "what your choices did" lines: the game now explains its numbers.
- The host and bot comedy writing.

## 2. The central identity of the game

The Veil's best single idea is in its README: "Before you know who you will be, you help write the rules. Then you find out who you are, and you get to see whether you still like them."

Its dramatic engine, when it works, is **the gap between what people say and what they do once their own money is at stake.** Every episode has a version of it: the rule you back before and after peeking, the hours you claim, the risk you admit to, the training you claim, the vote you promise. That gap is what players will tell stories about ("she said Safety Net and voted Free Market the moment she saw her card").

So the identity to build toward is: **a game of public words and private interests, where your record follows you across a life.** The economics supplies the interests; the claims, records and votes supply the words. Today the words are mostly between bots, and the record is mostly invisible.

---

## 3. Evidence base

### 3.1 Code read

Engine: `src/engine/play/` (`ep1.ts`, `ep2.ts`, `ep4.ts`, `ep5.ts`, `claims.ts`, `calls.ts`, `rules.ts`, `params.ts`), `src/engine/levels/level3.ts` (Episode 3 Play paths). Screens: `src/ui/play/Episode1.tsx` to `Episode5.tsx`, `LifeEnd.tsx`, `memory.ts`. Copy: `src/ui/copy/en.json`, `src/ui/copy/play/confessionals.json`. Decisions: `DECISIONS.md` D-210 to D-306. Reports: `docs/V22_REPORT.md`, `docs/PLAYTEST_PLAN.md`, `docs/GAMEPLAY_AUDIT_REPORT.md`, `docs/playtest/fresh-eyes.md`.

### 3.2 Measurements made for this audit

Script: `sim/fun-audit.ts` (added with this audit, measurement only, no game change). Bot-only whole lives, Normal, 200 lives per seat count, seeds `fun-0` to `fun-199`. "Seat 1" means one fixed seat, standing in for where a human would sit; every seat is a bot.

| Measure (whole life, Normal) | 4 seats | 3 seats | 2 seats |
|---|---|---|---|
| Ep1 rounds where seat 1's vote changes the winning rule | 87% | 51% | 100% |
| Ep1 votes for the winning rule (mean) | 2.4 of 4 | 2.2 of 3 | 1.3 of 2 |
| Ep2 rounds where the prize went to the true hardest worker | 73% | 70% | 95% |
| Ep2 bot "a lot" overclaims per episode | 1.9 | 2.4 | 1.4 |
| Ep3 wheel hits per episode | 3.1 | 2.4 | 1.6 |
| Ep3 lives where seat 1 is hit at least once | 52% | 49% | 57% |
| Ep3 bars per episode | 0.56 | 0.19 | 0 |
| Ep3 pool collapsed (insurer left) | 50% | 62% | 69% |
| Ep4 policy B (Blind Hiring) chosen | 76% | n/a | n/a |
| Ep4 Circle workers who train | 94% | 94% | 98% |
| Ep4 complex hires, Circle vs Square | 77% vs 40% | 78% vs 48% | 76% vs 38% |
| Ep5 changes proposed | 3.8 | 3.0 | 1.8 |
| Ep5 changes passed | 50% | 67% | 54% |
| Ep5 changes where seat 1's vote was pivotal | 42% | 49% | 66% |
| Ep5 paid voters who then voted yes | 49% | 49% | 32% |
| Bot lies per episode: Ep1 / Ep2 / Ep3 / Ep4 / Ep5 | 0.5 / 1.9 / 0.2 / 0.1 / 3.4 | 0.4 / 2.4 / 0.1 / 0.0 / 2.1 | 0 / 1.4 / 0 / 0.0 / 0.7 |
| Bot calls per episode: Ep1 / Ep2 / Ep3 / Ep4 / Ep5 | 0 / 0 / 0.23 / 0.15 / 2.5 | 0 / 0 / 0.12 / 0.12 / 1.1 | 0 / 0 / 0.05 / 0.08 / 0.19 |
| Bot calls that caught a lie: Ep3 / Ep4 / Ep5 | 0% (n=40) / 7% (n=28) / 33% (n=146) | | |
| Score spread made by each episode (mean absolute deviation from the table's mean gain): Ep2 / Ep3 / Ep4 / Ep5 | 56 / 70 / 96 / 54 | 53 / 65 / 86 / 46 | 58 / 53 / 79 / 25 |
| Leader after Ep4 is not the final winner | 24% | 20% | 9% |
| Leader after Ep3 is not the final winner | 54% | 43% | 48% |
| Second Chance recipient finishes first | 23% | 29% | 48% |
| Lead of first over second after Ep4 (coins) | 120 | 104 | 124 |

One more, from 300 single-episode finales (4 seats, Normal, seeds `sq-0` to `sq-299`): **36% of amendments are voted on after an earlier amendment has already changed the rules.** [Fact]

### 3.3 Walkthrough of a whole v22 life

`npm run walkthrough -- --ruleset PLAY --mode LIFE --players 4 --difficulty NORMAL --seed fun-audit-1` at 375 x 760:

| Episode | Screens | Decisions | Words | Scripted pace |
|---|---|---|---|---|
| 1 Born | 15 | 6 | 1,087 | 1.2 min |
| 2 First Job | 15 | 7 | 1,178 | 1.5 min |
| 3 Bad Luck Season | 24 | 8 | 1,731 | 1.9 min |
| 4 Hiring Round | 28 | 8 | 1,786 | 2.1 min |
| 5 Grand Finale | 13 | 4 | 963 | 2.2 min |
| Life | 95 | 33 | 6,745 | 8.9 min |

About two screens in three are not decisions. The pace column is the script's reading-time estimate, not a human measurement.

---

## 4. Episode-by-episode audit

### 4.1 Episode 1: Born

**A. Dramatic identity.** The question is "which sharing rule will you back before you know your income, and will you change your mind once you can peek?" The player wants to end up with money. The opposition is the deal of the cards and the other voters. The most exciting moment available is the round-2 peek: paying to see your card, knowing everyone will see that you peeked, then voting in a way that reveals what you saw.

**B. Player experience.**

- Knows: the four rules, the income deck (10, 40, 110, 300), who peeked, everyone's claims.
- Does not know: their own card (unless they peek), others' cards, others' votes until the reveal.
- Tries to figure out: which rule pays them, and whether a claim is a bluff.
- Difficulty: round 1 has almost no information. Round 2 has a cheap, informative peek.
- Surprise: the reveal of who peeked and how they voted. This is the episode's best beat.
- Frustration risk: in a life, discovering afterwards that none of it counted.

**C. Decision quality.**

| Decision | Class | Note |
|---|---|---|
| "What tax is fair?" (life only) | Cosmetic now, consequential later | Unpaid. It returns at the end of the life as "You said X was fair. You voted for Y." (`src/ui/play/LifeEnd.tsx:388-397`). That return is the hypocrisy hook, but it is far away. |
| Claim (which rule you will vote for) | Social decision, low stakes | In a life, bots do not call in Episode 1 (`src/engine/play/calls.ts:117`, `params.ts:133`). A lie gains nothing scored and costs record. |
| Peek (round 2) | Meaningful in a single episode; free in a life | Peek cost is 10 coins (`params.ts:279`) of birth money, which is not scored in a life. |
| Vote | Meaningful in a single episode; unscored in a life | Seat 1's vote changes the winner in 87% of rounds at 4 seats. |
| Call | Social decision | Bots lie in about 10% of Episode 1 claims. |

**D. Player versus player.** Votes interact directly (plurality; the winner averages 2.4 of 4 votes). Claims can mislead others' strategic votes, and the bots do read them (`ep1.ts` `predictVote`). A peeker who backs Free Market is exposed as self-interested at the reveal. This is real interaction, but brief: two rounds.

**E. Information.** Good structure: public peeks, private cards, a reveal that ties the two. Round 1 is close to a coin toss for the human; round 2 gives a clear choice.

**F. Reversals.** Not applicable in a life (unscored). In a single episode, two rounds with fresh cards give a second chance.

**G. Pacing.** 15 screens for 6 decisions in a life, including two explainer beats before the first claim (80 and 105 content words). The episode is short in minutes but heavy in reading for a first episode.

**Verified problem: no stakes in a life.** `bankBase` returns the bank at the end of Episode 1 and `playScore` subtracts it (`src/engine/play/rules.ts:75-88`; `LIFE_BANK_FROM: 'EP1_END'`, `params.ts:45`). The design reason is sound (birth luck should not decide the winner, D-210 era "UI V3 fix 1"), and the copy says it plainly ("Birth money does not count"). The cost is that the life opens with an episode whose decisions do not matter for the score. [Fact] The only lasting effects are the claim record and the fair-tax answer. [Fact] [Interp] A first-time player is told the game is about money and then plays ten minutes' worth of reading where money does not count.

**H. Improvement proposals** (details in `FUNNESS_REDESIGN_PROPOSAL.md`):

1. **E1-1 Birth rules become the finale's starting rules (life only).** The rule the table chose at birth becomes the constitution Episode 5 must amend with a supermajority. This gives the birth vote a deferred, real stake and makes the finale literally "do you still like the rules you chose blind?"
2. **E1-2 The birth record follows you.** Each player's peek, claim and vote are shown next to their finale proposal and vote ("Born 300, voted Free Market. Now proposes 0% tax."). Presentation only.
3. No third proposal. The peek and reveal already work.

### 4.2 Episode 2: First Job

**A. Dramatic identity.** "Can anyone tell who actually worked hard?" The player wants money and the Hard Work Prize (30). Opposition: luck, which hides effort, and the other claimants. The best possible moment is catching an overclaimer, or winning the prize because a lucky die made you look industrious.

**B. Player experience.**

- Knows: own talent, own hours, own die, everyone's income, everyone's claims, the audience poll (Easy, Normal).
- Does not know: others' hours, talents and dice until the end.
- Tries to figure out: who really worked "a lot".
- Frustration risk: three identical rounds of effort, claim, income, prize.

**C. Decision quality.**

| Decision | Class | Note |
|---|---|---|
| Tax vote | Economic optimization | Each tile shows what one more hour pays you (`Episode2.tsx` `TaxScreen`). Lower median of the table. |
| Hours | Mostly automatic | The slider shows your expected money at every hour (`ep2.ts:471`, `myMoney`). The one non-obvious trade-off, working beyond the money-best hours to look like a hard worker, is not shown because the preview excludes the prize. |
| Effort claim | Social decision, real | Overclaiming "a lot" is the only lie that pays (`ep2.ts` `botEffort`). Bots overclaim 1.9 times per episode at 4 seats. |
| Prize vote | Social decision with an indirect payoff | No money to you. Its real effect is who gets 30 coins, which matters for your rank. Bots vote by their values trait, with believed effort only breaking near-ties (`ep2.ts:233-255`, `L2_PRIZE.NORM: false`). |
| Call | Meaningful | Episode 2 is where bot lies are most common outside the finale. |

**D. Player versus player.** Yes, and this is the episode's strength: effort claims are judged by people with incomplete information, and a caught liar cannot win the prize. Weakness: bots do not call in Episode 2 in a life (`calls.ts:117`), so the human's own overclaim is free of call risk except for the record; and bots' prize votes are driven by their values, so a human cannot persuade them with honest work. [Fact] [Interp] The prize therefore feels less like the table's judgement than its stated purpose suggests.

**E. Information.** Well built: income is public, effort private, luck hidden until the end. This creates honest uncertainty, not noise.

**F. Reversals.** The prize (30) is about 46% of a round's money spread at 4 seats, so it matters. Luck values run from -30 to +70.

**G. Pacing.** Three rounds of the same four beats. The third round adds little that the second did not.

**H. Improvement proposals:**

1. **E2-1 Say why each bot voted for the prize.** At the prize reveal, one line per bot ("Marigold: for Ugo, the poorest."), from the reason the engine already computes. This turns an opaque tally into a visible disagreement about desert.
2. **E2-2 Show the prize trade-off on the hours slider.** Add the audience's likely read of your hours next to the money line, so "work more to be seen" becomes a visible choice. (Risk: it does the thinking for the player; Hard would hide it, as Hard hides the poll.)
3. **E2-3 Two rounds instead of three** in a life, if playtests show round 3 is skimmed. Economic consequence: smaller Episode 2 spread; the E2 gate would need re-measuring.

Episode 2 is in reasonable shape. None of these is urgent.

### 4.3 Episode 3: Bad Luck Season

**A. Dramatic identity.** "Do you protect yourself, and does the table let you?" The player wants to avoid a 220-coin loss (life) at the lowest price. Opposition: the wheel, the pool price set by who stays in, and members who can bar you. Most exciting moments: being barred, getting hit uninsured, watching the pool collapse.

**B. Player experience.**

- Knows: own risk card (HIGH or LOW), own worry card, the price, claims, poll readings (Easy, Normal), last round's buyers.
- Does not know: others' cards (unless Leaked Medical Files), the wheel.
- Tries to figure out: who is high risk, and whether to stay in a pool that may be getting worse.
- Frustration risk: information load (24 screens, 1,731 words in a life, the most text of any episode).

**C. Decision quality.**

| Decision | Class | Note |
|---|---|---|
| Risk claim | Social, but nearly dead against bots | Bots lie 0.2 times per episode; their calls here caught 0 lies in 40 calls. |
| Cover, gym | Meaningful economic and risk decision | The core of the episode. |
| Bar | Social decision with conflict | Free for the voter (D-290). Needs a strict majority of at least two other members (`level3.ts:55-60`), so impossible at 2 seats and rare at 3 (0.19 per episode). |
| Call | Mostly a trap | See above. |
| Regime vote (after round 3) | Low consequence | It governs round 4 only (`params.ts:61`, `level3.ts:765`). |

**D. Player versus player.** The pool is a genuine collective dilemma: a low-risk player leaving raises everyone else's price, and members can exclude applicants. This is the best-designed social mechanism in the game. At 2 seats it mostly disappears (no bar, half the tables have one risk type, D-224). [Fact]

**E. Information.** Good, possibly too good on Easy and Normal: the poll shows each player's believed risk, which does the deduction for the player (the old fresh-eyes review made the same point).

**F. Reversals.** Large: one uninsured hit in a life is 220 coins, more than the average lead after Episode 4 (120). Hits are frequent (3.1 per episode at 4 seats). [Fact] [Interp] This is the episode where luck most often overrides strategy, but cover and the gym are real hedges, so the player can feel responsible.

**G. Pacing.** The slowest episode to read. Four rounds of claim, move, wheel, summary, plus the regime vote and explainers.

**H. Improvement proposals:**

1. **E3-1 Cut text, not mechanics.** Merge the round summary into the next round's opening line, as Episode 1 already does with "LAST ROUND". Pure presentation.
2. **E3-2 Give the regime vote two rounds to act** (vote after round 2). Economic consequence: changes E3b and E3d measurements and the voluntary market's length. Needs a sim grid before it is considered.
3. **E3-3 Bars cost the voter something** (an open item, D-290), so that barring is a choice with a price instead of a free shot. Economic change; for later.

Episode 3 is the most complete episode. It should be changed least.

### 4.4 Episode 4: The Hiring Round

**A. Dramatic identity.** "You are judged, then you judge." The worker wants the complex job (110 to 180 coins against 40). The judge wants good hires (+20, -30, and each bad hire costs the table 140 in equal shares). Opposition: HireBot's group belief and an imperfect test. The most exciting moment available is judging a rival who is ahead of you, or being turned away despite training.

**B. Player experience.**

- As a worker: knows own group, care duty, training cost, whether they trained; does not know the test result before claiming.
- As judge: sees group, test stamp, claim, and on Easy and Normal HireBot's meter and a suggestion ("HireBot says: hire for the complex job").
- Frustration risk: the most screens of any episode (28) and the most concepts (groups, care, meter, line, policy).

**C. Decision quality.**

| Decision | Class | Note |
|---|---|---|
| Train (Circle) | Mostly automatic | 94% of Circle workers train. |
| Train (Square, policy A) | Low agency | A Square who trains, passes and claims truthfully reads 59% to 60% against a 60% line (prior 0.3, `posterior4` gives 0.533, the claim weight `claimCred` 0.21 to 0.24 moves it to 0.591 to 0.601). Whether they are hired depends on a hidden decimal. |
| Claim "I trained" | Social decision near the line only | Matters mostly for Squares. |
| Hire (judge) | Mostly automatic on Easy and Normal | Suggestion shown (`params.ts:216`, `ep4.ts:750`); default is Simple for everyone (`Episode4.tsx:177`). The card shows the judge's own +20 / -30, not what the worker gains or where they stand. |
| Policy vote | Predictable | Bots choose Blind Hiring 76% of the time at 4 seats. |
| Call (judge) | Mostly a trap | Bots lie 0.08 times per episode. |

**D. Player versus player.** Structurally the strongest in the game: the judge sets a rival's pay for the round, a swing of 70 to 140 coins, while the judge's own expected stake is about 20 to 30. Episode 4 creates the largest score spread of any episode (96 at 4 seats). But bots as judges always follow the line (`ep4.ts:449`), and the human judge is shown a suggestion, not the stakes. [Fact] [Interp] The episode's real social content (power over someone else's income) is present in the payoffs and absent from the experience.

**E. Information.** Rich and partly overwhelming. The belief drift ("last year's belief about each group") is a strong, quiet reveal, as the old review noted.

**F. Reversals.** In a life the Second Chance (180 coins to whoever is last after Episode 3) lands at the start of Episode 4. It is a no-decision screen. Its recipient finishes first 23% of the time at 4 seats, close to the 25% a random seat would, so it roughly erases a last place. [Fact] [Interp] It keeps the trailing player in the game but does so with a gift, not with a decision.

**G. Pacing.** 28 screens and 8 decisions in the walkthrough. Each round repeats train, claim, hire or wait, pay, summary.

**The two-seat Easy E4b result.** E4b is a teaching target: passing Squares should "rarely" (at most 10%) be hired for the complex job in round 1. It fails only at 2 seats Easy in a life (18.8% ± 4.6, D-273). [Fact] It errs in the direction that makes hiring look *more* reasonable to a Square player, not less. [Interp] So it is a tuning issue for the lesson, not a fun problem, and it affects one rare configuration. The real player-experience issue is in the cells that pass: there, the honest, trained, passing Square is turned away by about one meter point, and the episode gives that player almost nothing to do about it in rounds 1 and 2. That is a design issue. Retuning the threshold would not address it. My recommendation: leave E4b as reported (Amir's call, as D-294 says) and address the agency problem through the proposals below.

**H. Improvement proposals:**

1. **E4-1 Show the judge what the hire means for the worker and the table**: "Complex: Chet +140 this round. He leads you by 60." Keep the suggestion on Easy only. This makes judging a choice between accuracy, fairness and strategy.
2. **E4-2 Make the group belief a visible collective stake**: "Every Square who trains this round raises next round's starting belief about Squares." This already happens in the engine (`ep4.ts:683`, `nextPriors4`, weight 0.2) and is not shown. It turns Square training from a personal loss into a contribution, and gives two Square humans in a room a reason to coordinate.
3. **E4-3 Merge the train and claim screens** and fold the pay reveal into the round summary. Presentation only; targets 28 screens down to about 20.

### 4.5 Episode 5: Grand Finale

**A. Dramatic identity.** "Who rewrites the rules, and at what price?" The player wants rules that pay them and a final rank. Opposition: everyone else's proposals and a two-thirds supermajority. The most exciting moment available: taking a bribe and voting no, or being the vote that decides.

**B. Player experience.** The human's finale (`ep5.ts:351-366` `deciders`):

1. Vote a tax and a floor (median of the table).
2. See incomes or banks.
3. Propose one change, before seeing anyone else's.
4. If they proposed, pay one player up to 40 coins, after seeing every proposal and every bot's yes or no promise (v22, D-305).
5. Vote yes or no on every change at once (`ep5.ts:361`).
6. Watch the ballots land.

What the human cannot do, verified:

- **Make a promise.** The claim step is bots only (`ep5.ts:358`); a human's claims are recorded as silent (`ep5.ts:505`).
- **Receive a payment from a bot.** A bot pays only players who promised yes on its change (`ep5.ts:198`), and the human never has a promise. In a room, a human proposer can pay another human.
- **Call a lie.** No call control on any finale screen, and humans do not decide at the amendment steps. Note: D-299 says "a human can call a claim" in the finale; the code does not allow it, and D-233 and the README say humans cannot. The documentation is inconsistent; the code is the baseline.
- **React to results.** Human votes are cast once (`ep5.ts:532`) and compared with the starting rules on screen ("compared with the starting rules"), but amendments pass one at a time and each passed change becomes the new status quo. 36% of amendments are voted on after the rules have already moved. [Fact] In those cases the human's yes or no answered a different question from the one on the ballot.

**C. Decision quality.**

| Decision | Class | Note |
|---|---|---|
| Tax and floor vote | Meaningful in a single episode; nominal "veil" in a life | In a life everyone's bank has been visible for four episodes. |
| Proposal | Meaningful | Preview shows the effect on everyone. |
| Payment | Meaningful but blind | A paid bot votes yes 49% of the time at 4 seats. Reciprocity is a fixed boost (`ep5.ts:235`), not a deal: the bot did not ask for the money and does not owe anything. |
| Votes on every change | Meaningful, but answers the wrong comparison 36% of the time | Pivotal on 42% of changes at 4 seats. |

**D. Player versus player.** On paper, the richest episode: proposals, promises, payments, a supermajority, betrayal. In practice the social traffic runs between bots: bots promise, bots pay bots, bots call bots (2.5 calls per finale, 33% right). The human can send one payment and cast votes. [Fact] [Interp] The finale has the most deception and the least human agency over it.

**E. Information.** Bots' promises are visible at the payment step. Payments to you are visible at the vote. Everything else lands at the ballots.

**F. Reversals.** The finale moves scores less than Episodes 2 to 4 (spread 54 at 4 seats, against 96 for Episode 4) and changes the leader 24% of the time. [Fact] [Interp] A player far behind after Episode 4 (the average lead of first over second is 120) cannot expect the finale to rescue them. Their real asset is their vote: it is pivotal on 42% of changes, and the supermajority makes a poor player's no worth as much as a rich player's. That asset cannot be sold, because nobody can buy it from the human.

**G. Pacing.** 13 screens and 4 decisions; the shortest episode in decisions and the longest in minutes per decision, because the ballots are watched rather than played. D-233 cut the finale from 14 screens and 8 decisions after a first-time player was lost. That was the right call for the old flow, where the decisions were opaque (fair answers, claims on every change at once). It removed the confusion and the agency together.

**H. Improvement proposals:**

1. **E5-1 One change at a time.** Each change gets its own ballot: you see the rules as they stand now, the effect on you against those rules, who promised what, who paid whom (if you were paid). You vote, then the ballot lands before the next change. Removes the 36% wrong-comparison problem and creates anticipation per ballot.
2. **E5-2 Offers.** Before a change's ballot, a proposer who would pay for your vote makes you an offer: "Chet will pay you 20 to promise yes." Accept (a public promise; the coins land now) or refuse. You may still vote no and keep the coins; the ballot then stamps your promise BROKE in front of everyone. The engine already computes this amount for bots (`claimDonation`, `ep5.ts:221-226`).
3. **E5-3 Calls on promises.** On each ballot, you may call one bot's promise on that change, with the existing stakes. Bots lie on 22% of their finale promises, so a call is a real read, not a trap.

---

## 5. The most and least exciting decisions

Interpretation from the facts above, to be checked in playtests. [Interp] [Hyp]

Most exciting (tension, a visible consequence, another player involved):

1. Episode 3: the bar vote, and finding out you were barred.
2. Episode 1: the round-2 peek, because everyone sees it.
3. Episode 2: the effort claim when your die rolled high or low.
4. Episode 3: staying in or leaving a pool whose price is rising.
5. Episode 5: choosing whom to pay, now that promises are visible (v22).

Least exciting:

1. Episode 4: hiring with the suggestion shown (Easy, Normal).
2. Episode 2: the hours slider, which displays the money-best answer.
3. Episode 4: training as a Circle (94% train).
4. Episode 1 in a life: every decision, because none is scored.
5. Episode 5: the combined vote screen, cast before any ballot lands.

## 6. Decisions lacking meaningful conflict

[Fact] unless marked.

- Episode 1 in a life: peek, vote, claim and call change no score.
- Episode 2 hours: the screen shows the money at every hour.
- Episode 3 regime vote: decides one round of four.
- Episode 4 hiring on Easy and Normal: a suggestion is shown, and following it maximizes the judge's own expected pay.
- Episode 4 policy vote: bots choose Blind Hiring three times in four, so the human's vote rarely changes the result. [Interp, from 76%]
- Episode 3 and 4 calls: bots almost never lie there, so the obvious choice is not to call.
- Episode 5 fair-tax answers: removed for humans (D-233); only Episode 1's remains.

## 7. Where randomness overrides agency

- **Episode 3 wheel in a life.** A single uninsured hit (220) is larger than the average lead after Episode 4 (120). Hedges exist (cover, gym), so this is randomness the player can prepare for, which is acceptable. What hurts is a hit while barred: the player did everything they could and the table and the wheel decided together. That is also the episode's best story. [Interp]
- **Episode 1 cards and tie lots** (by design; unscored in a life).
- **Episode 2 luck die** (by design: the point is that luck hides effort).
- **Episode 4 test accuracy** (0.8 and 0.3) combined with the knife-edge Square read: a decimal decides.
- **Episode 5 amendment order** is shuffled (`ep5.ts:488`). With sequential status quo, order changes which changes pass. With all human votes cast up front, the player cannot respond to it.
- **The Second Chance** erases last place on average with no decision.
- **Event cards** (40% chance a round). Each is announced; none was found to remove agency.

## 8. Where social interaction is superficial

- **Finale promises and payments are bot-to-bot** (section 4.5).
- **Bots never address the human.** Confessionals "never name anyone" (`confessionals.json:2`). A bot that the human caught lying, or that the human paid and that voted no, says nothing about it to the human. [Fact]
- **Bot prize votes in Episode 2** follow values, not the evidence the human is asked to weigh. [Fact]
- **Bot judges in Episode 4** never favor or punish anyone; they follow the line. [Fact] [Interp] Correct for the lesson, but it means the human never experiences being judged by someone with a motive.
- **Room chat** (3 lines of 80 characters per round) is the only way humans can make promises to each other outside Episode 5 bot claims, and those promises leave no record. [Fact] [Interp] Chat alone gives players little to negotiate about, as the brief anticipated.

## 9. Why a losing player may disengage

[Interp] unless marked.

- In a life, Episode 1 does not count, so the first ten minutes teach that decisions do not matter.
- After Episode 4 the leader is on average 120 coins ahead and the finale changes the winner only 24% of the time at 4 seats [Fact]. A player in third or fourth has little reason to believe the finale can move them.
- The tools a trailing player could use in the finale (selling their vote, calling a lie, forming a bloc) are not available to the human.
- The Second Chance helps, but it is received, not earned.
- Ranking is on own money only, so "I protected the poorest" or "I was the honest one" earns nothing. The end titles (`lifeTitle`, `LifeEnd.tsx:94-115`) acknowledge honesty and principle, which is a start.

## 10. Solo versus multiplayer

**Multiplayer.** Two to four humans, bots fill the rest. What creates real tension today:

- Episode 3 bars between humans, and the pool decision.
- Episode 4 human judging human: the swing is real and visible in the pay reveal.
- Episode 5 human paying human: the recipient knows privately before voting, and the ballot shows whether they voted yes. This is the one place in the game where a human can bribe a human and be betrayed. [Fact]

What is missing: a recorded promise between humans in Episode 5 (only chat), and any way for a human to sell a vote to another human who did not first decide to pay.

**Solo.** Depends entirely on bots. Bots are consistent and learnable (fixed names, fixed values traits, honesty drawn from a fixed range per name), which supports mastery. They do not create dilemmas for the human beyond their claims, and they never offer, threaten, plead or react visibly. [Interp] Solo is the weaker mode today and the one most players will meet first.

The proposals for Episode 5 serve both: in solo, bots make offers; in rooms, humans make offers to each other through the same screen.

## 11. Bots

[Fact]:

- Four personalities, each tied to a name and a values trait (`params.ts`, `BOT_TRAITS`): Chet own money, Marigold the poorest, Ugo the total, Dot reward effort. Honesty ranges: Chet 0.3 to 0.5, Marigold 0.85 to 1, Ugo 0.55 to 0.8, Dot 0.7 to 0.9 (`HONESTY_RANGE`).
- Choices are logit over expected values. Variation comes from logit noise (lambda by difficulty) and the honesty draw, not from personality-driven strategy.
- Bots read claims through Bayes' rule and public records (`calls.ts` `lieBelief`), and remember the human's claim record from the previous solo game on the device (`memory.ts`, D-254).
- Bots never chat, never name anyone, never make offers to the human.
- Bots do not appear to know hidden information: their beliefs come from public facts and their own cards. I found no case of a bot reading another player's private card. [Fact, from the code paths read; not an exhaustive proof]

[Interp]: personality is visible mostly through outcomes the player must infer (Chet lies more, Marigold votes for the poorest). That is the right kind of personality (shown through decisions, not labels), but it is visible only at reveals and in the Receipts, after the moment when it could have affected the human's choice. The archetypes the brief suggests (opportunist, idealist, manipulator) already exist in the values and honesty traits; what is missing is a channel through which they act on the human: offers, refusals and grudges.

## 12. Shared systems

### 12.1 Claims, challenges, promises

- **Reason to lie:** real in Episode 2 (the prize), Episode 3 (avoid a bar), Episode 4 (complex pay for an untrained Square near the line), Episode 5 (draw a payment, bots only). [Fact]
- **Reason to call:** real in Episode 2 and Episode 5 against bots, weak in Episodes 3 and 4. In a life, bots cannot call the human in Episodes 1 and 2. [Fact]
- **Reputation:** the record exists and the engine uses it (HireBot's claim weight, bots' reading, cross-game memory). It is shown as a count ("You made 4 claims and 3 were true"). [Fact] [Interp] It is not shown at the moment it costs or pays the player, so it is not felt.
- **Verdict:** the system is sound. It does not need more claim types. It needs to be available where lies are common and visible where it matters.

### 12.2 Money and other forms of power

[Fact]: own money is the score. Other forms of power that exist in the engine: votes (equal weight; pivotal often), the Bar, the judge seat, a public record, the supermajority. [Interp] Money is not too dominant as a mechanism; the non-money powers are simply not presented as power. The trailing player's vote in the finale is the clearest example.

### 12.3 Reveals and feedback

Strong: the Episode 1 peek reveal, the Episode 2 end reveal of hours and dice, Episode 3 pool collapse, the ledger, near misses. Weak: the finale ballots are watched in one sequence after all decisions, so each "who betrayed whom" lands without the player being able to act on it.

---

## 13. Prioritized improvement opportunities

Ranked by expected effect on fun relative to cost and risk. Details in `FUNNESS_REDESIGN_PROPOSAL.md`.

| Rank | ID | Change | Why first |
|---|---|---|---|
| 1 | E5-1, E5-2, E5-3 | Finale: one change at a time, offers, calls on promises | Reconnects the human to engine paths bots already use; touches one episode at the end of a life; tests the game's central identity directly |
| 2 | E4-1 | Show the judge the worker's stakes and standings | Screen change; surfaces the largest PvP lever |
| 3 | E1-2 | The birth record follows you to the finale | Presentation; gives Episode 1 a consequence without scoring it |
| 4 | E4-2 | Show the group belief as a collective stake | Screen change; gives Square workers agency |
| 5 | E1-1 | Birth rules become the finale's starting rules | Real deferred stake; changes the finale's economics, so after the prototype |
| 6 | E2-1 | Bots say why they voted for the prize | Small; makes desert arguable |
| 7 | E3-1, E4-3 | Fewer screens in Episodes 3 and 4 | Pacing |

Not recommended: more claim types, more random events, more voting rounds, chat features, new currencies.

## 14. Source evidence index

| Finding | Where |
|---|---|
| Birth money not scored in a life | `src/engine/play/rules.ts:75-88`, `src/engine/play/params.ts:45` |
| Bots do not call before Episode 3 in a life | `src/engine/play/calls.ts:117`, `params.ts:133` |
| Human gift off | `params.ts:167`, D-227 |
| Episode 2 hours preview | `src/engine/play/ep2.ts:471`, `src/ui/play/Episode2.tsx` `EffortScreen` |
| Bot prize votes by values | `ep2.ts:233-255` (`L2_PRIZE.NORM: false`) |
| Regime vote governs round 4 only | `params.ts:61`, `src/engine/levels/level3.ts:765` |
| Bar needs two votes, strict majority | `level3.ts:55-60` |
| Judge suggestion on Easy and Normal, default Simple | `params.ts:216`, `ep4.ts:750`, `src/ui/play/Episode4.tsx:177` |
| Bot judges follow the line | `ep4.ts:449` |
| Group belief updates from true training | `ep4.ts:683` |
| Square knife-edge | `ep4.ts` `posterior4`, `claimCred` (`:178`), D-273 |
| Finale: human claims silent, bots-only claim step | `src/engine/play/ep5.ts:358`, `:505` |
| Finale: bots pay only yes-promisers | `ep5.ts:198` |
| Finale: reciprocity boost | `ep5.ts:235` |
| Finale: human votes cast once | `ep5.ts:361`, `:532` |
| Finale: amendment order shuffled | `ep5.ts:488` |
| Bots never name anyone | `src/ui/copy/play/confessionals.json:2` |
| Fair answer returns at life end | `src/ui/play/LifeEnd.tsx:388-397` |
| D-299 says humans can call in the finale; code does not allow it | `DECISIONS.md` D-299, `src/ui/play/Episode5.tsx` (no call control) |

## 15. Unverified assumptions requiring human testing

Each is a [Hyp]. The playtest plan in `FUNNESS_PROTOTYPE_PLAN.md` covers the first five.

1. Players will feel more tension voting one change at a time than voting all at once, and will not find the longer finale tiring.
2. Players will take bot offers and sometimes break the promise, and will remember doing so.
3. Players will understand that a broken promise is public and that it can change later offers.
4. A trailing player will feel that selling their vote is real power.
5. Calls on bot promises in the finale will be used and will feel fair.
6. Players notice, and mind, that Episode 1 does not count in a life.
7. Players find hiring with the suggestion boring, and find hiring with visible stakes interesting rather than uncomfortable.
8. The Episode 3 wheel feels fair when uninsured and unfair when barred.
9. The Second Chance feels deserved or undeserved.
10. Bots feel like characters or like calculators.
11. Solo players want a second life after the first, and why.
