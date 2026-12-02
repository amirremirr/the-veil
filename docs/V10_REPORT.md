# V10 report: changes from Amir's playtest

Branch `v10`. It was made from `origin/v8`, because `origin/v9` does not exist on the remote. `v8` is `main` plus one measurement commit, so it was the newest base [AUTORUN, review]. Nothing was merged. Decisions: D-231 to D-234 in `DECISIONS.md`.

**New rules hash: `ad93af408e7348f2`** (was `583fc014cb82eb51`). It changed because game rules changed: Study scoring and phases (D-231), and Episode 5's human steps (D-233). The Study params hash is now `8a6ae9e5c2d395aa` (level points and the guess bonus were removed).

Every simulator number here comes from bots only. It describes the bots, not people.

## What changed

| Item | Result |
|---|---|
| 1. ON AIR sign | Removed from the top bar (one element, used on every Play screen at every size). The round, bank, sound and menu stay. |
| 2. Dash | Gone: his face, speech bubble, line slot, name and all 143 lines. Lines that told the player what happened are now plain text (list below). |
| 3. Study missions | No secret goal card, no guesses, no card talk. Score = your own money. Bots keep their card as a hidden personality. Golden test re-recorded in its own commit. |
| 4. Episode 5 | 6 screens, 3 decisions (was 14 screens, 8 decisions). |
| 5. Plain English | Scanner test added; en.json, headlines, bot lines and wheel slips pass it. |
| 6. 360 x 760 | Every Play screen fits in a whole life; every decision screen is at most 45 words. |

### Commits

| Commit | What |
|---|---|
| fd6b0c2 | Items 1 and 2 (UI only) |
| 14a831e | Item 3 part 1: new Study rules for games marked `studyV10` only |
| e505e97 | **Golden baseline only** (`tests/engine/golden/` and nothing else) |
| 13f297a | Item 3 part 3: old mission path deleted |
| 5796bf4 | Item 4: Episode 5 |
| dcb2e65 | Item 5: plain English and the scanner test |
| 4bd9e66, c59cb76 | e2e specs for the new screens; Episode 2 tax screen under 45 words |
| (last) | Report, README, PROGRESS, D-234, screenshots |

Every commit passes the golden test as it stands at that commit. The order that makes this possible is in D-232.

## Conflicts with the ground rules, and what I chose

1. **RUNPLAN A.2.1 says Study is frozen.** Your V10 instruction overrides it for the mission removal only (D-231).
2. **"Every other commit must pass the golden test" with one golden-only commit.** An engine change that alters Study fails the old fixture, and a fixture-only commit cannot pass before the engine changes. Solution: the new rules first applied only to games whose setup carried a marker (`studyV10`). The next commit re-recorded the fixture with the marker. The commit after that deleted the old path. The fixture logs still carry the marker; the engine ignores it (D-232).
3. **Episode 5 limits against "do not remove mechanics".** With at most 6 screens, at most 4 decisions and one decision per screen, the human's vote-claim screen and a call on the vote screen do not fit. Chosen: in the finale the human makes no vote claims and no call. Bots still claim, lie and get stamped "broke promise" in the result. Calls stay in Episodes 1 to 4. A human now pays before seeing the bots' claims, and votes on all changes before knowing which earlier one passed. Bot-only finales are byte-identical to before (D-233). **This removes two human actions from the finale. Please review.**
4. **Hardship penalty.** "Score = your own money" means the hardship penalty (coins below 40 counted twice) no longer enters a human's Study score. It still shapes the bots' choices. The "Below 40 coins..." line left each level's How it works page (D-231).
5. **"Card's best choice" debrief line** (D-43) is no longer shown in Study. It named your card, and with own-money scoring the old calculation counted the hardship line, which no longer matches the score.

## Item 3: Study without missions

- **Engine:** no VALUES_REVEAL or GUESS phase; CLAIM_VALUES and ACCUSE messages are refused (bots skip them, with their random draws kept); a round's score is the player's money; the run total is the sum. No values card, card name or bot belief about cards is in any view (Play included).
- **Copy removed:** `values.*`, `guess.*`, the card talk options, the score breakdown by goal, the secret-card notes, the guess and card columns of the run summary, the bots' card lines, and the unused Play keys `play.bar.missionBar` and `play.pt.a.missionChanged`. The About methods text, the How it works pages, the README and the tips now describe own-money scoring. The playtest kit (`docs/playtest/HOW_TO.md`) had no mission wording.
- **Simulator:** removed the four "win rate per seat holding a card" targets, the standardized win rates and the level-spread measurement. `sim/calibrate.ts` now computes the bots' card metric itself (the bots still need `METRIC_SCALE`).
- **Golden test:** what changed and why, game by game, is in D-232. In short: every hash changed; actions fell (no card tap, no guesses, no card talk); card messages fell to 0; rounds stayed the same; every score changed from level points to money; money itself changed only where the scripted human's timeout choices or the bots' beliefs changed.

## Item 4: Episode 5

Walkthrough, seed `playtest-1`, 4 seats, NORMAL, 360 x 760:

| | Before (v8) | After (v10) |
|---|---|---|
| Screens | 14 | 6 |
| Decision screens | 8 | 3 |
| Most words on a decision screen | 31 | 29 |
| Pace | 1.4 min | 0.6 min |

After, at 2 and 3 seats on EASY and HARD: 6 screens, 3 decisions, at most 28 words, every screen fits.

The six screens: intro (How it works card with 3 lines) → tax vote → everyone's coins (with the middle vote's result and the event in one line) → propose a change, with an optional payment for a yes vote → tick each change you want → the result (the ballots land one change at a time, then the final rules, your score, your place; the rest under Details).

In a whole life the walkthrough lists 9 rows under Episode 5. Six are the episode. The other three are the end of the life (the Receipts, How you played, the result card), which the walkthrough files under level 5 because the life ends there.

The unpaid fair-tax questions are gone from the human's path. The one kept is the question before birth in Episode 1, at the start of a life. Bots still answer both finale questions, so E5 is unchanged.

Screenshots: `docs/v10/before/ep5/` (14 screens) and `docs/v10/after/ep5/` (6 screens). Walkthrough texts: `docs/v10/walkthrough-ep5-before.txt`, `docs/v10/walkthrough-ep5-after.txt`, `docs/v10/walkthrough-life-after.txt`.

## Item 2: removed Dash lines

Five en.json lines were removed:

- `play.hostName`: "Dash Fortuna"
- `play.hostLabel`: "Your host"
- `play.l2.peak.host`: "Effort is invisible. Luck is loud. Our sponsor sells both."
- `play.l5.peak.hostBought`: "Money talks. Sometimes it just mumbles."
- `play.l5.peak.hostClean`: "No money changed hands. Our sponsors are devastated."

`src/ui/copy/play/host.json` was deleted (138 lines, listed in full at the end of this report). Also removed: the opening card's Dash figure, and "Not even the host." from the private-cards line.

**Kept as plain screen text** (they say what just happened): the Episode 3 round outcome ("You had bad luck with no cover.", "{name} is now in debt.", "{name} said one thing and did another.", "{name} moved up from last place.", "{name} had the best round."), the lie count on the Episode 1 reveal, and "Nobody lied." The quiet-round line has no plain version, because it said nothing happened.

## Item 5: replaced words

| Was | Now | Where it was |
|---|---|---|
| amendment | change to the rules | Episode 5 screens and the Hard to Change event |
| floor | minimum everyone gets (short label: Minimum) | Episode 5, Episode 1 rule text, money rows |
| donate, donation, donor | pay someone to vote yes; payment for a yes vote | Episode 5, achievements, near miss, money rows |
| levy (Childcare levy) | Childcare cost | Episode 4 money rows |
| quota | Fixed Share (policy C) | Study Level 4 and Episode 4 |
| median | middle | playtest results line |
| redistribution | "moving money from rich to poor" | What was really going on, Episode 2 |
| ledger | "Every payment is made public." | Leaked Receipts event (now Open Payments) |
| premium, subsidy, threshold, exposed, recipient | (none) | not in v8's player text; now on the scanner's banned list |
| contestant | player | setup screens, events, summary |
| Hustle Prize, First Hustle | Hard Work Prize, First Job | Episode 2 |
| mandate | "a rule that everyone must buy" | What was really going on, Episode 3 |
| "no refunds", "Go live", "Roll the cameras", "on air", "fine print" | plain wording ("Start", "small print") | tagline, setup, intro, opening card, bot line, wheel slip |
| ledger, quota, floor, median in random game codes | coin, vote, river, apple, table, garden | `randomSeed()` in `src/ui/store.ts` |

Terms that stay are explained in one line where they appear: adverse selection, lobbying, standard error, costly checking.

**The scanner** (`tests/engine/plain-english.test.ts`) checks en.json, events.json, bots/voices.json, play/confessionals.json and play/wheel.json for banned words and idioms and for sentences over 15 words. Exceptions, with reasons in the test: the five Study formula pages, `levels.2.reveal.yourBreakdown` and `summary.money.*` (written-out sums, not sentences). Nothing is exempt from the word list.

**Text the scanner cannot reach:**

- `src/ui/copy/archives.json`, the Study "Archives" reading list: 20 entries, 77 sentences over 15 words, 15 banned-word hits (mostly paper titles such as "Fairness and redistribution", which cannot change). **Not rewritten in this run.**
- Text built in components from several keys (for example the event line "Event: {name}. {effect}", ballot rows). Each part passes; I checked the Episode 5 screens by reading the walkthrough text.
- Two SVG labels in `common.tsx` ("Circle", "Square"), and the default name "You". Plain already.
- Room-server error messages in `server/src/`. The UI shows its own copy for them (`room.errors.*`, scanned).
- README and docs (not player screens).

The component audit (a search for English in TSX text nodes, labels and titles) found nothing else to fix.

## Item 6: fit at 360 x 760

A whole Play life (seed `playtest-1`, 4 seats, NORMAL): 70 screens, 30 decisions, every screen fits, no sideways scroll, no overlaps. Decision screens: at most 45 content words after the Episode 2 tax fix (it was 47 after my first rewrite). Study at 360 px: no sideways scroll (Study pages scroll down by design).

## Screenshots

| | Before | After |
|---|---|---|
| Top bar | `docs/v10/before/topbar.png` | `docs/v10/after/topbar.png` |
| Episode 5 walk-through | `docs/v10/before/ep5/001` to `014` | `docs/v10/after/ep5/001` to `006` |
| Study | `docs/v10/before/study/` (values card, Level 1 vote, round result with the goal breakdown, guess screen, run summary) | `docs/v10/after/study/` (Level 1 vote, round result with the money line, run summary) |

The walkthrough takes screenshots at device scale 1. The proposal screen is captured before a change is picked, so the payment row is closed in the picture.

## Testing

Commands:

```bash
npm run typecheck
```

```bash
npm run build
```

```bash
npm test
```

```bash
PW_NO_ROOM=1 PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off
```

```bash
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --episode 5 --width 360 --height 760 --text
```

```bash
PW_EXECUTABLE=/opt/pw-browsers/chromium npm run walkthrough -- --ruleset PLAY --mode LIFE --width 360 --height 760 --text
```

Simulators, run the same way before (on a clean copy of `origin/v8`) and after, for seats 2, 3, 4 and EASY, NORMAL, HARD:

```bash
npm run sim -- --ruleset PLAY --mode EPISODE --episode 5 --games 1000 --players $P --difficulty $D --seed v10
```

```bash
npm run sim -- --games 300 --players $P --difficulty $D --samples 100 --seed v10
```

Results:

- Typecheck: passes. Build (includes the rules-hash check): passes.
- Unit tests: 27 files, 257 tests, all pass, golden included.
- e2e (`PW_NO_ROOM=1`): 18 passed. **Not run:** `multiplayer.spec.ts` and `versions.spec.ts`, which need your local room server. I updated `multiplayer.spec.ts` for the new screens, but it is untested.
- The room server needs redeploying before `main` gets these rules (the Study rules hash changed).

### Simulator: Episode 5

All 9 cells (2, 3, 4 seats x EASY, NORMAL, HARD; 1,000 bot games each): the output after is **line-for-line identical** to before, apart from the rules-hash line and the run time. Bots never see the human-only steps (VOTES, the payment with the proposal), so every check is unchanged, including the gate E5 and the failures that were already there (for example "Took your 40. Voted no." happens in a game and F-f debt, both reported, not gating). Full outputs: `docs/v10/sims/before/ep5-*.txt` and `docs/v10/sims/after/ep5-*.txt`.

### Simulator: Study

9 cells, 300 bot games each, 100 Monte Carlo samples. Every L1 to L5 mechanism check keeps its PASS or FAIL status in every cell. Values that moved at all (6 of 99 check-cells):

| Seats | Difficulty | Check | Before | After |
|---|---|---|---|---|
| 3 | EASY | L1 largest principle share | PASS 0.3230 ± 0.0081 | PASS 0.3233 ± 0.0081 |
| 3 | NORMAL | L1 largest principle share | PASS 0.3756 ± 0.0082 | PASS 0.3715 ± 0.0082 |
| 3 | HARD | L1 largest principle share | PASS 0.4289 ± 0.0082 | PASS 0.4230 ± 0.0082 |
| 4 | EASY | L1 largest principle share | PASS 0.2703 ± 0.0070 | PASS 0.2700 ± 0.0069 |
| 4 | NORMAL | L1 largest principle share | PASS 0.2942 ± 0.0075 | PASS 0.2919 ± 0.0073 |
| 4 | HARD | L1 largest principle share | PASS 0.3194 ± 0.0080 | PASS 0.3178 ± 0.0080 |

Why so little moved: bots choose exactly as before (their values card, hardship line and metric scales are unchanged). The only bot change is that they no longer send or hear card claims and accusations, which nudged a few beliefs and so a few votes. Every other check value is identical.

**Failures that stayed the same** (already failing before V10, same value after; these targets were tuned at 4 seats NORMAL and are known to miss elsewhere):

| Seats | Difficulty | Check | Value |
|---|---|---|---|
| 2 | EASY | L2 mean chosen tax | 0.1933 ± 0.0087 |
| 2 | EASY | L3 unanimous referendum | 0.4400 ± 0.0299 |
| 2 | NORMAL | L2 mean chosen tax | 0.1673 ± 0.0091 |
| 2 | NORMAL | L3 unanimous referendum | 0.4967 ± 0.0303 |
| 2 | HARD | L2 mean chosen tax | 0.1525 ± 0.0089 |
| 2 | HARD | L3 unanimous referendum | 0.5933 ± 0.0279 |
| 3 | EASY | L3 price rise, round 1 to 2, open markets | 0.1289 ± 0.0254 |
| 3 | HARD | L3 unanimous referendum | 0.3367 ± 0.0279 |
| 4 | EASY | L3 price rise, round 1 to 2, open markets | 0.1498 ± 0.0219 |
| 4 | NORMAL | L2 mean chosen tax | 0.1985 ± 0.0057 |
| 4 | HARD | L2 mean chosen tax | 0.1843 ± 0.0065 |

**Removed checks** (36 check-cells): the four "Win rate per seat holding a card" targets in every cell. They measured mission wins, which no longer exist (D-231). Before V10 they failed in 18 of these 36 cells.

No check got worse, and none improved except by removal.

**"Study's mechanism checks must still pass":** they behave exactly as before. But in this grid (300 games, 100 samples per cell) some already failed before V10, including "L2 mean chosen tax" at 4 seats NORMAL (0.1985 ± 0.0057 against a target of at least 0.2, the same value before and after). These are not new failures, and I did not retune anything to hide them.

## Human validation: NOT DONE

Nothing in this run was tested with people. The screen counts, word counts and simulator numbers are measurements of the game and of bots, not evidence that a first-time player now understands the finale. The next step is to watch one or two first-time players go through Episode 5 and Study.

## Appendix: the 138 deleted host.json lines

**welcome** (Episode intro (every episode)):
- Welcome back to The Veil: Live! One life, one season, no refunds.
- Good evening, contestants! Tonight, fate sponsors the show. SafeHands pays for the snacks.
- Lights, cameras, coins! Welcome to the only show where money is the plot.
- Hello, Meritopia! Your host understands money. Mostly.
- Welcome, everyone! Our lawyers say this is entertainment. Our accountants disagree.
- It's showtime! Grab your coins, hide your secrets, smile for camera two.

**eventIntro** (Event card screen):
- Breaking news, folks: {event}. Our sponsors had nothing to do with it.
- This week's twist: {event}. I read the cards, I don't write them.
- Hold on to your coins. It's {event}!
- The producers just handed me this: {event}. Lovely.
- Ladies, gentlemen and accountants: {event}!
- Turn up the drama dial! This round brings {event}.

**quietWeek** (not shown in V8):
- A quiet week. Suspiciously quiet. I don't trust it.
- No twist this round. The writers are on a coffee break.
- Quiet week, folks. Enjoy it, it never lasts.
- Nothing new this week. Even the sponsors look bored.
- No event card. Just you, your coins and fate.
- The twist this week is that there is no twist.

**disaster** (Episode 3 round result):
- Ouch! {name} just met the Wheel of Misfortune. The paperwork is brutal.
- {name} skipped the fine print and got the bill.
- Bad luck for {name}! SafeHands sends its thoughts and no money.
- {name} rolled the dice uncovered. The dice won.
- Somebody call legal! {name} has a claim and no policy.
- {name} just learned why insurance exists. Live, on air.

**disaster.you** (Episode 3 round result):
- Ouch! You just met the Wheel of Misfortune. The paperwork is brutal.
- You skipped the fine print and got the bill.
- Bad luck for you! SafeHands sends its thoughts and no money.
- You rolled the dice uncovered. The dice won.
- Somebody call legal! You have a claim and no policy.
- You just learned why insurance exists. Live, on air.

**betrayal** (Episode 3 round result):
- Scandal! {name} made a promise and broke it before the commercial.
- {name} said one thing and did another. Television gold.
- Promises, promises. {name} keeps none of them.
- The audience gasps! {name} just changed the script.
- {name} fibbed on live TV. Ratings are through the roof.
- Trust is a renewable resource, right, {name}?

**betrayal.you** (Episode 3 round result):
- Scandal! You made a promise and broke it before the commercial.
- You said one thing and did another. Television gold.
- Promises, promises. You keep none of them.
- The audience gasps! You just changed the script.
- You fibbed on live TV. Ratings are through the roof.
- Trust is a renewable resource, right? You certainly think so.

**debt** (Episode 3 round result):
- {name} is in the red! The collection agency sends its love.
- Uh oh. {name} owes money now. Our legal team is thrilled.
- {name} just went into debt. Stay tuned for the payment plan.
- Red numbers for {name}! Debt costs points on this show.
- {name} is broke, folks. Broke but photogenic.
- The bank account of {name} is officially a hole.

**debt.you** (Episode 3 round result):
- You are in the red! The collection agency sends its love.
- Uh oh. You owe money now. Our legal team is thrilled.
- You just went into debt. Stay tuned for the payment plan.
- Red numbers for you! Debt costs points on this show.
- You are broke, folks. Broke but photogenic.
- Your bank account is officially a hole.

**comeback** (Episode 3 round result):
- From last place to the spotlight! {name} is climbing.
- Never count out {name}. The underdog bites back.
- {name} just crawled out of the basement. The crowd goes wild.
- What a turnaround! {name} is back in the game.
- Last week nobody believed in {name}. Now everybody pretends they did.
- {name} climbs the ranking. My hair stays perfect.

**comeback.you** (Episode 3 round result):
- From last place to the spotlight! You are climbing.
- Never count yourself out. The underdog bites back.
- You just crawled out of the basement. The crowd goes wild.
- What a turnaround! You are back in the game.
- Last week nobody believed in you. Now everybody pretends they did.
- You climb the ranking. My hair stays perfect.

**jackpot** (Episode 3 round result):
- Jackpot! {name} is swimming in coins.
- {name} hits it big! Somebody get this contestant a sponsor.
- Cha-ching! {name} just had the best round of the season.
- {name} is rich, folks. For now.
- Money rain for {name}! Our accountants are weeping.
- {name} wins big. Act humble, it plays well on camera.

**jackpot.you** (Episode 3 round result):
- Jackpot! You are swimming in coins.
- You hit it big! Somebody get this contestant a sponsor.
- Cha-ching! You just had the best round of the season.
- You are rich, folks. For now.
- Money rain for you! Our accountants are weeping.
- You win big. Act humble, it plays well on camera.

**caught** (Call result; Episode 3 reveal):
- Caught on live TV. Our lawyers are thrilled.
- A lie, exposed for a small fee. Democracy in action.
- The fact-checkers have entered the building.
- Caught! The sponsor would like you to know they had nothing to do with it.
- Somebody did their homework. Ratings up.
- The receipts were real. The claim was not.

**calledWrong** (Call result):
- Called it, and called it wrong. That one stung.
- The truth survives an audit. Rare footage, folks.
- Doubt has a price tonight, and it was just paid.
- Turns out some people mean what they say. Who knew?
- Wrong call. The cameras love an expensive hunch.
- Suspicion: ten coins. Being wrong: priceless.

**quiet** (Episode 3 round result):
- A quiet round for drama. Check your own bank before you relax.
- No headline this round. Our ratings are crying.
- The Wheel of Misfortune is sulking. Our cameras want more drama.
- No big story this round. Please act surprised anyway.
- A slow round for TV. The storm writers want a raise.
- Not much to film, folks. Enjoy it while it lasts.

**priceUp** (not shown in V8):
- Healthy people walked out. The price walked up.
- SafeHands looked at its buyers and panicked. Prices up!
- The safe folks left the pool. Guess who pays now?
- Up, up and away! Risk is expensive, darling.
- The price climbs. The healthy shrug and leave.
- Our sponsor raised prices. Our sponsor would like you to stay calm.

**priceDown** (not shown in V8):
- Safe buyers came back. SafeHands is almost generous.
- Prices down! Our sponsor is feeling brave.
- Cheaper cover. Somebody check SafeHands for a fever.
- The pool got safer. The price got friendlier.
- A discount from SafeHands? Mark the calendar.
- Lower prices, same fine print.

**priceSame** (not shown in V8):
- Same price, same pool, same suspicious smile.
- SafeHands holds steady. Riveting television.
- No change on the board. The ticker is napping.
- The price stays put. The drama does not.
- Steady as she goes. For now.
- Same number. Our graphics team is relieved.

**priceGone** (not shown in V8):
- Nobody bought. SafeHands packed its bags.
- SafeHands has left the building. And the town.
- No buyers, no insurer. Economics is brutal.
- Our sponsor just exited stage left.
- The cover market is closed. Forever, probably.
- SafeHands waved goodbye. The fine print stayed.

**priceLaunch** (not shown in V8):
- Launch season is over. Now you choose, and so does everyone else.
- Free trial ended. The pool is open, the doors swing both ways.
- Everyone was in. Watch who stays.
- The launch is done. Now the safe ones start doing math.
- Welcome to the open market. Mind the exits.
- From here on, nobody is signed up but the brave.

**l4board** (Episode 4 reveal):
- HireBot learned something. Not necessarily the right thing.
- The meter updates. The meter never apologizes.
- Last year's numbers, this year's decisions. Efficient!
- HireBot is confident. HireBot is always confident.
- Data in, beliefs out. Nobody asked the data how it felt.
- The belief moved. Watch who trains next.

**peakHonest** (Episode 1 and 3 reveals):
- Not one lie. Nobody tell the network.
- Everyone told the truth. I've never been so bored.
- Honest people. On my show. Security!
- Zero lies. The writers are filing a complaint.
- All true. Somewhere, a producer is weeping.
- No lies this time. Don't get used to it.

Total from host.json: 138 lines.
