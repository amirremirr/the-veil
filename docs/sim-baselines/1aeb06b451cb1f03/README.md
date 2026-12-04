# V16.1 confirming grid (rules 1aeb06b451cb1f03)

Bots only. `life-<n>seats-<d>.txt` are copies of `docs/sim-baselines/v16.1/after-life-*` (400 lives per cell, seeds `v15-confirm`), run on the V16.1 engine code before the rules hash file was regenerated (their rules line reads `e33e79f5718106d4`). A later run based on this hash can reuse them as its "before" (RUNPLAN G.2).

- `confirm-2seats-EASY-final-code.txt`: `npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players 2 --difficulty EASY --seed v15-confirm` on the committed code; it should match `life-2seats-EASY.txt` line for line apart from the rules and time lines.
