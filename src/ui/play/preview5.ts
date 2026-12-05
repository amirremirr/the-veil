// V20 (D-295 to D-297): Episode 5's proposal previews, computed by the engine's own rule functions on public facts.
// In a single episode the rules act on the dealt incomes (constitutionWealth, public once the incomes are shown);
// in a life they act on everyone's earnings since Episode 1 (wholeBankRule on bank minus the Episode 1 bank, both
// public). Payments and calls land before the rules in a life and after them in an episode, and are not known when
// you propose, so every preview is "exact before payments and calls". Presentation only: nothing here changes a rule.
import type { ViewState } from '../../engine/types';
import { constitutionWealth, type Constitution } from '../../engine/levels/level5';
import { wholeBankRule } from '../../engine/play/ep5';
import { PLAY } from '../../engine/play/params';

type L5Lite = { incomes?: Record<string, number> };

/** Each player's money from the rules under `c` (seat order), or null when the numbers are not public yet. */
export function moneyUnder(v: ViewState, c: Constitution): number[] | null {
  const ids = v.players.map((p) => p.id);
  if (v.mode === 'LIFE') {
    const banks = v.play?.banks;
    if (!banks) return null;
    const ep1 = PLAY.LIFE_BANK_FROM === 'EP1_END' ? (v.play!.bankHistory ?? []).filter((h) => h.level === 1).slice(-1)[0] : undefined;
    const base = ids.map((id) => ep1?.banks?.[id] ?? 0);
    const earn = ids.map((id, j) => banks[id] - base[j]);
    return wholeBankRule(earn, c).map((x, j) => x + base[j]);
  }
  const inc = (v.levelView as L5Lite).incomes;
  if (!inc || ids.some((id) => inc[id] === undefined)) return null;
  return constitutionWealth(ids.map((id) => inc[id]), c);
}

export type RuleEffect = { me: number; others: Array<{ id: string; d: number }>; total: number; moved: number };

/** What changing the rules from `from` to `to` does: your change, each other player's, the total, the coins moved. */
export function ruleEffect(v: ViewState, from: Constitution, to: Constitution): RuleEffect | null {
  const a = moneyUnder(v, from);
  const b = moneyUnder(v, to);
  if (!a || !b) return null;
  const ids = v.players.map((p) => p.id);
  const d = b.map((x, j) => x - a[j]);
  const i = ids.indexOf(v.viewer);
  return {
    me: d[i],
    others: ids.map((id, j) => ({ id, d: d[j] })).filter((x) => x.id !== v.viewer),
    total: d.reduce((s, x) => s + x, 0),
    moved: d.filter((x) => x > 0).reduce((s, x) => s + x, 0),
  };
}
