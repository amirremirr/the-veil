// V20 (D-295 to D-297): Episode 5's proposal previews come from the engine's own rule functions. Each test checks the
// screen's number against the engine, on a real game, not only the copy.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { constitutionWealth, type Constitution } from '../../src/engine/levels/level5';
import { wholeBankRule } from '../../src/engine/play/ep5';
import { bankBase } from '../../src/engine/play/rules';
import { moneyUnder, ruleEffect } from '../../src/ui/play/preview5';
import type { GameState } from '../../src/engine/types';

function run(cfg: Record<string, unknown>, stop: (s: GameState) => boolean) {
  const s = createInitialState({ ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', allBots: true, skipCounterfactual: true, ...cfg } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && !stop(s) && g++ < 40000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).length) {
      for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
      continue;
    }
    step(s, { type: 'ADVANCE' });
  }
  return s;
}

type L5S = { incomesRevealed: boolean; incomes?: Record<string, number>; current?: Constitution };
const revealed = (s: GameState) => s.levelIndex === 5 && !!(s.levelState as L5S | undefined)?.incomesRevealed;
const RULES: Constitution[] = [{ t: 0, F: 0 }, { t: 0.3, F: 20 }, { t: 0.6, F: 60 }];

describe('V20 Episode 5 preview (D-295)', () => {
  it('single episode: the money under each rule is constitutionWealth on the dealt incomes', () => {
    for (const seed of ['v20-a', 'v20-b']) {
      const s = run({ seed, mode: 'EPISODE', level: 5 }, revealed);
      expect(revealed(s)).toBe(true);
      const ids = s.players.map((p) => p.id);
      const inc = ids.map((id) => (s.levelState as L5S).incomes![id]);
      const v = visibleState(s, ids[0]);
      for (const c of RULES) {
        const got = moneyUnder(v, c)!;
        const want = constitutionWealth(inc, c);
        got.forEach((x, j) => expect(x).toBeCloseTo(want[j], 9));
      }
    }
  });

  it('life: the rule acts on earnings since Episode 1, the engine bank base added back', () => {
    const s = run({ seed: 'v20-life', mode: 'LIFE' }, revealed);
    expect(revealed(s)).toBe(true);
    const ids = s.players.map((p) => p.id);
    const base = ids.map((id) => bankBase(s, id));
    const banks = ids.map((id) => s.play!.banks[id]);
    const v = visibleState(s, ids[1]);
    for (const c of RULES) {
      const want = wholeBankRule(banks.map((b, j) => b - base[j]), c).map((x, j) => x + base[j]);
      moneyUnder(v, c)!.forEach((x, j) => expect(x).toBeCloseTo(want[j], 9));
    }
  });

  it('the effect adds up: yours plus the others is the total; no change moves nothing', () => {
    const s = run({ seed: 'v20-a', mode: 'EPISODE', level: 5 }, revealed);
    const v = visibleState(s, s.players[2].id);
    const e = ruleEffect(v, RULES[0], RULES[2])!;
    expect(e.me + e.others.reduce((a, x) => a + x.d, 0)).toBeCloseTo(e.total, 9);
    expect(e.others.length).toBe(s.players.length - 1);
    expect(e.total).toBeLessThanOrEqual(1e-9); // the tax leak only takes coins away
    expect(e.moved).toBeGreaterThan(0);
    const z = ruleEffect(v, RULES[1], RULES[1])!;
    expect(z.me).toBe(0);
    expect(z.moved).toBe(0);
  });
});
