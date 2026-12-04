// V14: the room's game rules that do not need the Worker runtime, so the root test suite can import them.
import { isSingle } from '../../src/engine/engine';
import { sessionGuesses } from '../../src/engine/play/view';
import type { GameState, SetupConfig } from '../../src/engine/types';

/** V14 (D-259): the game is over: its last summary, or the end. */
export function gameOver(g: GameState): boolean {
  if (g.phase.kind === 'END' || g.phase.kind === 'RUN_DEBRIEF') return true;
  return g.phase.kind === 'LEVEL_DEBRIEF' && (isSingle(g.mode) || g.levelIndex >= 5);
}

/**
 * V14 (D-259): "Same table again" in a room. The finished game's setup with the same seats (people and bots) and
 * a new seed. In Play the bots remember each person's claim record from the game just played (as solo play
 * remembers the last game, D-254), and each person's prediction record carries on. Both live only in the new
 * game's setup, in this room's storage, deleted with the room.
 */
export function againConfig(old: GameState, seed: string): SetupConfig {
  const { remembered: _r, session: _s, seed: _seed, botKeys: _b, ...base } = old.config;
  void _r;
  void _s;
  void _seed;
  void _b;
  const remembered: NonNullable<SetupConfig['remembered']> = {};
  for (const p of old.players) {
    const r = old.reliability[p.id];
    if (p.isHuman && r && r.made > 0) remembered[p.id] = { made: r.made, kept: r.kept };
  }
  return {
    ...base,
    seed,
    botKeys: old.players.filter((p) => !p.isHuman).map((p) => p.id),
    ...(old.play && Object.keys(remembered).length ? { remembered } : {}),
    ...(old.play ? { session: sessionGuesses(old) } : {}),
  };
}
