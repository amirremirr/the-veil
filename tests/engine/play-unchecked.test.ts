// V12.1 (D-251): the summary's "Why no call" line shows only when a lie nobody could check got through uncalled.
import { describe, expect, it } from 'vitest';
import { createInitialState, step } from '../../src/engine/engine';
import { tableFacts, UNCHECKABLE } from '../../src/engine/play/table';
import type { GameState, LevelId } from '../../src/engine/types';

function play(level: LevelId, seed: string): GameState {
  const s = createInitialState({ mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, allBots: true, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && s.phase.kind !== 'LEVEL_DEBRIEF' && g++ < 40000) step(s, { type: 'ADVANCE' });
  return s;
}

describe('unchecked lies (D-251)', () => {
  it('flags an uncalled lie in Episodes 1, 3 and 5 only, and matches the claim log', () => {
    let seen = 0;
    for (const level of [1, 2, 3, 4, 5] as LevelId[]) {
      for (let k = 0; k < 6; k++) {
        const s = play(level, `unchecked-${level}-${k}`);
        const tf = tableFacts(s)!;
        const calls = (s.play!.calls ?? []).filter((c) => c.level === level);
        const uncalled = s.play!.claimLog.some((c) => c.level === level && c.lied && !calls.some((x) => x.round === c.round && x.target === c.pid));
        expect(tf.unchecked).toBe(UNCHECKABLE.has(level) && uncalled);
        if (tf.unchecked) seen++;
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 300000);
});
