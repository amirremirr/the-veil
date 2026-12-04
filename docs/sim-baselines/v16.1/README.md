# V16.1 simulation outputs (D-273)

Bots only. These numbers describe bots, not people. Seeds `v15-confirm-0..399`, 400 games per cell, 2, 3 and 4 seats x EASY, NORMAL, HARD, `skipCounterfactual` on (RUNPLAN G.2).

- `before-ep4-<n>seats-<d>.txt`: single Episode 4 at `9b87929` (before the change): `npm run sim -- --ruleset PLAY --mode EPISODE --episode 4 --games 400 --players <n> --difficulty <d> --seed v15-confirm`.
- `after-ep4-<n>seats-<d>.txt`: the same on the V16.1 code. Identical to `before-ep4-*` line for line apart from the rules line.
- `after-life-<n>seats-<d>.txt`: whole lives on the V16.1 code: `npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players <n> --difficulty <d> --seed v15-confirm`. Its "before" is the cached grid `docs/sim-baselines/32827025ab3c6750/life-*.txt` (bot play unchanged from that hash to `9b87929`, see `e33e79f5718106d4/README.md`).
- `e4b-after-<n>seats-<d>.txt`: `npx tsx sim/v16-e4b.ts --games 400 --players <n> --difficulty <d> --seed v15-confirm` on the V16.1 code (D-271's diagnosis, extended with the clean-record weight). Its "before" is `docs/sim-baselines/v16-e4b/`.

These runs were made before `src/engine/rules-hash.ts` was regenerated, so their rules line reads `e33e79f5718106d4`; the engine code was already the V16.1 code. `confirm-2seats-EASY-final-code.txt` in `../1aeb06b451cb1f03/` re-runs one cell after the hash was regenerated.
