# V22 report: Episode 5 payment timing and one money baseline

Branch `v22` from `origin/main` at `fb39609`. Not merged. Decisions D-305 and D-306 in DECISIONS.md.

## 1. Payment timing (D-305)

**Before.** A human chose a payment together with the proposal (FAIR_2), before seeing anyone else's proposal. The engine held it in `humanPay` and paid it at LOBBY. Bots chose their payment at LOBBY, after every proposal and every vote promise (CLAIM) was public.

**Now.** Humans and bots choose at the same step.

- Engine (`src/engine/play/ep5.ts`):
  - LOBBY's deciders are every proposer, humans included, in seat order.
  - FAIR_2 takes the proposal only. A human decision that carries a payment is refused.
  - `humanPay` is gone.
  - A human with no proposal has no payment step, the same as a bot.
  - A human seat left to the timeout rule pays nothing, as before.
  - The near-miss replay reads the payment from the LOBBY plan.
- Screens (`src/ui/play/Episode5.tsx`): the two steps from v20 stay.
  - **Step 1 (FAIR_2)** is the change with its preview, "Propose this change" or "Keep the rules", and one line: "Next you see every change, then choose whether to pay for votes."
  - **Step 2 (LOBBY, new `PayScreen`)** shows your change, every other change on the ballot, and who said yes or no to yours. Then come the player chips, the amount chips and the payment rule; in a life, also the life line. The buttons are "Pay {name} {n}" and "Don't pay anyone".
  - "Back to the change" is gone. The proposal is sent before the other proposals are shown, so it cannot be reopened. Traced: `play.l5.prop.next` and `play.l5.prop.back` were removed. No test or script used them.
- Rooms run the same engine step, so solo and rooms behave the same. In a room every human who proposed decides at LOBBY at the same time.
- New room spec (`tests/e2e/multiplayer.spec.ts`, "V22 a Play room finale"): two people propose different changes. Each sees the other's change on the payment step, which fits 375 x 760. Ana pays Ben 20 on the screen and Ben pays nobody. Both devices then show Ana's payment and none from Ben.
- Copy, trimmed so the payment screen stays within 65 content words (A.8) with three other changes in a life:
  - "Choose a player:"
  - "They can still vote no and keep the coins, even if your change fails."
  - "In a life, the final rules act on these coins too."
  - "Other changes: {list}."

## 2. One baseline (D-306)

**Before:**

- The preview and the vote screen's "You" column were measured against the rules now. At those steps, these are the starting rules.
- The finale's money line was the round ledger's rules row, measured against no tax and no minimum.

**Now** every "what this does to your money" number in the finale is measured against **the starting rules** (the first vote's result), and each screen says so:

| Where | Number | Baseline on screen | What it includes |
|---|---|---|---|
| Proposal screen | "If it passes, you: {d}" and each other player | "Compared with the starting rules. Payments and calls not counted." | the rules only |
| Vote screen, "You" column | each change's effect on you | "\"You\": what the change does to your money, compared with the starting rules." The first row is "Start". | the rules only |
| Finale step | "Compared with the starting rules, the changes moved your money by {d}." | stated in the line | the rules only |
| Finale step | "Not counted in that: payments {p}, calls {c}." (if no change passed: "Your payments {p}, calls {c}.") | n/a | your payments in and out, your calls |
| What your choices did | "The changes the table passed, compared with the starting rules" | stated in the row | the rules only |
| What your choices did | "the starting rules, from the first vote." | against no rules | the rest of the rules row, so the rows still add up to the bank change |

- **Engine.** `finalize` now also computes everyone's money under the starting rules, with the same payments and calls. `ruleChange` is final minus starting, and the view exposes it.
  - In a single episode, payments and calls are added after the rules, so `ruleChange` is exactly the preview's number for the final rules. A unit test checks this at 2, 3 and 4 seats.
  - In a life, the coins land before the rules (D-216), so the number also includes the final rules acting on those coins. The payment screen says so.
- **Proposal screen.** "Now: {rules}." reads "Starting rules: {rules}."
- **Kept on another baseline.** The whole-bank rows in the result's closed Details section (life only) are not changed. They show how the final rules work: earnings since Episode 1 before any rules, then after. Their note now says that: "Each row: coins earned since Episode 1, before any rules, then with the final rules." [AUTORUN, review]

## 3. Simulations (G.2)

- **Cells:**
  - Episode 5 and whole lives
  - 2, 3 and 4 seats
  - Easy, Normal and Hard
- **Settings:** 400 games per cell, seeds `v15-confirm`, bots only, `skipCounterfactual`.
- **Before-grid:** `docs/sim-baselines/1aeb06b451cb1f03/`. The Episode 5 cells were run in this task on the unchanged engine; the life cells are the cached V16.1 grid.
- **After-grid:** `docs/sim-baselines/4537dc15105a5300/`.
- **Speed check:** an Episode 5 cell takes 1 to 3 s. A life cell takes 10 to 103 s.

**Result.** All 18 cells are identical to the before-grid line for line, apart from the rules and time lines.

- No E or F check newly fails.
- The one gate failure is E4b at 2 seats Easy in a life (18.8% ± 4.6, cap 10%). It failed before this run as well (D-273) and is unchanged.
- This is expected. Bots already paid at LOBBY, the timeout rule still pays nothing, and no random draw moved.

**Limit.** These sims are bots only, so they cannot measure what the change does for a human. They show that the bots' economy did not move. The human path is covered by unit tests and the room spec, not by a measurement of payoffs. Whether the later payment helps people pay better is a question for the human playtest (`docs/PLAYTEST_PLAN.md` has a new question).

## 4. Gate (A.4 and G.3)

| Check | Result |
|---|---|
| typecheck | pass |
| build (with rules hash check) | pass, `4537dc15105a5300` |
| unit tests | 44 files, 355 tests, all pass (one test, `tests/ui/v17.test.ts`, now allows the comma in the shortened payment rule; it still checks "still vote no" and "keep the coins, even if your change fails") |
| full local e2e (fit sweep at 360 x 760, desktop 1280 x 800 and 1920 x 1080, every other spec) | 63 passed, 47 skipped (the room specs, run below, and specs that run on one project only) |
| room specs on a local server (`wrangler dev`, port 8788) | 8 passed (the 7 earlier specs and the new finale spec) |
| life walkthrough, 4 seats, 360 x 760, seeds fit-a and v22-b | every screen 760 px high; the payment screen has 62 and 60 content words; the decision screen maximum is 63 (Episode 1's Peek) |
| Episode 5 walkthrough, 360 x 760, fit-a | every screen 760 px high; the payment screen has 49 content words |
| Scratch checks at 360 x 760 (Episode 5 and life, 2, 3 and 4 seats, two seeds) | every screen 760 px high; see below |

Scratch checks:

- Proposal screen with the preview open: 50 to 59 content words.
- Payment screen with and without the amount chips.
- Vote screen.
- Finale step.

New unit tests in `tests/ui/v22.test.ts`:

- A human pays at LOBBY, after FAIR_2, with every proposal and promise in the view (2, 3 and 4 seats).
- The finale's number equals the preview's number for the final rules (single episode, 2, 3 and 4 seats).
- A life's change is defined and is zero when the rules stayed.
- "What your choices did" still adds up, and its changes row equals `ruleChange` (single episode and life).

Updated tests:

- `tests/engine/play-ep5-v10.test.ts`: the payment is its own step, a payment sent with the proposal is refused, and no proposal means no payment step.
- `tests/ui/v15.test.ts`.

## Time per phase

| Phase | Time |
|---|---|
| Reading (RUNPLAN, the Episode 5 engine, screens and ledger) | about 20 min |
| Coding (engine, screens, copy, tests, room spec) | about 45 min |
| Tests (unit, e2e, walkthroughs, scratch fit checks, room specs, including the fix described below) | about 45 min |
| Simulations (before-grid for Episode 5, after-grid for Episode 5 and lives) | about 10 min |

The room spec first failed on the server's 5-messages-a-second limit. The test loop's own burst of messages had used up the allowance just before the clicks; the game was not at fault. The spec now waits 2.5 s before the clicks.

## Needs Amir

- [AUTORUN, review] The payment step shows who said yes or no to your change (the bots' public promises). That makes promises matter more to human payments. If you prefer the screen without it, remove the `data-pay-said` line.
- [AUTORUN, review] "Back to the change" is gone. Once the proposals are shown, a proposal cannot be changed (D-305).
- [AUTORUN, review] The whole-bank rows in Details keep the "before any rules" baseline as a mechanism, with a note (D-306).
- [AUTORUN, review] Sims cannot see the human change. Only a human playtest can show whether paying later helps people pay well.
- Still open from earlier: E4b at 2 seats Easy in a life (D-273), the free Bar (D-290), and the finale's human claim step (D-299).

Rules hash: `4537dc15105a5300`

Human validation: NOT DONE
