# The Veil: funness redesign proposal

Companion to `FUNNESS_AUDIT.md`. Baseline: `main` at `c9436d2`, rules hash `4537dc15105a5300`. Labels as in the audit: [Fact] verified, [Interp] interpretation, [Hyp] needs a playtest.

Nothing here is implemented. The first prototype is limited to the three Episode 5 changes (E5-1 to E5-3), behind one flag, described in `FUNNESS_PROTOTYPE_PLAN.md`.

## Principles applied

- Change connections, not content. Every first-wave proposal reconnects the human to a path the engine already runs for bots, or shows a stake that already exists in the payoffs.
- Keep the economics unless a change is the point. Where a proposal moves money, it says how much and through which path.
- One episode at a time. Proposals for Episodes 1 to 4 are listed so the prototype can be judged against them, not to be built now.

## Ranking

Impact is the expected effect on tension, agency and social interaction [Interp]. Cost is engineering plus testing. Risk is the chance of hurting comprehension, pacing, balance or the teaching goals.

| Rank | ID | Change | Impact | Cost | Risk | Wave |
|---|---|---|---|---|---|---|
| 1 | E5-1 | Finale: one change at a time, vote against the rules as they stand | High | Medium | Medium (longer finale) | Prototype |
| 2 | E5-2 | Finale: offers for your vote, public promises, BROKE stamps | High | Medium | Medium (betrayal may dominate) | Prototype |
| 3 | E5-3 | Finale: you can call one promise | Medium | Low | Low | Prototype |
| 4 | E4-1 | Judge sees the worker's stakes and standings | High | Low | Medium (spite hiring, lesson dilution) | Wave 2 |
| 5 | E1-2 | Birth record shown in the finale | Medium | Low | Low | Wave 2 |
| 6 | E4-2 | Group belief shown as a collective stake | Medium | Low | Low | Wave 2 |
| 7 | E1-1 | Birth rule becomes the finale's starting rules (life) | High | Medium | High (economics of the finale) | Wave 3 |
| 8 | E2-1 | Bots say why they voted for the prize | Low-medium | Low | Low | Wave 2 |
| 9 | P-1 | Fewer screens in Episodes 3 and 4 | Medium (pacing) | Medium | Low | Wave 2 |

Considered and not proposed now: E2-2 (prize read on the hours slider: risks doing the player's thinking), E2-3 (two Episode 2 rounds: wait for playtest evidence that round 3 is skimmed), E3-2 (regime vote after round 2: moves the E3 checks), E3-3 (a price for barring: open item D-290, an economic change). Also rejected: new claim types, more events, more voting rounds, chat features, new currencies.

---

## Wave 1: the prototype (Episode 5)

### E5-1 One change at a time

**Problem.** The human votes on every change on one screen, before any ballot lands (`src/engine/play/ep5.ts:361`, `:532`). Changes pass one by one and each passed change becomes the rules the next one is measured against. [Fact]

**Current behavior.** Screen "Vote on every change": one row per change, a "You" column measured against the starting rules, tick yes or no. Then all ballots land in sequence on one reveal. In 36% of amendments (4 seats, Normal, bot-only) the rules had already moved before that ballot, so the human's tick answered a different question. [Fact]

**Proposed behavior.** For each change, in the existing shuffled order:

1. A ballot screen: the change, the rules now, "If it passes, you: +N" against the rules now, every promise on this change (yes, no, silent), any payment you received for it, and Yes / No.
2. The ballot lands: votes appear with stamps (KEPT, BROKE, CAUGHT), passed or failed. The next ballot screen opens with a one-line summary of the last result, so the reveal and the next decision share a screen where they fit.

Bots keep voting as they do now (they already vote change by change against the current rules). Your own change starts on Yes, as today.

**Intended emotion.** Anticipation before each ballot; the feeling of being the deciding vote; reacting to a result ("Ugo's tax passed, so now Dot's floor matters to me").

**Why it should improve fun.** It turns one form into a short sequence of decisions with feedback between them. Each decision answers the question actually on the ballot. [Interp]

**Strategic depth.** Adds sequencing: a player can vote against a change they like because a better one is coming, or for one to block a worse one. The supermajority plus a moving status quo is a real agenda-setting problem. [Interp]

**Economic incentives.** No payoff changes. The human's votes become correct against the current rules, which can change which changes pass. Bot-only simulations are unchanged by construction (only human seats change path).

**Solo.** Works unchanged with bots.

**Multiplayer.** All humans vote on a ballot at the same time, then see it land together. Adds one shared moment per change. Timers as today (decision 60 s, results 30 s).

**UX.** At 4 seats the finale gets about 3.8 ballots instead of 1 vote screen. Budget: the finale must stay at or under 18 screens and 2.5 minutes of scripted pace in a 4-seat life (today 13 screens, 2.2 min). Each ballot screen within the existing 65 content-word cap.

**Technical scope.** `src/engine/play/ep5.ts`: under a flag, humans decide at `AMEND_k` (they do not today) and skip `VOTES`. `src/ui/play/Episode5.tsx`: a `BallotScreen` replaces `VotesScreen` under the flag; `PlayGame.tsx` routes `AMEND_k` for humans. The room server runs the same engine, so no server code changes, but the rules hash changes and the room server must be redeployed before rooms can use it.

**Risks.** A longer finale; the old flow was cut for confusion (D-233). Mitigation: one decision per screen, the same preview component the proposal screen already uses, and no fair-tax questions.

**Acceptance criteria.**

- A human's vote on change k is cast after change k-1's result is visible (unit test).
- The "you" number on the ballot equals the preview against `l.current` at that moment (unit test, 2 to 4 seats).
- Flag off: every existing test and simulation output identical.
- Walkthrough: finale at 4 seats within the screen and pace budget above; every screen fits 360 x 760.

**Playtest method.** Within-subject A/B (flag off, flag on) on single-episode finales, then a life with the flag on. Observe hesitation per ballot, reactions at each landing, and ask "Which vote mattered most? Why?" Pass marks in the prototype plan.

### E5-2 Offers, promises and the BROKE stamp

**Problem.** In the finale the human cannot promise, so no bot ever pays them: bots pay only players who promised yes (`ep5.ts:198`), and a human's promises are recorded as silent (`ep5.ts:505`). [Fact] Payments flow one way. A trailing player's most valuable asset, a vote that is pivotal on 42% of changes at 4 seats [Fact], cannot be sold.

**Current behavior.** The human can pay one player up to 40 coins if they proposed a change, after seeing promises (v22). Bots promise yes or no to each other and pay each other. Nobody offers the human anything.

**Proposed behavior.** Before a change's ballot, its proposer may make you an offer:

> **Chet offers you 20 coins to promise yes on 30% tax, 0 floor.**
> If it passes, you: -14. Your record: 6 of 7 claims true.
> [Promise yes, take 20] [Refuse]

- The amount is what the proposer's own payment model would pay *you* for a yes, using the function bots already use to decide their own promises (`claimDonation`, `ep5.ts:221-226`, built on `donorPlan`, `ep5.ts:188`), restricted to you as the recipient. No offer when that amount is 0.
- Accepting records a public yes promise from you on that change, and the payment becomes the proposer's payment for this change (one payment per proposer, as today). The coins are yours whatever you vote, as today's payment rule says.
- Refusing records nothing; the proposer then pays by its normal plan.
- At the ballot you may vote no. The ballot stamps your promise BROKE in front of the table, it enters your public record, and bots read that record for every later offer and call (they already weigh promises by record in `passProbability`).
- In a room, a human proposer's payment screen becomes an offer screen when the recipient is human: the recipient sees the offer and accepts or refuses. Bot recipients behave as today.

**Intended emotion.** Temptation, then nerve. "Take the money and vote my interest, or keep my word?" Later: "I broke one promise and nobody offered me anything after that."

**Why it should improve fun.** It creates the dilemma the brief asks for ("I convinced everyone to support the policy, then voted against it") from a mechanic that already exists. It gives a poor player power to trade. It gives the life's claim record a payoff at the end: an honest life earns bigger offers. [Interp] [Hyp]

**Strategic depth.** A real trade-off between coins now, record later in the finale, and the risk of being called. Endgame defection appears naturally: breaking a promise on the last ballot is cheaper than on the first. That is a known economic result and a good debrief point. [Interp]

**Economic incentives.**

- New transfers to humans, up to 40 per offer (60 under Lobbyist). Transfers only: no coins created.
- Betrayal cost: bots can call a broken promise (bots make 2.5 calls per finale at 4 seats today [Fact]); a caught promise pays the caller up to 40 (stake 20, payout 2x). Later offers shrink with a worse record.
- Possible dominant strategy: accept every offer and vote by interest. Bots' call rule and record weighting push against it; whether they push enough must be measured (prototype plan, test T5).
- Effect on bots: proposers may buy the human's vote instead of a bot's, so bot-to-bot payments may fall.
- Timing change for bots: for a broken promise to affect later offers, promises and payments must be made change by change, just before each ballot, against the rules as they stand then. Today bots promise and pay for every change before the first ballot. So under the flag, bot-only simulations do change (bots promise against the current rules instead of the starting rules, and pay after seeing earlier results). [Fact, from the phase order] This must be measured against the flag-off grid (prototype plan, T3). One side effect to watch: some of today's "bot lies" in the finale (22% of bot promises) may be artifacts of promising against the starting rules and voting against moved rules; per-change promises would remove those. [Hyp]

**Solo.** The main beneficiary: bots finally act on the human.

**Multiplayer.** Human-to-human offers give rooms a recorded promise outside chat, and a betrayal the whole table sees.

**UX.** At most one offer screen per change, shown only when an offer exists. Expected 0.5 to 1.5 offers per 4-seat finale [Hyp; to be measured with a proxy human, test T4]. Each offer is one binary decision on one screen.

**Technical scope.** `ep5.ts`: under the flag, the one `CLAIM` step and the one `LOBBY` step become a promise step and a payment step per change (`CLAIM_k`, `LOBBY_k`, before `AMEND_k`); a human may hold a yes promise per change (today always silent); an offer computation per human per change; the proposer's payment follows an accepted offer. The existing record, stamp and call code paths handle the rest. `Episode5.tsx`: an `OfferScreen`. Copy for the offer and the BROKE stamp aimed at the human.

**Risks.**

- Offers too rare to notice: measured in T4. If below one offer in half of 4-seat finales, the fallback is that each proposer offers the human its human-only best amount whenever that raises its expected value, even if another target would be better.
- Betrayal dominant: measured in T5 with two proxy policies.
- Ethical tone: paying for votes is the episode's satire already; the offer makes it explicit. The host copy should keep the satirical frame.
- Comprehension: "you keep the coins even if you vote no" must be on the offer screen (the v22 payment rule line already exists).

**Acceptance criteria.**

- An offer is shown only when the proposer's model gives a positive amount for the human (unit test).
- Accepting creates a yes promise; voting no stamps BROKE and lowers the human's record (unit test).
- A refused offer leaves the proposer's normal plan unchanged (unit test, same seed).
- Room spec: human A offers human B 20; B accepts and votes no; both devices show the payment and the BROKE stamp.

**Playtest method.** Count offers seen, accepted and broken per player. Ask: "Did you keep every promise? Why or why not?" and "Did anyone treat you differently after?" Record the stories.

### E5-3 Calls on promises

**Problem.** The finale has the most lies of any episode (3.4 bot lies per finale at 4 seats) and the human cannot call any of them (no call control on any finale screen; humans do not decide at the amendment steps). [Fact] `DECISIONS.md` D-299 says a human can call in the finale; the code does not allow it.

**Current behavior.** Bots call each other (2.5 calls per finale, 33% right). The human watches.

**Proposed behavior.** On each ballot screen, the existing call chips (`CallChips`, as in Episodes 1 to 4) list the players who promised on this change. One call per finale per player, as the engine already enforces (`calledAlready`). Stakes 5, 10 or 20, payout 2x, settled when the ballot lands.

**Intended emotion.** Suspicion with a price: "I think Chet will break his yes. Am I sure enough to bet 20?"

**Why it should improve fun.** Calls are the game's verb for "I don't believe you". Offering it where lies actually happen makes it a read, not a trap. [Interp]

**Strategic depth.** One call per finale makes it scarce: choosing which promise to challenge is a real decision.

**Economic incentives.** Transfers only (stake or payout). Bots already price call risk into their promises (`callChance`), so a human caller may slightly deter bot lies. Bot-only sims unchanged.

**Solo and multiplayer.** Same in both. In rooms, humans can call each other's accepted offers.

**UX.** No new screen; a chip row on the ballot. Must fit the word and height budget.

**Technical scope.** Small: validation already accepts `{ vote, call }` at `AMEND_k` (`ep5.ts` `validate`); the UI adds the chips.

**Risks.** Clutter on the ballot screen. If the walkthrough shows the ballot over budget, the call row moves behind a "Call a promise" toggle.

**Acceptance criteria.** A human call on a broken promise pays the caller at that ballot; a call on a kept promise costs the stake (unit tests). Walkthrough fit at 360 x 760.

**Playtest method.** Count calls per player and their outcomes; ask "Why that person?"

---

## Wave 2 (after the prototype's results)

### E4-1 The judge sees what the hire means

**Problem.** The judge decides whether a worker earns 110 to 180 coins or 40, the largest swing in the game, but sees only HireBot's suggestion and their own +20 / -30 (`Episode4.tsx:172-274`). On Easy and Normal, following the suggestion maximizes the judge's expected pay. [Fact] The decision is automatic.

**Current behavior.** One card per worker: claim bubble, test stamp, suggestion, Complex / Simple. Default Simple.

**Proposed behavior.** Add one line to the card: "Complex: {worker} +{pay - 40} this round. {worker} is {ahead/behind} you by {gap}." On Normal, show the meter but not the suggestion sentence; Easy keeps the suggestion; Hard as today (no meter).

**Intended emotion.** The weight of judging someone, and the temptation to use it.

**Why it should improve fun.** The judge becomes responsible for someone's income, not for a percentage. [Interp]

**Strategic depth.** The judge trades accuracy (own +20 / -30 and the table's 140 mistake cost) against helping or blocking a rival.

**Economic incentives.** No payoff change. Behavioral risk: spite hiring (sending a trained leader to the simple job) costs the judge only the forgone 20. That is real power. Whether people use it, and whether it undermines the statistical-discrimination lesson (which needs judges to act on beliefs), is a playtest question. [Hyp]

**Solo.** Bots as workers do not react to spite. **Multiplayer.** The strongest new tension in rooms.

**UX.** One line; within budget.

**Technical scope.** UI only (`Episode4.tsx`, copy). Rules hash unchanged.

**Risks.** Players feel the episode has become about punishment; lesson dilution. The debrief should show what an accuracy-only judge would have done.

**Acceptance criteria.** Line correct for every worker, policy and event (unit test on the view); walkthrough fit.

**Playtest method.** Compare hire decisions with and without the line; ask the judge "Why did you hire them?"

### E1-2 The birth record follows you

**Problem.** In a life, nothing in Episode 1 is scored (`rules.ts:75-88`). [Fact] The episode's moral content (who backed which rule, who peeked, who lied) disappears.

**Proposed behavior.** In the finale, every player's row on the proposal, ballot and result screens carries a short birth tag: "Born 300. Peeked. Voted Free Market." At the end of a life, the existing fair-answer line is joined by "At birth you voted X; in the finale you voted Y."

**Intended emotion.** Recognition and accusation: "You only wanted Free Market because you saw your card."

**Why it should improve fun.** Gives Episode 1 a consequence without scoring birth luck, and gives the finale the culmination the brief asks for. [Interp]

**Economic incentives.** None (presentation).

**Technical scope.** UI only; the data is in Episode 1's level state and the trail.

**Risks.** Screen clutter in the finale. Fit to budget or show on tap.

**Acceptance and playtest.** Ask in the finale: "Did anyone's birth vote change how you saw their proposal?"

### E4-2 The group belief as a collective stake

**Problem.** A Square worker under the default policy is turned away despite training and passing, by about one meter point (prior 0.3, a pass gives 0.533, a truthful claim lifts it to 0.59 to 0.60, against a 0.60 line). [Fact] Their training feels pointless.

**Proposed behavior.** Show the mechanism that already exists: HireBot's belief about each group moves toward the share of that group who actually trained this round (`ep4.ts:683`, weight 0.2). On the train screen: "Squares who train this round raise HireBot's belief about every Square next round." At the summary: "Belief about Squares: 30% to 38%."

**Intended emotion.** Solidarity, or free-riding: "If you train, I benefit next round."

**Why it should improve fun.** Turns a personal loss into a collective-action dilemma, which is the economic point (statistical discrimination is self-reinforcing). [Interp]

**Economic incentives.** None (presentation). It may change how humans train, which would show in playtest data.

**Technical scope.** UI only.

**Risk.** More text in the heaviest episode. Pair with P-1.

### E1-1 Birth rules become the finale's starting rules (life)

**Problem.** As E1-2, plus: in a life the finale's "veil" vote is not behind a veil, since every bank has been visible for four episodes. [Fact]

**Proposed behavior.** In a life, the finale skips its tax-and-floor vote. Its starting rules are the rule the table chose at birth (round 2's winner), mapped to a tax and a floor. The finale becomes "change the rules you chose blind, with a two-thirds majority."

**Intended emotion.** Regret or vindication; the README's promise made literal.

**Economic incentives.** Large: the starting point of the finale changes, which changes every amendment's comparison and the whole-bank rule's result. Needs a mapping from the four principles to (tax, floor) and a full life grid before any decision.

**Risks.** Episode 1's winner is often decided by 2 of 4 votes and sometimes by lot, so a random-looking anchor could feel unfair. High design and balance risk. Wave 3.

### E2-1 Bots say why they voted for the prize

**Problem.** Bot prize votes follow each bot's values trait (`ep2.ts:233-255`), not the effort evidence the human is asked to judge. [Fact] The tally looks arbitrary.

**Proposed behavior.** One line per bot at the prize reveal, from the reason the engine already computes ("Marigold: for Ugo, poorest at the table." "Dot: for Ana, looked hardest-working.").

**Intended emotion.** Disagreement about desert: "Need is not effort, Marigold."

**Economic incentives.** None. **Scope.** UI and copy. **Risk.** Low.

### P-1 Fewer screens in Episodes 3 and 4

**Problem.** Episodes 3 and 4 are 24 and 28 screens with 8 decisions each in a life (walkthrough, seed `fun-audit-1`). [Fact]

**Proposed behavior.** Episode 4: merge train and claim into one screen; fold the pay reveal into the round summary. Episode 3: fold the round summary into the next round's opening line ("LAST ROUND"), as Episode 1 already does. Targets: Episode 3 at or under 20 screens, Episode 4 at or under 21.

**Economic incentives.** None. **Risk.** Low, provided each screen keeps the word cap.

---

## What will not change in any wave without a separate decision

- Scores remain own money; birth money remains unscored in a life (E1-1 changes the finale's starting rules, not scoring).
- The four bots, their values traits and honesty ranges.
- The E-gate targets and their tuned parameters, including E4b (see the audit, section 4.4).
- Study mode.
