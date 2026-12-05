// V19 (D-286 to D-293): Episode 3 and 4 explainer numbers come from the engine's formulas and records.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { mandatoryContribution, premiumFor, playL3Params } from '../../src/engine/levels/level3';
import { regimePreview } from '../../src/ui/play/Explain3';
import { hireRows } from '../../src/ui/play/Explain4';
import type { GameState } from '../../src/engine/types';
import type { L4View } from '../../src/ui/play/Episode4';

function run(level: number, seed: string, stop: (s: GameState) => boolean) {
  const s = createInitialState({ mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, allBots: true } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && !stop(s) && g++ < 20000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).length) {
      for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
      continue;
    }
    step(s, { type: 'ADVANCE' });
  }
  return s;
}

describe('V19 Episode 3 regime preview (D-289)', () => {
  it('the plan share is the engine mandatoryContribution at the table average risk; the market is the cheaper of price and risk x loss', () => {
    const s = run(3, 'v19-a', (x) => x.levelIndex === 3 && x.phase.kind === 'DECIDE');
    const P = playL3Params(s, false);
    const n = { loss: P.LOSS, loading: P.LOADING, pBar: P.P_BAR, mandateExtra: P.MANDATE_EXTRA, pLow: P.P_LOW, pHigh: P.P_HIGH };
    const price = premiumFor(0.3, P);
    const rows = regimePreview(n, price);
    const m100 = rows.find((r) => r.regime === 'M100')!;
    const m50 = rows.find((r) => r.regime === 'M50')!;
    const vol = rows.find((r) => r.regime === 'VOL')!;
    expect(m100.low).toBeCloseTo(mandatoryContribution(1, [P.P_BAR], P), 9);
    expect(m100.high).toBeCloseTo(m100.low, 9);
    expect(m50.low).toBeCloseTo(mandatoryContribution(0.5, [P.P_BAR], P) + 0.5 * P.P_LOW * P.LOSS, 9);
    expect(vol.low).toBeCloseTo(Math.min(price, P.P_LOW * P.LOSS), 9);
    expect(vol.high).toBeCloseTo(Math.min(price, P.P_HIGH * P.LOSS), 9);
    // With SafeHands gone, the market means no cover.
    expect(regimePreview(n, null).find((r) => r.regime === 'VOL')!.high).toBeCloseTo(P.P_HIGH * P.LOSS, 9);
  });
});

describe('V19 Episode 4 "why each hire" (D-292)', () => {
  it('rows follow the round record: the suggestion from the meter, overruled only when the pick differs, good or bad only for complex jobs', () => {
    for (const seed of ['v19-b', 'v19-c']) {
      const s = run(4, seed, (x) => x.levelIndex === 4 && x.phase.kind === 'ROUND_SUMMARY');
      const v = visibleState(s, s.players[0].id);
      const lv = v.levelView as L4View;
      const r = lv.rounds[lv.rounds.length - 1];
      const rows = hireRows(r, lv.threshold, lv.meterShown);
      expect(rows.length).toBe(r.workers!.length);
      for (const x of rows) {
        if (x.suggest) expect(x.suggest).toBe(r.meter![x.id] >= lv.threshold - 1e-9 ? 'COMPLEX' : 'SIMPLE');
        if (x.followed !== null) expect(x.followed).toBe((r.chosen?.[x.id] ?? r.job![x.id]) === x.suggest);
        expect(x.result === null).toBe(r.job![x.id] !== 'COMPLEX');
        if (x.result) expect(x.result === 'GOOD').toBe(!!r.good?.includes(x.id));
      }
    }
  });
});
