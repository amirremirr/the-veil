# V16 simulation outputs (rules e33e79f5718106d4)

Bots only. These numbers describe bots, not people.

V16 changed chat (delivery, line ids, refusal reasons), which no bot reads, and the page; bot play is unchanged.
So the confirming grid of the base, `docs/sim-baselines/32827025ab3c6750/`, is reused as this hash's "before" and
"after" (RUNPLAN G.2), and one cell was re-run on the final v16 code to check it:

- `confirm-4seats-NORMAL-final-code.txt`: `npm run sim -- --ruleset PLAY --mode LIFE --games 400 --players 4 --difficulty NORMAL --seed v15-confirm`.
  Identical, line for line apart from the rules line, to `32827025ab3c6750/confirm-4seats-NORMAL-final-code.txt`.

The E4b diagnosis (D-271) is in `docs/sim-baselines/v16-e4b/`: `npx tsx sim/v16-e4b.ts --games 400 --players <n> --difficulty <d> --seed v15-confirm`,
lives and single Episode 4 games on the same seeds; its life column reproduces the base grid's E4b in all 9 cells.
