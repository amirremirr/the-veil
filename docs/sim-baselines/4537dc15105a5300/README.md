# V22 after-grid (rules 4537dc15105a5300)

Bots only, 400 games per cell, seeds `v15-confirm`, `skipCounterfactual` on (RUNPLAN G.2).

- `ep5-<n>seats-<d>.txt`: `npm run sim -- --ruleset PLAY --mode EPISODE --episode 5 --games 400 --players <n> --difficulty <d> --seed v15-confirm`
- `life-<n>seats-<d>.txt`: `npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players <n> --difficulty <d> --seed v15-confirm`

The before-grid is `docs/sim-baselines/1aeb06b451cb1f03/` (`ep5-*` run in V22 on the unchanged engine; `life-*` from V16.1). All 18 cells are identical to it line for line apart from the rules and time lines. That is expected: V22 changed only when a human pays (D-305) and added a stored number (D-306); a bot already paid at LOBBY, and no random draw moved. These sims cannot measure the human change.
