> **Status (Dec 2026): Amir approved building this brief in full, in its five stages, one branch per stage (v17 to v21, stacked). Each stage plans briefly, then implements without stopping. Sections A and G of docs/RUNPLAN.md always apply, and the run prompt's stop rules win. Amir allows more screens and a longer game (up to about three times the current length) when that makes the game clearer; the word limit on each screen stays. Where this brief conflicts with an earlier DECISIONS entry, the change is allowed but must name the entry and give the reason.**

# THE VEIL — FULL GAMEPLAY EXPERIENCE REDESIGN & IMPLEMENTATION

## 1. Your mission

You are working on The Veil, an economics-based social strategy game.

Your task is to improve the complete player experience across all five episodes, not merely polish the interface or add more features.

We have identified a fundamental problem: the game contains several interesting economic and social mechanics, but they do not consistently combine into a coherent, enjoyable game.

The experience currently risks feeling like five separate economic exercises connected by a common visual theme.

We want to turn it into one coherent game in which the player navigates a changing society, makes consequential decisions, reads other players, sometimes deceives them, and experiences the consequences of their actions.

**Your objective is to make The Veil feel like an actual game first, while preserving its economic depth and educational value.**

This is a substantial gameplay redesign and implementation task.

Do not treat this as a request to add features indiscriminately. You should be prepared to simplify, restructure, rewrite, or remove existing elements when they do not contribute to the intended experience.

---

# 2. The central game identity

The player should experience the following:

"You are trying to build a successful life in a society where luck, incentives, other people's beliefs, and the rules themselves shape your opportunities. You must make decisions, read people, sometimes deceive them, and live with the consequences."

The five episodes should represent stages of one connected journey:

1. **Born:** You help establish the rules before discovering your position.
2. **First Job:** You try to earn money, while others judge your effort based on incomplete information.
3. **Bad Luck Season:** You navigate risk, insurance, trust, and collective decisions.
4. **The Hiring Round:** You experience both sides of a hiring system and confront how institutions can create unequal opportunities.
5. **Grand Finale:** After experiencing the society, you attempt to change its rules through proposals, voting, and political influence.

These episodes should feel like an evolving life, not five unrelated minigames.

The player should understand why each episode follows the previous one.

## Core design pillars

Every significant mechanic should support at least one of these pillars:

1. **Agency:** Players should feel their decisions matter.
2. **Uncertainty:** Players should have incomplete information, but not feel that outcomes are arbitrary.
3. **Social interaction:** Other players should influence decisions and create meaningful strategic situations.
4. **Consequences:** Decisions should have understandable effects on money, opportunities, reputation, and future situations.
5. **Discovery:** Players should learn something through experiencing the mechanics.
6. **Mastery:** Players should be able to improve their strategy after learning how the game works.
7. **Narrative continuity:** The episodes should feel like parts of one life.

Avoid adding complexity unless it strengthens one of these pillars.

---

# 3. First phase: inspect the current implementation

Before changing code, inspect the current repository and establish the actual implementation.

Relevant areas include, but are not limited to:

- `src/ui/play/`
- `src/engine/play/`
- `src/ui/copy/en.json`
- `src/shared/`
- Game state, scoring, persistence, and multiplayer logic.
- Existing tests.
- `docs/PLAY_V2_SPEC.md`
- Other current game-design and implementation documents.

The previous audit identified the following files as particularly relevant:

- `src/ui/play/PlayGame.tsx`
- `src/ui/play/Really.tsx`
- `src/ui/play/Episode1.tsx`
- `src/ui/play/Episode2.tsx`
- `src/ui/play/Episode3.tsx`
- `src/ui/play/Episode4.tsx`
- `src/ui/play/Episode5.tsx`
- `src/engine/play/ep1.ts`
- `src/engine/play/ep2.ts`
- `src/engine/play/ep3.ts`
- `src/engine/play/ep4.ts`
- `src/engine/play/ep5.ts`
- `src/engine/play/claims.ts`
- `src/engine/play/calls.ts`

These are starting points, not an exhaustive list.

### Important instructions

- Verify every audit finding against the current code before changing it.
- Do not assume the previous audit perfectly describes the current branch.
- Identify existing functionality that already satisfies a requirement.
- Do not duplicate existing mechanics.
- Preserve the current game architecture unless there is a strong reason to change it.
- Maintain both solo and multiplayer functionality.
- Maintain compatibility with existing room, state, and persistence behavior.
- Avoid breaking existing game modes or episode configurations.

Before implementation, create a concise implementation plan identifying:
- Current behavior.
- Problem.
- Proposed change.
- Relevant files.
- Dependencies.
- Potential regression risks.

Then proceed with implementation. Do not stop after producing the plan.

---

# 4. Overall gameplay and progression

This is the most important part of the redesign.

## 4.1 Establish a coherent overarching objective

Currently, the player is told that their bank determines their score, but the relationship between money, score, ranking, and accumulated life outcomes is not sufficiently clear.

Redesign the game's explanation of its objective.

The player must understand:

- What they are trying to achieve.
- What determines whether they win.
- How money carries over between episodes.
- What happens to accumulated wealth.
- How debt affects their position.
- Whether reputation and honesty influence the final result.
- Whether Second Chance points affect ranking.
- What is included in the final score and what is not.

Do not introduce a new scoring system without first understanding the current one.

### Implementation requirements

1. Establish one authoritative scoring explanation.
2. Use consistent terminology for bank, score, debt, ranking, and reputation.
3. Make the current bank and relevant score information visible at appropriate moments.
4. Explain differences between displayed wealth and competitive score before they become confusing.
5. Make episode summaries explain how the episode affected the player's overall position.
6. Ensure solo and multiplayer use consistent scoring logic.

**Acceptance criteria:**
A first-time player can explain what they are playing for and why one player is ranked above another.

## 4.2 Establish continuity between episodes

Each episode should acknowledge what happened before.

The player should not feel that they have been transported into an unrelated game.

Implement continuity through:

- A short narrative transition between episodes.
- A clear explanation of why the next situation arises.
- A summary of relevant previous decisions.
- Visible carry-over effects when previous decisions actually influence the next episode.
- Consistent player identity and persistent reputation.

Do not manufacture consequences that do not exist in the simulation.

If an earlier decision has no effect on a later episode, do not imply that it does.

**Acceptance criteria:**
Players understand the relationship between the five episodes and can explain how their situation evolves.

---

# 5. Episode 1 — Born

## Intended experience

The player participates in establishing the rules of society before discovering their economic position.

The central dilemma is:

"Which rules would I choose if I did not know whether I would be rich or poor?"

The episode should introduce the fundamental language of The Veil: uncertainty, voting, private information, promises, and revelation.

## Preserve

- The four distribution rules:
  - Free Market.
  - Safety Net.
  - Middle Way.
  - Help the Poorest.
- The initial vote before income is revealed.
- The Peek mechanic.
- The cost of peeking.
- Public knowledge that someone peeked, without revealing what they saw.
- The final revelation of votes and income.
- The underlying veil-of-ignorance concept.

## Problems to address

### A. Explain the four rules more clearly

The player needs to understand the consequences of each policy before voting.

For each rule, provide a compact explanation containing:

- What the rule does.
- Who benefits most.
- What trade-off it creates.
- Whether it changes total wealth or only its distribution.

Do not overwhelm the voting screen with paragraphs.

Use short descriptions, expandable explanations, and visual comparisons where appropriate.

If the game can calculate the actual distribution under each policy before the vote, consider a preview. Make sure the preview does not reveal private information that should remain hidden.

### B. Improve the Peek decision

The Peek should feel like a genuine strategic temptation.

Explain:

- What information it reveals.
- What it costs.
- What other players can observe.
- Why this information might change the player's vote.

The player should understand the difference between knowing their income and knowing the entire distribution.

### C. Reconsider the introduction of claims and calls

Claims and calls are important shared mechanics, but they should not overwhelm the episode's main dilemma.

Evaluate whether the first episode should:
- Introduce claims with a simple explanation.
- Keep calls optional or introduce them gradually.
- Prioritize the central voting and Peek experience.

Do not remove the mechanics automatically. Test whether their current introduction improves or damages comprehension.

### D. Improve the final revelation

After the votes and income are revealed, explain:

- What rule won.
- How the player's income affected their interests.
- Whether the player voted consistently with their initial claim.
- How the final distribution affected everyone.
- What the episode demonstrates.

The reveal should feel like a payoff, not merely a calculation.

**Acceptance criteria:**
A new player understands the four policies, experiences a genuine dilemma, understands the Peek, and can explain why the final result occurred.

---

# 6. Episode 2 — First Job

## Intended experience

Players earn money through talent, effort, and luck.

Other players observe outcomes but do not have complete information about the effort behind them.

The central dilemma:

"Can I earn money, and can I convince others that I deserve recognition?"

## Preserve

- Talent differences.
- Working hours.
- Random luck.
- Income calculations.
- Effort claims.
- The Hard Work Prize.
- The tax decision.
- Calls and social judgment.

## Problems to address

### A. Make the tax decision meaningful

The tax rate is selected once and applies throughout the episode.

Explain that it affects the incentives of all subsequent rounds.

Before voting, show a simple comparison of how different tax rates affect the relationship between work effort and take-home income.

Avoid exposing unnecessary calculations. The goal is to help players understand the trade-off.

### B. Make effort, talent, and luck distinguishable

The player must understand that income is not a perfect measure of effort.

Improve the round-end explanation to distinguish:

- Earnings attributable to talent.
- Earnings attributable to effort.
- Random luck.
- Tax effects.

Use the actual simulation values. Do not invent explanations that are inconsistent with the underlying calculations.

The player should understand why two people who worked different hours might receive unexpected income outcomes.

### C. Improve the Hard Work Prize

The prize should feel like a consequential social judgment.

Explain:
- What players are voting on.
- What evidence they can see.
- What remains hidden.
- What the winner receives.
- How the winner is determined.

Inspect the two-player case.

If voting cannot meaningfully determine the winner because both players must vote for the other, avoid presenting a meaningless voting interaction. Use the appropriate audience-resolution mechanism directly, with a clear explanation.

For larger tables, ensure the vote has understandable consequences.

### D. Reduce repetitive interactions

Three rounds should feel like an evolving experience rather than the same sequence repeated.

Review whether every round needs all of:
- Effort selection.
- Effort claim.
- Prize vote.
- Prediction.
- Call.

Remove or simplify interactions that do not add a distinct strategic decision.

Do not reduce the number of decisions just for the sake of reducing it. Each remaining interaction must have a clear purpose.

### E. Improve feedback

At the end of each round, explain the relationship between:

- What the player chose.
- What happened.
- What other players believed.
- How much money was gained or lost.
- Whether the player achieved their objective.

**Acceptance criteria:**
Players feel that effort choices matter, understand the role of luck, and care about whether other players recognize their effort.

---

# 7. Episode 3 — Bad Luck Season

## Intended experience

Players navigate an insurance market with hidden risks, different attitudes toward debt, changing prices, and collective decisions.

The central dilemma:

"Can I protect myself without destroying the system that protects everyone?"

This episode should create meaningful distrust, conflicting incentives, and collective-action problems.

## Preserve

- Low-risk and high-risk types.
- Worrier and Calm attitudes.
- The initial automatic insurance round.
- Changing insurance prices.
- Insurance purchase decisions.
- Gym investment.
- The Bar mechanic.
- Private versus compulsory insurance.
- Relevant random events.
- Claims and calls.

## Problems to address

### A. Explain the insurance pool

The player needs a clear mental model of:

- Who belongs to the pool.
- Who can purchase insurance.
- How prices are calculated.
- Why the composition of the pool matters.
- What happens when low-risk people leave.
- What exclusion changes.

Make the current pool composition and price visible when appropriate, without exposing hidden risk types.

### B. Explain the launch round

The first round automatically insures everyone.

Make this explicit before the round begins.

Explain that the first round establishes the initial pool and pricing conditions.

Do not let players discover this rule through unexpected behavior.

### C. Explain Worrier and Calm

The player should understand that insurance decisions are not perfect signals of risk.

Someone may buy insurance because they are high risk, but someone may also buy it because they are especially concerned about debt.

Make this distinction clear in the private information explanation and post-round reveal.

### D. Improve the Bar mechanic

Bar is a consequential mechanic because it affects another player's access to insurance.

Make the consequences clear before the decision.

The player should understand:
- Who can be barred.
- What happens to the barred player.
- What happens to the pool.
- What the voter risks.
- Whether the decision can create a worse outcome for the group.

Ensure that exclusion is not simply a free way to remove competitors.

Review the economic and strategic incentives carefully.

### E. Improve the compulsory/private insurance vote

This is one of the episode's most important decisions.

Give it sufficient prominence.

Before voting, explain the trade-offs between:
- Private participation.
- Compulsory participation.
- Individual freedom.
- Pool stability.
- Different risk types.

If possible, provide a grounded outcome preview based on the current state.

Do not reveal private information.

### F. Control random events

Random events should create surprises without making the core system incomprehensible.

Review every event.

For each event, document:
- What it changes.
- Who it affects.
- How long it lasts.
- Whether it is reversible.
- How the player is informed.

Remove or simplify events that add complexity without producing an interesting decision.

**Acceptance criteria:**
Players understand how the pool works, why prices change, why people make different insurance choices, and how collective decisions affect them.

---

# 8. Episode 4 — The Hiring Round

## Intended experience

Players experience both sides of an employment system.

They are workers who want opportunities, and they are decision-makers who must evaluate other workers.

The central dilemma:

"Can I make a fair hiring decision when the information and institutions available to me are imperfect?"

This episode should be one of the most consequential and intellectually interesting episodes.

## Preserve

- Circle and Square groups.
- Childcare responsibilities.
- Training decisions.
- Test results.
- HireBot recommendations.
- The rotating judge role.
- Complex and simple jobs.
- Different hiring policies.
- The policy vote.

## Problems to address

### A. Improve policy explanations

Every policy option must have a meaningful short description.

In particular, verify the description of:
- A Job for Each Group.
- Cheaper Childcare.
- Other existing hiring policies.

Do not leave an empty or misleading short description while relying on an expanded Why panel to explain the actual rule.

Each policy description should explain:
- What changes.
- Who benefits.
- Who pays.
- What trade-off it creates.

### B. Explain childcare funding

If cheaper childcare costs are funded by the table, say so directly.

Show the actual cost allocation.

A player must not be led to believe that a policy is free when its cost is distributed among everyone.

### C. Improve the HireBot decision

The player should understand:

- What information HireBot uses.
- What the recommendation means.
- What the judge can override.
- Why the recommendation might be imperfect.
- What happens when the wrong person is hired.

The judge should have enough information to make a meaningful decision, but not perfect information.

### D. Make consequences visible

After hiring, show:
- Who was hired.
- Why the recommendation was made.
- Whether the judge followed it.
- Whether the hire succeeded.
- What the financial consequences were.
- Whether group-level patterns influenced the outcome.

Explain causality without turning the reveal into a statistics lecture.

### E. Improve the worker's experience

When the player is a worker, they should understand the value and cost of training.

Make the consequences of:
- Paying for training.
- Passing or failing.
- Group membership.
- Childcare constraints.
- Hiring policy.

clear enough to understand without revealing every hidden parameter.

### F. Fix simulation inconsistencies

Investigate the previously identified Episode 4 hiring simulation failure.

Do not simply adjust thresholds until tests pass.

Determine why untrained workers are being hired for complex jobs in the problematic configurations.

Review whether the underlying mechanism produces sensible behavior for both human and bot players.

**Acceptance criteria:**
The player can understand both sides of the hiring process, make meaningful decisions as a judge, and recognize how institutional rules affect individual opportunities.

---

# 9. Episode 5 — Grand Finale

## Intended experience

The player has experienced the society and now attempts to change its rules.

The central dilemma:

"Now that I know how the system works and where I stand, can I change the rules in my favor or persuade others to support a better system?"

This should feel like the political climax of the game.

## Preserve

- Initial tax vote.
- Minimum income vote.
- Proposals.
- Lobbying payments.
- Voting on proposals.
- Final ballot reveal.
- Final rule calculation.
- The life-mode financial consequences.

## Problems to address

### A. Explain how the initial rules are calculated

The tax and minimum income are voted on separately.

The middle choice determines each result.

Explain this before the vote.

If the resulting combination is not one that any player explicitly selected, make that possibility understandable.

### B. Improve proposal decision support

This is the most important redesign in Episode 5.

When a player proposes a change, show the actual consequences of the proposed rules.

Where technically possible, calculate:
- The player's own expected outcome.
- The effect on other players.
- The effect on total wealth.
- The redistribution between players.
- The difference from the existing rules.

Make clear which values are exact and which are estimates.

Do not reveal information that should remain hidden.

### C. Clarify lobbying payments

The player must understand that paying another player is an attempt to influence their vote, not a guaranteed purchase of a yes vote.

Explain:
- Who receives the payment.
- When the payment is transferred.
- Whether the payment is refundable.
- Whether the recipient is free to vote no.
- What happens if the proposal fails.

Ensure the implementation matches the explanation.

### D. Make the final reveal meaningful

The final reveal should explain:
- Which proposals passed.
- Which failed.
- Who supported them.
- Who received payments.
- How the final rules changed.
- How those rules affected each player.
- Whether the player's strategy succeeded.

### E. Reconsider the absence of claims and calls

Episode 5 currently removes the central claim-and-call system.

Do not force claims into the finale just for consistency.

However, evaluate whether the episode needs a public commitment or accountability mechanic that makes political promises consequential.

Only implement one if it improves the political experience.

**Acceptance criteria:**
Players understand what they are voting on, can evaluate proposals, understand lobbying, and experience a satisfying political conclusion.

---

# 10. Shared mechanics redesign

The following elements need to work together across the five episodes.

## 10.1 Claims and calls

Claims are one of the game's central social mechanics.

However, their meaning changes by episode:

- Episode 1: Voting intentions.
- Episode 2: Effort.
- Episode 3: Risk.
- Episode 4: Training.

Preserve the episode-specific meaning, but establish a consistent underlying interaction model.

For every claim, the player should understand:

1. What they are declaring.
2. Why another player might believe or doubt them.
3. What information can verify the claim.
4. What happens if the claim is false.
5. What a successful call costs or rewards.
6. Whether the outcome affects reputation.

Review the honesty record and reputation system.

Reputation should matter strategically, but it should not become an automatic punishment for every lie.

A player who lies successfully should sometimes benefit. A player who tells the truth should sometimes benefit too.

The system should reward strategic judgment, not simply honesty.

## 10.2 Predictions and audience polls

Review free guesses and predictions that do not affect score or create meaningful information.

Ask:
- Does this interaction create tension?
- Does it influence a decision?
- Does it reward accurate judgment?
- Does it reveal useful information?
- Is it just another screen the player must complete?

Remove or simplify interactions that do not contribute.

Audience polls should provide information without simply revealing the correct answer.

## 10.3 Optional challenges and Second Chance

Review their role in the main game.

Optional challenges currently risk feeling detached from the central experience if they do not influence meaningful outcomes.

Second Chance should help players recover without making previous decisions feel irrelevant.

Do not introduce catch-up mechanics that automatically erase earned advantages.

Make the rules, eligibility, and scoring effects transparent.

## 10.4 Chat and social interaction

Multiplayer chat should support the social strategy.

However, do not make the game dependent on chat.

A player should still be able to play strategically through claims, votes, decisions, and public information.

Review whether chat is:
- Visible at the right moments.
- Available when needed.
- Easy to use without interrupting decisions.
- Integrated into the flow of a round.

Preserve room functionality and ensure that connection failures never silently discard player messages.

## 10.5 Reveals and receipts

The game needs strong moments of revelation.

Preserve the Receipts concept and improve it.

The reveal should connect:

- What the player knew.
- What they believed.
- What they declared.
- What they did.
- What happened.
- What other people did.
- What the consequences were.

A reveal should help players understand both the strategic outcome and the economic mechanism.

Avoid generic explanations that could apply to any game.

Use actual game-state information.

---

# 11. Improve the moment-to-moment game flow

Review the complete player journey, not just individual episode screens.

For every episode and every round, establish a clear sequence:

1. **Situation:** What is happening?
2. **Information:** What do I know?
3. **Objective:** What am I trying to achieve?
4. **Decision:** What can I do?
5. **Consequence:** What happens because of my choice?
6. **Revelation:** What did I learn?
7. **Progression:** Why does the next round or episode follow?

Not every round needs seven separate screens.

These are conceptual stages, not a requirement to create seven UI steps.

Combine stages where appropriate.

Avoid unnecessary waiting, repetitive confirmations, and screens that only repeat information already visible.

## Decision quality

Every significant decision should satisfy four conditions:

- The player understands the available options.
- The player understands the basic trade-offs.
- The player has some meaningful control.
- The outcome provides useful feedback.

Do not eliminate uncertainty. Uncertainty is essential to the game.

The goal is to eliminate confusion about the rules while preserving uncertainty about other players and outcomes.

## Consequence quality

After every major decision, the player should be able to identify what changed.

Where appropriate, show:
- Money gained or lost.
- Reputation changes.
- New restrictions.
- Opportunities gained or lost.
- Effects on future rounds.
- Changes in the collective situation.

Do not show unnecessary numbers merely because they are available in the engine.

---

# 12. Design and writing requirements

The game should communicate like a polished social strategy game, not like an academic textbook.

### Writing principles

- Use concise, natural language.
- Explain mechanics through situations and consequences.
- Avoid unnecessary economic terminology.
- Introduce economic concepts after players understand the situation.
- Avoid long instructional paragraphs.
- Do not assume the player has studied economics.
- Use consistent terminology across episodes.
- Explain unfamiliar mechanics at the moment they become relevant.
- Do not repeat full explanations every round.

### Visual principles

- Make the current objective obvious.
- Establish a clear hierarchy between instructions, private information, decisions, and consequences.
- Keep critical information visible when making a decision.
- Avoid hiding essential rules behind expandable panels.
- Use expandable explanations for additional detail, not basic understanding.
- Make private and public information visually distinct.
- Make player roles clear.
- Make transitions and results feel consequential.

Do not redesign the entire visual identity unnecessarily.

Preserve the established visual language unless it actively harms comprehension or usability.

---

# 13. What to remove or simplify

Do not assume that more content means a better game.

Audit the existing mechanics and interactions.

For each element, answer:

1. What purpose does it serve?
2. Does it support one of the core design pillars?
3. Does it create a meaningful decision?
4. Does it create tension, discovery, or consequence?
5. Does it duplicate another mechanic?
6. Does it make the game harder to understand without adding enough value?

Pay particular attention to:

- Free guesses with no meaningful reward.
- Optional challenges disconnected from the main outcome.
- Repeated micro-decisions.
- Random events that obscure cause and effect.
- Redundant explanatory screens.
- Voting interactions that cannot influence the result.
- Mechanics that are active in one mode but behave differently in another without explanation.

Remove or simplify only after tracing all dependencies.

Do not remove a mechanic simply because it is complicated. Some complexity is valuable when it creates strategic depth.

---

# 14. Solo and multiplayer consistency

Both solo and multiplayer must be enjoyable.

Do not optimize one at the expense of the other.

### Solo

Bots should:
- Have understandable but non-perfect strategies.
- Sometimes make mistakes.
- Have distinct behavioral tendencies.
- Make claims and occasionally deceive.
- React to public information.
- Avoid behaving like deterministic answer generators.

The solo game should feel like interacting with opponents, not simply watching automated simulations.

### Multiplayer

Human players should:
- Have meaningful opportunities to influence one another.
- Understand the consequences of their actions.
- Be able to communicate without the chat becoming mandatory.
- Experience fair and consistent rules.
- Receive clear feedback when a player disconnects or a decision cannot be submitted.

### Consistency requirements

Inspect human/bot differences in:
- Claim availability.
- Call availability.
- Voting.
- Information access.
- Decision timing.
- Rewards and penalties.

Some asymmetry may be intentional, but it must be justified and documented.

Do not create different rules accidentally.

---

# 15. Testing and validation

Passing unit tests is not sufficient to establish that the game is enjoyable.

We need to validate the actual player experience.

## A. Functional tests

Test:
- All five episodes.
- Every player count supported.
- Solo and multiplayer.
- Every major decision.
- All result screens.
- Money carry-over.
- Ranking and scoring.
- Claims and calls.
- Disconnections and reconnections.
- Rematches.
- Reloading during an active game.

## B. Economic and simulation tests

Check:
- Money calculations.
- Distribution rules.
- Tax effects.
- Insurance pool calculations.
- Risk and price changes.
- Hiring recommendations.
- Policy effects.
- Proposal outcomes.
- Lobbying payments.
- Final scoring.

Ensure explanations match actual engine behavior.

## C. Player comprehension tests

Create a first-time player test.

The tester should play without prior knowledge of the game.

After each episode, ask:

1. What was your objective?
2. What decisions did you make?
3. Which decisions mattered most?
4. What information did you not know?
5. Why did the outcome happen?
6. What would you do differently?
7. Did you want to continue?

If players cannot explain the basic mechanics, improve the explanation or interaction design.

## D. Enjoyment tests

Observe:
- Where players hesitate.
- Where they skip explanations.
- Where they make decisions without understanding them.
- Where they become frustrated.
- Where they laugh or react.
- Which moments they discuss afterward.
- Whether they want to replay.

Do not rely solely on asking whether they liked the game.

Observe their behavior.

## E. Regression tests

Preserve existing functionality.

Do not break:
- Room creation and joining.
- Multiplayer synchronization.
- Game progression.
- Persistence.
- Solo bot behavior.
- Existing supported screen sizes.
- Language and localization behavior.

---

# 16. Implementation strategy

Implement this in coordinated stages.

Do not attempt to rewrite the entire game in one unstructured change.

### Stage 1 — Foundation

- Establish the overarching objective.
- Clarify bank, score, ranking, and carry-over.
- Improve episode transitions.
- Establish consistent player-facing terminology.
- Improve the shared round structure where appropriate.

### Stage 2 — Episodes 1 and 2

- Improve Episode 1's policy explanations and Peek experience.
- Refine the introduction of claims and calls.
- Improve Episode 2's effort, luck, and tax explanations.
- Make the Hard Work Prize meaningful.
- Reduce repetitive interactions.

### Stage 3 — Episodes 3 and 4

- Improve the insurance pool explanation and pricing feedback.
- Improve Bar and compulsory insurance decisions.
- Clarify hiring policies and their funding.
- Improve HireBot and judge decision feedback.
- Fix relevant simulation inconsistencies.

### Stage 4 — Episode 5

- Clarify initial rule voting.
- Add meaningful proposal previews.
- Explain lobbying payments.
- Improve the final reveal and financial consequences.

### Stage 5 — Shared systems and polish

- Improve claims, calls, reputation, and Receipts.
- Review predictions and optional challenges.
- Improve chat integration.
- Fix human/bot inconsistencies.
- Improve the complete game flow.

You may adjust the order if dependencies require it, but preserve the overall objectives.

---

# 17. Non-negotiable implementation rules

1. Do not add mechanics merely to make the game feel more complex.
2. Do not remove meaningful strategic depth in pursuit of simplicity.
3. Do not turn every decision into a tutorial.
4. Do not reveal private information to make explanations easier.
5. Do not make outcomes deterministic just to make the game easier to understand.
6. Do not make economic explanations contradict the actual simulation.
7. Do not create UI-only changes that leave underlying mechanics broken.
8. Do not introduce unexplained differences between bots and human players.
9. Do not break solo or multiplayer.
10. Do not claim human playtesting has succeeded unless it has actually been conducted.
11. Preserve existing tests and add new ones for changed behavior.
12. Avoid unnecessary architecture rewrites.
13. Do not silently change the game's scoring or economic model.
14. If a proposed change requires a fundamental economic redesign, document the trade-off and implement the smallest coherent solution.
15. Prioritize a complete, coherent experience over the number of changes delivered.

---

# 18. Definition of done

The redesign is not complete just because the code compiles.

The following should be true:

### Overall game

- A new player understands what The Veil is.
- The player understands what they are trying to achieve.
- The five episodes feel connected.
- The scoring and carry-over rules are understandable.
- Decisions have visible and comprehensible consequences.

### Individual episodes

- Each episode has a clear objective.
- Each player role is understandable.
- Every major decision has a clear purpose.
- The player understands what they control and what they do not.
- Hidden information creates uncertainty rather than confusion.
- The ending provides a meaningful payoff.

### Shared mechanics

- Claims and calls are understandable.
- Reputation has a clear purpose.
- Predictions and optional interactions justify their presence.
- The game gives useful feedback.
- Solo and multiplayer remain viable.

### Technical quality

- Existing functionality remains intact.
- New and modified tests pass.
- No known critical gameplay regressions remain.
- Simulation results remain economically coherent.
- The game works across supported devices and player counts.

---

# 19. Final deliverables

When finished, provide:

1. **Implementation summary:** What changed, organized by episode.
2. **Design decisions:** What you preserved, simplified, removed, or redesigned, and why.
3. **Gameplay changes:** Explain any changes to mechanics, scoring, incentives, and consequences.
4. **Files changed:** List the relevant files.
5. **Testing report:** Tests run, results, and any failures.
6. **Unresolved issues:** Anything that still needs attention.
7. **Human playtesting plan:** A short set of tasks and questions for first-time players.
8. **Before/after assessment:** Explain how the experience has improved against the seven core design pillars.

Be honest about what has and has not been validated.

If you encounter a design decision that cannot be resolved from the existing game rules, document the alternatives and choose the smallest change that preserves the intended experience.

## Final instruction

Think like a game designer, systems designer, and gameplay engineer simultaneously.

Do not optimize for the number of screens, mechanics, or lines of code.

Optimize for the player's experience:

**The player should understand the situation, care about the decision, feel responsible for the outcome, discover something unexpected, and want to play again.**

That is the standard against which every change should be evaluated.