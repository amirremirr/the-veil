// V18 (D-280, D-283): Episode 1's numbers, computed by the engine's own functions from public facts only.
// `rulePreview` is the average over every possible deal of the public deck (cards are dealt uniformly,
// src/engine/play/ep1.ts onEnter), so it never uses anyone's card. `cardUnderRules` uses a finished round's real
// incomes, which are public once the round is over. Presentation only: nothing here changes a rule.
import type { ViewState } from '../../engine/types';
import { orderedDraws } from '../../engine/core';
import { L1 } from '../../engine/params';
import { PLAY } from '../../engine/play/params';
import { outcome1 } from '../../engine/play/ep1';
import { PRINCIPLES, type PrincipleId } from '../../engine/tax';

/** The leak in force in Episode 1's round `round` (a Strike multiplies it), from the public event list. */
export function kappa1(v: ViewState, round: number): number {
  const ev = (v.play?.events ?? []).find((e) => e.level === 1 && e.round === round) ?? (v.play?.event && v.play.event.level === 1 && v.play.event.round === round ? v.play.event : null);
  const e = ev ? (PLAY.L1_EVENTS as Record<string, Record<string, number>>)[ev.id] : undefined;
  return L1.KAPPA * (e?.KAPPA_MULT ?? 1);
}

export type RulePreview = { rule: PrincipleId; low: number; high: number; leak: number };

/**
 * For each rule: what the holder of the lowest and of the highest card keeps on average if it wins (money after
 * the rule, before living costs), and the coins the leak takes from the table on average.
 */
export function rulePreview(deck: readonly number[], n: number, kappa: number): RulePreview[] {
  const draws = orderedDraws(deck, n);
  const lo = Math.min(...deck);
  const hi = Math.max(...deck);
  const P = { deck: deck.slice(), kappa, inheritance: 0 };
  return PRINCIPLES.map((rule) => {
    let sLo = 0, nLo = 0, sHi = 0, nHi = 0, leak = 0;
    for (const d of draws) {
      const { W } = outcome1(rule, d, P);
      leak += d.reduce((a, x) => a + x, 0) - W.reduce((a, x) => a + x, 0);
      d.forEach((y, i) => {
        if (y === lo) { sLo += W[i]; nLo++; }
        if (y === hi) { sHi += W[i]; nHi++; }
      });
    }
    return { rule, low: sLo / Math.max(1, nLo), high: sHi / Math.max(1, nHi), leak: leak / draws.length };
  });
}

/** The viewer's money after each rule in a finished round, from that round's real incomes (exact). */
export function cardUnderRules(v: ViewState, round: { incomes: Record<string, number> }, roundNo: number): Array<{ rule: PrincipleId; w: number }> {
  const ids = v.players.map((p) => p.id);
  const inc = ids.map((id) => round.incomes[id]);
  const i = ids.indexOf(v.viewer);
  const P = { deck: [], kappa: kappa1(v, roundNo), inheritance: 0 };
  return PRINCIPLES.map((rule) => ({ rule, w: outcome1(rule, inc, P).W[i] }));
}

/** The rule that would have paid `id`'s card most in a finished round. */
export function bestRuleFor(v: ViewState, round: { incomes: Record<string, number> }, roundNo: number, id: string): PrincipleId {
  const ids = v.players.map((p) => p.id);
  const inc = ids.map((x) => round.incomes[x]);
  const i = ids.indexOf(id);
  const P = { deck: [], kappa: kappa1(v, roundNo), inheritance: 0 };
  let best: PrincipleId = PRINCIPLES[0];
  let bw = -Infinity;
  for (const rule of PRINCIPLES) {
    const w = outcome1(rule, inc, P).W[i];
    if (w > bw + 1e-9) { bw = w; best = rule; }
  }
  return best;
}
