# V15 simulation outputs (rules 32827025ab3c6750)

Bots only, plus one seat played by the timeout rule in `v15-verbs.txt`. These numbers describe bots, not people.

- `life-<n>seats-<difficulty>.txt`: the confirming grid (RUNPLAN G.2), whole lives, 400 per cell, seeds `v15-confirm-*`,
  `npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players <n> --difficulty <d> --seed v15-confirm --play '{"CALL_BOTS_LIFE_FROM":3}'`.
  Run on branch v15 while it was being built; the first cells print the v14 rules hash because the engine files
  changed during the run. Bot play is the same throughout: `confirm-4seats-NORMAL-final-code.txt` re-runs one cell on
  the final code (rules 32827025ab3c6750, no override) and matches its grid cell line for line.
- `bots-call-from-ep1-not-kept/`: the same grid with `CALL_BOTS_LIFE_FROM` 1 (bots call from Episode 1 in a life).
  Not kept: the E2 gate fails at 4 seats on every difficulty (D-264).
- `v15-verbs.txt`: `npx tsx sim/v15-verbs.ts --games 200 --players 2,3,4 --difficulty NORMAL`, claim screens and call
  chances per life for the human seat, before (claims from Episode 2, calls from Episode 3) and after (both from Episode 1).
