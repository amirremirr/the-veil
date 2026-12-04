// V16.1 (D-273): in Episode 4, HireBot weighs claims from earlier episodes of a life at PLAY.MEMORY_WEIGHT (half)
// and Episode 4's own claims at full weight. A single Episode 4 has no earlier claims, so nothing changes there.
import { describe, expect, it } from 'vitest';
import { createInitialState, step } from '../../src/engine/engine';
import { PLAY } from '../../src/engine/play/params';
import { claimCred, type P4State } from '../../src/engine/play/ep4';
import type { GameState, PlayerId } from '../../src/engine/types';

const start = (mode: 'LIFE' | 'EPISODE', seed: string): GameState =>
  createInitialState({ mode, ...(mode === 'EPISODE' ? { level: 4 } : {}), ruleset: 'PLAY', nPlayers: 2, difficulty: 'EASY', seed, allBots: true, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);

const toEp4 = (s: GameState): GameState => {
  let g = 0;
  while (s.levelIndex !== 4 && s.phase.kind !== 'END' && g++ < 20000) step(s, { type: 'ADVANCE' });
  return s;
};

/** The pre-V16.1 weight: every claim at full weight. */
const fullWeight = (s: GameState, pid: PlayerId) => {
  const r = s.reliability[pid] ?? { made: 0, kept: 0 };
  const blank = { ...s, levelState: { ...(s.levelState as object), earlier: {} } } as GameState;
  const k0 = claimCred({ ...blank, reliability: { ...s.reliability, [pid]: { made: 0, kept: 0 } } } as GameState, pid);
  const prior = k0 / PLAY.CLAIM_WEIGHT_EP4;
  return PLAY.CLAIM_WEIGHT_EP4 * ((r.kept + 2 * prior) / (r.made + 2));
};

describe('V16.1 claim weight in Episode 4 (D-273)', () => {
  it('in a life, the record from Episodes 1 to 3 is kept apart and counts at half weight', () => {
    expect(PLAY.MEMORY_WEIGHT).toBe(0.5);
    let checked = 0;
    for (let i = 0; i < 6; i++) {
      const s = toEp4(start('LIFE', `v161-life-${i}`));
      expect(s.levelIndex).toBe(4);
      const earlier = (s.levelState as P4State).earlier!;
      for (const p of s.players) {
        const r = s.reliability[p.id] ?? { made: 0, kept: 0 };
        expect(earlier[p.id]).toEqual({ made: r.made, kept: r.kept });
        const prior = fullWeight({ ...s, reliability: { ...s.reliability, [p.id]: { made: 0, kept: 0 } } } as GameState, p.id) / PLAY.CLAIM_WEIGHT_EP4;
        const want = PLAY.CLAIM_WEIGHT_EP4 * ((0.5 * r.kept + 2 * prior) / (0.5 * r.made + 2));
        expect(claimCred(s, p.id)).toBeCloseTo(want, 12);
        if (r.made > 0) checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("Episode 4's own claims count in full on top of the halved earlier record", () => {
    const s = toEp4(start('LIFE', 'v161-own'));
    const pid = s.players[0].id;
    const e = (s.levelState as P4State).earlier![pid];
    const prior = fullWeight({ ...s, reliability: { ...s.reliability, [pid]: { made: 0, kept: 0 } } } as GameState, pid) / PLAY.CLAIM_WEIGHT_EP4;
    // Two more claims in Episode 4, both kept.
    const later = { ...s, reliability: { ...s.reliability, [pid]: { made: e.made + 2, kept: e.kept + 2 } } } as GameState;
    const want = PLAY.CLAIM_WEIGHT_EP4 * ((0.5 * e.kept + 2 + 2 * prior) / (0.5 * e.made + 2 + 2));
    expect(claimCred(later, pid)).toBeCloseTo(want, 12);
  });

  it('a single Episode 4 starts with no earlier record, so the weight is as before', () => {
    const s = start('EPISODE', 'v161-episode');
    const earlier = (s.levelState as P4State).earlier!;
    for (const p of s.players) {
      expect(earlier[p.id]).toEqual({ made: 0, kept: 0 });
      expect(claimCred(s, p.id)).toBeCloseTo(fullWeight(s, p.id), 12);
    }
  });
});
