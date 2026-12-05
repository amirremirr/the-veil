# V21 report: Stage 5 of the redesign brief (shared systems and the whole flow)

Branch `v21` from `v20` at `4da5a3f`. Not merged. Source: `docs/REDESIGN_BRIEF.md` sections 10, 11, 13, 14, 16 (Stage 5) and 19, item 7. Decisions D-300 onward in DECISIONS.md. The human playtest plan is `docs/PLAYTEST_PLAN.md`.

## Removals

- **The free guess in solo games** (`GuessRow`, `src/ui/play/Table.tsx:127` `guessOpen`). It paid nothing (D-242) and influenced no decision; in a solo game its only payoff was "Your guess: right." at the end. It stays in games with two or more people, where "Only Ana guessed right." is something to talk about. Traced: `guessOpen` gates the row and the Episode 1 claim screen's title size; `guessResult` returns null when no guess was made, so the summary line goes away by itself; the session chip shows only when a guess was made; the engine keeps `SUBMIT_GUESSES` (rooms use it). No test or script reads the guess in solo play. D-301.
- **Copy:** `play.l2.tax.perHour` changed from "1 more hour: +{x}" to "+{x} an hour", and `play.l2.tax.how` and `play.l2.tax.hourHow` were shortened (D-303). No key removed.

No mechanic, screen or decision was removed.

## Plan (written before the code changed)

Every "current behaviour" line was checked in the code on `v20`.

### 10.1 Claims and calls

- **Current.** Each episode's claim screen asks "What do you tell the table?" with options for that episode (vote, hours, risk, training). The first time, a coach line says "Lying is allowed. The truth comes out at the end." and the call line says "Tap a bubble to call a lie: right +{win}, wrong -{n}." (`src/ui/play/Call.tsx:57`). The rules card says "Say things about yourself (lies allowed). Tap a bubble to call out a lie." Nothing says in one place what can check a claim, that the stake can be 5 to 20 coins, that a wrong call pays the claimant, or that a lie lowers your record even when nobody called it.
- **Engine, checked.** A call stakes S, N or L (`PLAY.CALL_STAKES`, confidence stakes on). A caught lie pays the caller the stake times `CALL_PAYOUT / CALL_STAKE` (2), from the liar; a true claim costs the caller the stake, paid to the claimant (`settleCalls`, `src/engine/play/calls.ts:44`). Every claim is stamped TRUE or LIE at the end of the episode and feeds the public record (`checkClaims`, `src/engine/play/claims.ts:196`); bots weigh a claim by the speaker's record (`CLAIM_WEIGHT`), earlier episodes at half weight in a life (D-273). A lie nobody calls keeps whatever it won; there is no fine at the reveal.
- **Reputation review.** The record is not in the score (`play.goal.record`). It lowers the weight of your later claims, so lying has a cost only if you need to be believed later; a lie that is never called pays, and a true claim that is called pays the claimant. Both "a lie should sometimes benefit" and "the truth should sometimes benefit" hold already. No rule change.
- **Change.** A screen before your first claim of the game, "How claims work": what a claim says in this episode, what can check it, that lying is allowed and others trust a good record, what a call stakes and pays (numbers from the settings), that every claim is checked at the end and a lie lowers your record whether or not it was called, and, in a life before Episode 3, that bots start calling in Episode 3 (D-264). In a life, each later episode's first claim gets a short version: what a claim says here, what can check it, and that calls and the record work as before.

### 10.2 Predictions and polls

- **Current.** One optional free guess per episode on a decision screen (`GuessRow`); it pays nothing (D-242). The audience poll is the bots' average belief about each player (`ep2.ts` poll, `level3.ts` beliefs), shown on Normal and Easy and never on Hard (D-164); it is a belief, not the answer.
- **Evaluation (brief 10.2's five questions).** The guess creates no tension, changes no decision, rewards nothing, reveals nothing during play. In a room it gives the end a shared moment ("Only Ana guessed right."). The audience poll changes decisions (whom to call, whom to bar) and is often wrong; it stays.
- **Change.** The guess goes from solo games and stays in rooms (Removals).

### 10.3 Challenges and Second Chance

- **Current.** Optional challenges are offered when the game starts and "never change your score" (`play.challenge.how`); the Second Chance (`SECOND_CHANCE_COINS`, 180, `ep4.ts:514`) is given before Episode 4 to whoever is last on score, and since Stage 1 the "How you win" card says so before it happens (`play.goal.second`). Its size was tuned (D-216) so it moves last place without erasing a lead.
- **Change.** None: rules, eligibility and scoring are on screen before they matter. [AUTORUN, review]

### 10.4 Chat

- **Current.** Chat is on in rooms with two or more people, only on decision screens, 3 lines a round (`PLAY.CHAT`, D-265). A line that fails keeps its draft and the sheet open until the server confirms it (`src/ui/play/Chat.tsx:132`), and the failure says why (`Chat.tsx:182`: no connection, no answer, rate, chat off, not now, no lines left, empty, too long). Every decision can be made without chat. The room specs cover sending and the disconnect path.
- **Change.** None. Already meets 10.4, with evidence above.

### 10.5 Reveals and receipts

- **Current.** At the end of a life: the Receipts reel (everyone's uncalled and caught lies, calls, and Episode 5 betrayals, `receipts`, `src/ui/play/LifeEnd.tsx:64`), then "You played like", then the result card. Each episode's summary has a knew / said / did grid for every player and what happened (`tableFacts`, `src/engine/play/table.ts:156`, stored in `levelResults`). Nothing brings your own five episodes together.
- **Change.** A screen after the Receipts, "Your life, episode by episode": for each episode, your bank change, what happened at the table, and what you knew, said and did, from the stored summary facts and the public bank history. No new facts are revealed: each was public at that episode's summary.

### 11 and 13: the whole flow, and what to simplify

Audit of every recurring interaction (the episode screens were reviewed in Stages 2 to 4):

| Interaction | Purpose | Decision? | Keep? |
|---|---|---|---|
| Rules card at each episode start | situation and objective | no | keep: one screen, three lines |
| "My cards" beat | private information | no | keep: the only place your hidden cards are explained |
| Event card | a change this round | no | keep: one screen, only when an event is drawn |
| Claim | the social signal | yes | keep; now explained once (D-300) |
| Call chips | punish a lie | yes, optional | keep |
| Free guess | none in solo | optional, no stakes | solo: removed (D-301); rooms: keep |
| Episode 5 payment | influence a vote | yes, optional | keep; now its own step (D-297) |
| Round result ("What your choices did") | consequence | no | keep: adds up to the bank change |
| Episode summary grid | revelation | no | keep |
| Optional challenge | a personal goal | yes, once | keep (10.3) |
| Receipts, "Your life", "You played like", result card | revelation and replay | no | keep; "Your life" added |

Repeated confirmations: none found. Each "Next" in the flow moves to a new piece of information. One screen over a copy limit was found: Episode 2's tax screen had 72 content words after Stage 2's tile lines (A.8: a move screen at most 65). Trimmed to 61 (D-303).

### 14: humans and bots

| Area | Human | Bot | Justified? |
|---|---|---|---|
| Claims, Episodes 1 to 4 | yes | yes | same |
| Claims, Episode 5 | no | YES or NO on each change | yes, D-233, D-299: a human claim step would change payoffs; the bots' promises make the vote social and can be called |
| Calls | from Episode 1 | single episode: always; life: from Episode 3 | yes, D-264 (moving bots to Episode 1 broke E2); now said on the claims screen and on Episode 3's card (D-272) |
| Give | off | on, as part of each bot's values | yes, D-227 (`HUMAN_GIVE`, `rules.ts:68`) |
| Voting | the same rules | the same rules | same; Episode 5 humans vote on every change at once, bots one by one (presentation, same outcome rule) |
| Information | own cards, public facts | own cards, public facts, and beliefs built from them | same information; no bot reads a hidden card |
| Timing, Episode 5 payment | chosen with the proposal, before seeing others' proposals | chosen at LOBBY, after every proposal and claim (`ep5.ts:356`, `ep5.ts:478`) | not documented as intended. Needs Amir: moving the human's payment after the proposals is an engine change |
| Rewards and penalties | the same | the same | same |
| Timeouts (rooms) | a missed decision is played by the AUTO rule | n/a | yes, D-111 |

### Economics

No rule or payoff changes are planned. If the rules hash stays `1aeb06b451cb1f03`, the cached grid stands for before and after.

## Results

- **10.1 (D-300).** "How claims work" before the first claim of a game (Episode 1 round 1, Episode 2 after the hours, Episode 3 after the launch, Episode 4 before your first claim as a worker); the short version in a life's Episodes 2 to 4. Example (life, Episode 1): "Anyone can call a claim, staking 5 to 20 coins. A caught lie pays the caller 2 times the stake, from the liar. A wrong call pays the stake to the claimant."
- **10.2 (D-301).** The free guess is off in solo games, on in rooms.
- **10.3, 10.4.** No change; evidence above.
- **10.5 (D-302).** "Your life, episode by episode" after the Receipts (example, 4 seats, fit-a: "Episode 3: bank −49. The table chose Half cover for all. Knew: High, Calm. Said: Low (lie). Did: Cover 1.").
- **11, 13 (D-303).** The tax screen trimmed to 61 content words; the audit above.
- **14 (D-304).** The table above; one undocumented asymmetry recorded for Amir.

New unit tests: `tests/ui/v21.test.ts` (the claims screen's numbers against the call settings; the guess closed on every screen of a solo game; "Your life" has one row per episode with summary facts and bank changes that add up to the final bank).

## Economics

No file under `src/engine` or `src/shared/flow.ts` changed. `npm run build` reports `rules hash 1aeb06b451cb1f03 is current`; the cached grid in `docs/sim-baselines/1aeb06b451cb1f03/` is before and after. No E or F check can change. E4b at 2 seats Easy in a life was failing before this run (D-273) and is unchanged.

## Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `1aeb06b451cb1f03` |
| unit tests | 43 files, 346 tests, all pass |
| fit sweep at 360 x 760 | 30 passed |
| rest of the local e2e | 33 passed, 17 skipped (room specs, below) |
| room specs on a local server | 7 passed |
| life walkthrough at 360 x 760 (fit-a) | every screen 760 px high; decision screens within A.8 after the tax screen trim (largest move screen 63 content words, Episode 1's Peek) |
| "How claims work" (life Episode 1, Episodes 2 and 4) and "Your life" (2 and 4 seats) at 360 x 760, scratch Playwright checks | every screen 760 px high |

## Time per phase

Plan (reading claims, calls, guesses, chat, receipts and the human and bot paths): about 25 min. Code: about 20 min. Unit tests and build: about 5 min. e2e, walkthrough and fit checks: about 25 min. Room specs: 3 min. Report and playtest plan: about 10 min.

## Needs Amir

- [AUTORUN, review] Episode 5 payment timing (D-304): a human pays with the proposal, before seeing the others' proposals; bots pay after every proposal and claim. Options: leave it; let humans pay after the proposals (an engine step, changes payoffs and the E checks); or say it on the payment step.
- [AUTORUN, review] The free guess is gone from solo games (D-301). If you want it back, revert `guessOpen`'s first line.
- [AUTORUN, review] "How claims work" is about 80 words. A human test should show whether players read it (see the playtest plan).
- [AUTORUN, review] Earlier items still open: the Bar is free (D-290), E4b (D-273), the finale's human claim step (D-299).

Rules hash: `1aeb06b451cb1f03`

Human validation: NOT DONE
