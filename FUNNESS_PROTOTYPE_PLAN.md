# The Veil: first funness prototype plan

Companion to `FUNNESS_AUDIT.md` and `FUNNESS_REDESIGN_PROPOSAL.md`. Baseline: `main` at `c9436d2`, rules hash `4537dc15105a5300`. Status: plan only. Do not start until the audit and proposal are reviewed.

## 1. Selected episode: Episode 5, Grand Finale

### Why this episode, on the evidence

| Evidence | Source | Label |
|---|---|---|
| The human cannot promise, cannot call, never receives a bot payment, and votes once before any ballot lands | `src/engine/play/ep5.ts:198`, `:358`, `:361`, `:505`, `:532`; `src/ui/play/Episode5.tsx` | Fact |
| Bots lie most here: 3.4 lies per finale at 4 seats, 22% of their promises | `sim/fun-audit.ts`, 200 lives | Fact (bots) |
| 36% of amendments are voted on after the rules already moved, while the human's vote compared each change with the starting rules | 300 single-episode finales, 4 seats, Normal | Fact (bots) |
| A seat's vote is pivotal on 42% of changes at 4 seats (66% at 2), yet the human cannot trade it | `sim/fun-audit.ts` | Fact (bots) |
| The finale changes the leader only 24% of the time at 4 seats; the average lead after Episode 4 is 120 coins | `sim/fun-audit.ts` | Fact (bots) |
| The finale is 13 screens for 4 decisions, the lowest decision count of any episode | walkthrough, seed `fun-audit-1` | Fact |

The other candidate was Episode 4 (largest hidden player-versus-player lever, most screens). Its main fix (E4-1) is a one-line screen change that needs no prototype machinery; it can follow as wave 2. Episode 5 is where the gap between what the engine supports for bots and what it offers the human is largest.

### The main funness problem

The finale is the game's political climax and the human spends it filling in a form and watching. The social machinery (promises, payments, calls, a moving status quo) runs between bots. [Interp, from the facts above]

### What the prototype changes

The three wave-1 proposals, behind one flag (`PLAY.L5.REACTIVE`, default `false`):

1. **E5-1** One ballot per change, voted against the rules as they stand, with each result landing before the next ballot.
2. **E5-2** Offers for your vote: a proposer may offer you coins for a public yes promise; you can accept and still vote no, which stamps BROKE and lowers your record. Promises and payments happen change by change.
3. **E5-3** Call chips on each ballot: one call per finale on someone's promise.

### What stays the same

- The tax and floor vote, the incomes or banks, the proposal screen and its preview.
- Money rules: the supermajority, the payment limit (40, 60 under Lobbyist), reciprocity (0.9), call stakes and payouts, the whole-bank rule in a life.
- The bots' utility, values traits, honesty ranges and call rules.
- Episodes 1 to 4, and Study mode.
- With the flag off: identical engine paths, identical bot-only outputs.

### What it can teach about the rest of the game

The prototype tests the audit's central claim: that The Veil becomes a social game when the human can make, break and challenge public words that other players act on, with a record that follows them. If it works, the same pattern applies to Episode 2 (effort claims and the prize), Episode 3 (risk claims and the Bar) and Episode 4 (training claims and the judge). If it fails, the reason (too long, too confusing, betrayal always right, offers too rare) tells us which of those episodes' plans to drop.

## 2. Design hypothesis

> When the finale lets the human vote change by change against the current rules, sell their vote through public promises, and challenge one promise, players will hesitate on more decisions, make and sometimes break promises, and leave with a specific story about another player, while the finale stays under about 4 minutes and players still understand that a paid voter keeps the coins.

Each clause has a measure in section 7.

## 3. Current baseline (to compare against)

| Measure | Value | Source |
|---|---|---|
| Finale screens / decisions (4-seat life) | 13 / 4 | walkthrough `fun-audit-1` |
| Finale scripted pace (4-seat life) | 2.2 min | walkthrough |
| Changes proposed per finale (4 seats) | 3.8 | `sim/fun-audit.ts` |
| Changes passed | 50% | same |
| Payments per finale / paid voter votes yes | 2.2 / 49% | same |
| Bot promises / bot lies per finale | 15.3 / 3.4 | same |
| Bot calls per finale / caught a lie | 2.5 / 33% | same |
| Payments to a human from bots | 0, always (by code) | `ep5.ts:198`, `:505` |
| Human promises, human calls in the finale | not possible | code |
| Amendments voted after the rules moved | 36% | 300 single finales |
| Finale changes the leader (4 seats, life) | 24% | `sim/fun-audit.ts` |
| Human data | none | `docs/PLAYTEST_PLAN.md` |

Re-run `sim/fun-audit.ts` and the walkthrough on the prototype branch before any engine change, to confirm the baseline on the exact commit.

## 4. Implementation sequence

Each step ends with the gate (typecheck, build with rules-hash check, unit tests) passing, and with flag-off outputs identical to the baseline. Branch: a dedicated branch from `main` at `c9436d2`.

| Step | Work | Done when |
|---|---|---|
| 0 | Measure potential offers on the unchanged engine: at the finale's promise step, compute what each proposer's model would pay seat 1 for a yes (`claimDonation`) | Offer frequency known before building. If seat 1 would get an offer in under half of 4-seat finales, decide on the fallback rule (proposal E5-2, Risks) before step 4 |
| 1 | Add `PLAY.L5.REACTIVE` (false). Engine, E5-1: under the flag humans decide at `AMEND_k`, `VOTES` is skipped | Unit tests T-a, T-b; flag off identical |
| 2 | UI, E5-1: `BallotScreen` with the existing preview, last-result line; route `AMEND_k` | Walkthrough fit; screen and word budget |
| 3 | Engine, E5-2: per-change `CLAIM_k` and `LOBBY_k` under the flag; human yes promise; offer computation; accepted offer fixes the proposer's payment | Unit tests T-c to T-f |
| 4 | UI, E5-2: `OfferScreen`, BROKE stamp aimed at the human, offer copy (keep "you keep the coins") | Walkthrough fit |
| 5 | UI, E5-3: call chips on the ballot | Unit test T-g; fit |
| 6 | Room spec: two humans, offer, acceptance, broken promise, call | Room spec passes on a local room server |
| 7 | Simulations T1 to T6 (section 5) | Report written |
| 8 | Playtest build: the flag selectable from the playtest kit (for example `?playtest=1&finale=reactive`), so one build serves the A/B | Kit records which condition each session used |

Not in scope: Episodes 1 to 4, new copy outside the finale, tuning any parameter. If a simulation suggests a parameter change, write it up for review; do not tune inside the prototype.

## 5. Required tests

### Unit (Vitest)

- **T-a** Flag off: a seeded finale's full action log and final state are identical to `main` at 2, 3 and 4 seats.
- **T-b** Flag on: a human's vote on change k is collected after change k-1 is resolved; the ballot's "you" number equals the preview against the rules at that moment.
- **T-c** Offer shown only when the proposer's model pays the human a positive amount; the amount equals the model's.
- **T-d** Accepting records a yes promise and the payment; refusing leaves the proposer's own plan unchanged (same seed).
- **T-e** A human who accepted and voted no is stamped BROKE, the record changes, and a later offer in the same finale is computed with the new record.
- **T-f** Payments still land whatever the vote (the v22 rule), single episode and life; the "what your choices did" rows still add up (existing D-306 test extended).
- **T-g** A human call on a broken promise pays the caller; on a kept promise costs the stake; at most one call per finale.
- Existing suites: all pass. Tests that assert the flag-off flow keep their expectations.

### End-to-end and walkthrough

- Walkthrough, 4-seat life and single finale at 2, 3 and 4 seats, 360 x 760 and 375 x 760: every screen fits; finale at or under 18 screens and 2.5 minutes scripted pace in a 4-seat life; each decision screen at or under 65 content words.
- Room spec "reactive finale": two humans, one offers the other 20, the other accepts and votes no; both devices show the payment, the BROKE stamp and the result.

### Simulations

Bot-only simulations cannot see the human path, so the prototype adds a proxy-human harness: seat 1 is human and follows a scripted policy. Policies:

- **Honest:** accept an offer only if you would vote yes anyway; vote by your money against the current rules.
- **Mercenary:** accept every offer; vote by your money.
- **Loyal:** accept every offer; keep every promise.

| ID | Question | Cells | Pass mark (design targets, not facts) |
|---|---|---|---|
| T1 | Flag off identical to baseline | Finale and life, 2 to 4 seats, 3 difficulties | Line-for-line identical apart from rules and time lines |
| T2 | Bot-only gates with the flag on | Same grid | No gate newly fails; F-c and lead changes reported |
| T3 | How much bots' own behavior changes under per-change promises and payments | Finale, 4 seats, Normal, 400 games | Report: bot lies, payments, pass rate, flag on vs off |
| T4 | Offers reach the human | Proxy, 4 seats, Normal | At least one offer in at least 50% of finales |
| T5 | Betrayal is tempting but not free | Proxy, all three policies | Mercenary's mean score is above Honest's but by less than the mean offer; a broken promise is called at least 20% of the time |
| T6 | Selling a vote is power for a trailing player | Proxy in a life, seat 1 last after Episode 4 | Report the change in final rank and coins against the flag-off baseline |

If T5 shows Mercenary dominating by more than the mean offer, that is a finding to bring back for review, not something to tune silently.

## 6. Playtest scenarios

Human testing is required. Simulations decide only whether the prototype is safe to show people.

### Participants

6 to 8 people who have never played The Veil; at least 2 who rarely play strategy games. Phones, portrait. Nobody explains rules or strategy; questions are written down, not answered, unless the player cannot proceed.

### Sessions

| ID | Mode | Setup | Purpose |
|---|---|---|---|
| S1 | Solo | Single-episode finale, 4 seats, Normal, fixed challenge code. Each tester plays both conditions (flag off and flag on), order counterbalanced | Direct A/B on tension, agency, comprehension, length |
| S2 | Solo | Whole life, flag on (3 or 4 testers) | Does the finale feel like the culmination? Does the life's record matter to the player? |
| S3 | Room | 3 humans and 1 bot, single-episode finale, flag on, chat on | Human-to-human offers and betrayal |
| S4 | Room | Same group, whole life, flag on, if time allows | Whether finale stories reference earlier episodes |

### What to observe (with time and screen)

- Hesitation over 10 seconds on a ballot or an offer.
- Reactions as each ballot lands (sound, words, leaning in).
- Offers accepted, refused, broken; whether the player comments on it aloud.
- Calls made and the stated reason.
- In rooms: talk about offers or promises, accusations after a BROKE stamp, alliances.
- Any sign of fatigue in the finale (skipping, tapping through under 2 seconds).
- Whether they ask to play again.

### Post-game questions

The ten from the brief, word for word, then:

- "Tell me one story from the game."
- "Did you take an offer? Did you keep your word? Why?"
- "If you take the coins and vote no, what happens?" (comprehension)
- After S1 only: "Which finale did you prefer, the first or the second? Why?"

### Ratings (1 to 5, per tester, per condition)

Engagement, tension, agency, social interaction, surprise, mastery ("I'd play it differently next time"), replayability, comprehension. Ratings are one input; observed behavior and stories weigh more.

## 7. Success criteria

The prototype succeeds only if the experience improves, not only the mechanics.

### Must hold (otherwise the prototype failed or needs rework)

- **Comprehension:** at least 5 of 6 testers answer the "take the coins and vote no" question correctly in the flag-on condition (v22's target was 4 of 6 for the payment rule).
- **Length:** median single-episode finale time with the flag on at or under 4 minutes; no more than 2 of 6 testers call it too long.
- **No regression in clarity:** flag-on comprehension ratings not lower than flag-off for a majority of testers.

### Should improve (the hypothesis)

- **Tension:** at least 4 of 6 testers rate the flag-on finale higher on tension than flag-off.
- **Agency:** at least 4 of 6 name a specific finale decision as one that mattered (question "when did you feel most in control?").
- **Social:** in S3, at least one offer, promise or call between humans per finale, and talk about it without prompting.
- **Stories:** at least half of the "one story" answers after flag-on sessions involve another player's word or vote in the finale (offer, broken promise, call, deciding vote). Compare with flag-off sessions.
- **Temptation:** at least one tester breaks a promise, and not every tester who accepted an offer breaks it. If everyone breaks every promise, betrayal is the dominant strategy; if nobody ever accepts, offers are noise.
- **Replay:** at least half say they would play the finale again, with a reason that refers to doing something differently.

### Signals to report even when criteria pass

- Who felt bad about breaking a promise, and whether that felt like a good game feeling or an unpleasant one.
- Whether players read bots as characters after being offered money by them.
- Any confusion between "promise" (claim) and "vote".

## 8. Rollback strategy

- **Code:** everything sits behind `PLAY.L5.REACTIVE`, default `false`. With it off, engine paths and bot-only outputs are identical to `main` (test T-a, simulation T1).
- **Branch:** the prototype lives on its own branch and is not merged until the playtest is reviewed. Rolling back is not merging, or reverting the merge.
- **Rooms:** any engine change (a new parameter included) changes the rules hash, so the room server must be redeployed before a merged build can host rooms, as for every engine change (D-75). A rollback after merging also needs a redeploy.
- **Saved games:** saved games and room logs record the rules hash and refuse to continue under different rules, so a rollback cannot corrupt a saved game; it can only make an in-progress game unresumable.
- **Decision record:** whatever the outcome, add a DECISIONS.md entry with the playtest evidence, including a negative result.
