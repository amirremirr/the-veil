// V18 (D-281, D-284): Episode 2's numbers for the screens, from the engine's formula and settings
// (src/engine/play/ep2.ts p2Params, gross and wealth). Presentation only: nothing here changes a rule.
import type { ViewState } from '../../engine/types';
import { L2 } from '../../engine/params';
import { PLAY } from '../../engine/play/params';

/** V18: Episode 2's pay per hour of talent in round `round` (the engine's p2Params, from the public event list). */
export function multFor(v: ViewState, round: number): number {
  const ev = (v.play?.events ?? []).find((e) => e.level === 2 && e.round === round);
  const e = ev ? (PLAY.L2_EVENTS as Record<string, Record<string, number>>)[ev.id] : undefined;
  return e?.TALENT_MULT ?? (v.mode === 'LIFE' && PLAY.L2.LIFE_TALENT_MULT !== null ? PLAY.L2.LIFE_TALENT_MULT : L2.TALENT_MULT);
}

/**
 * V18 (D-281): what one more hour of work pays you at tax `t`, before the cost of the hour: talent x pay per hour x
 * ((1 - t) + t (1 - kappa t) / n). This is the derivative of the engine's money formula (src/engine/play/ep2.ts
 * wealth: (1 - t) y + t Y (1 - kappa t) / n), so it is exact; luck does not change it.
 */
export function perHour(talent: number, mult: number, t: number, n: number): number {
  return talent * mult * (1 - t + (t * (1 - L2.KAPPA * t)) / n);
}
