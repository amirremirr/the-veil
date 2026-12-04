// V18 (D-280 to D-285): Episode 1 and 2 numbers on screen come from the engine's own functions. Each test checks a
// screen's number against the engine, not only the copy.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { L1, L2 } from '../../src/engine/params';
import { PLAY } from '../../src/engine/play/params';
import { outcome1 } from '../../src/engine/play/ep1';
import { leakyRevenue, PRINCIPLES } from '../../src/engine/tax';
import { rulePreview } from '../../src/ui/play/preview1';
import { perHour } from '../../src/ui/play/preview2';
import { choiceRows } from '../../src/ui/play/Choices';
import type { GameState } from '../../src/engine/types';

function run(cfg: Record<string, unknown>, stop: (s: GameState) => boolean) {
  const s = createInitialState({ mode: 'EPISODE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', allBots: true, ...cfg } as Parameters<typeof createInitialState>[0]);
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

describe('V18 Episode 1 rules preview (D-280)', () => {
  const deck = PLAY.L1.INCOME_DECK;
  it('at 4 seats every deal holds the whole deck, so each average is the engine outcome on the deck itself', () => {
    const rows = rulePreview(deck, 4, L1.KAPPA);
    const P = { deck: deck.slice(), kappa: L1.KAPPA, inheritance: 0 };
    for (const r of rows) {
      const { W } = outcome1(r.rule, deck, P);
      expect(r.low).toBeCloseTo(W[deck.indexOf(Math.min(...deck))], 6);
      expect(r.high).toBeCloseTo(W[deck.indexOf(Math.max(...deck))], 6);
      expect(r.leak).toBeCloseTo(deck.reduce((a, x) => a + x, 0) - W.reduce((a, x) => a + x, 0), 6);
    }
  });
  it('Free Market leaks nothing and keeps each card; every other rule lifts the low card and leaks', () => {
    for (const n of [2, 3, 4]) {
      const rows = rulePreview(deck, n, L1.KAPPA);
      const fm = rows.find((r) => r.rule === 'P1')!;
      expect(fm.leak).toBeCloseTo(0, 9);
      expect(fm.low).toBeCloseTo(Math.min(...deck), 9);
      expect(fm.high).toBeCloseTo(Math.max(...deck), 9);
      for (const r of rows.filter((x) => x.rule !== 'P1')) {
        expect(r.low).toBeGreaterThan(Math.min(...deck));
        expect(r.leak).toBeGreaterThan(0);
      }
    }
    expect(rulePreview(deck, 3, L1.KAPPA).map((r) => r.rule)).toEqual(PRINCIPLES);
  });
});

describe('V18 Episode 2 tax tiles (D-281)', () => {
  it('one more hour pays what the engine formula pays (finite difference of the money formula)', () => {
    const y = [60, 80, 100, 120];
    for (const t of PLAY.L2.TAX_OPTIONS)
      for (const [a, m] of [[2, 4], [5, 3]] as const) {
        const n = y.length;
        const money = (ys: number[]) => (1 - t) * ys[0] + leakyRevenue(t, ys.reduce((p, x) => p + x, 0), L2.KAPPA) / n;
        // One more hour adds m x a to your income; the money formula is quadratic in t only, linear in y.
        const d = money([y[0] + m * a, ...y.slice(1)]) - money(y);
        expect(perHour(a, m, t, n)).toBeCloseTo(d, 9);
      }
  });
});

describe('V18 Episode 2 round result (D-284)', () => {
  it('talent x hours, the cost of hours, the die, the tax and the usual rows still add up to the bank change', () => {
    for (const seed of ['v18-a', 'v18-b', 'v18-c']) {
      const s = run({ seed, mode: 'EPISODE', level: 2 }, (x) => x.levelIndex === 2 && x.phase.kind === 'ROUND_SUMMARY');
      expect(s.phase.kind).toBe('ROUND_SUMMARY');
      const pid = s.players[0].id;
      const v = visibleState(s, pid);
      const out = choiceRows(v)!;
      expect(out).not.toBeNull();
      const total = out.rows.reduce((a, r) => a + r.n, 0);
      expect(Math.round(total)).toBe(Math.round(out.to - out.from));
      expect(out.rows.some((r) => /^Talent [\d.]+ x \d+ hours x [\d.]+\.$/.test(r.text))).toBe(true);
    }
  });
});
