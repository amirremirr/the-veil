// V23 step 0 (FUNNESS_PROTOTYPE_PLAN.md section 4, D-307): on the unchanged finale, how often would a proposer's own
// payment model offer seat 1 coins for a yes promise? At the CLAIM step (every proposal known, nobody has promised),
// for each other proposer: `offerFor(s, seat1, proposer)`, the donation its plan would give seat 1 if seat 1 promised
// yes and everyone else told the truth. Bots only, or seat 1 a proxy human played by the timeout rule (AUTO).
// Measurement only: the hook reads the state and changes nothing.
//   npx tsx sim/v23-offers.ts [games=400] [EPISODE|LIFE] [bots|proxy]
import { autoDecision } from '../src/engine/auto';
import { createInitialState, step, waitingOn } from '../src/engine/engine';
import { offerFor, playLevel5, type P5State } from '../src/engine/play/ep5';
import type { GameState, Phase } from '../src/engine/types';

const games = Number(process.argv[2] ?? 400);
const mode = (process.argv[3] ?? 'EPISODE') as 'EPISODE' | 'LIFE';
const who = (process.argv[4] ?? 'bots') as 'bots' | 'proxy';

type Rec = { anyOffer: number; offers: number; amount: number[]; others: number; intendNo: number; finaleHasOther: number };
let cur: Rec | null = null;
const orig = playLevel5.onEnter!;
playLevel5.onEnter = (s: GameState, phase: Phase) => {
  orig(s, phase);
  if (phase.kind !== 'DECIDE' || phase.step !== 'CLAIM' || !cur) return;
  const l = s.levelState as P5State;
  const me = s.players[0].id;
  const others = l.order.filter((p) => p !== me);
  cur.others = others.length;
  cur.finaleHasOther = others.length ? 1 : 0;
  for (const p of others) {
    const d = offerFor(s, me, p);
    if (d > 0) {
      cur.offers++;
      cur.amount.push(d);
    }
  }
  cur.anyOffer = cur.offers ? 1 : 0;
};

const se = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1);
  return { m, se: Math.sqrt(v / Math.max(1, xs.length)) };
};
const f = (xs: number[], pct = true) => {
  const { m, se: e } = se(xs);
  return pct ? `${(m * 100).toFixed(1)}% ± ${(e * 100).toFixed(1)}` : `${m.toFixed(2)} ± ${e.toFixed(2)}`;
};

console.log(`V23 step 0: offers to seat 1 at the finale's promise step. ${mode}, ${who === 'bots' ? 'all bots' : 'seat 1 a proxy human (AUTO rule)'}, NORMAL, ${games} games per cell, seeds v23-offers-*`);
for (const n of [2, 3, 4] as const) {
  const recs: Rec[] = [];
  for (let gi = 0; gi < games; gi++) {
    const s = createInitialState({ mode, ...(mode === 'EPISODE' ? { level: 5 } : {}), ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed: `v23-offers-${gi}`, ...(who === 'bots' ? { allBots: true } : {}), skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
    let guard = 0;
    while (s.phase.kind !== 'END' && guard++ < 30000) {
      if (s.levelIndex === 5 && s.phase.kind === 'BRIEFING' && !cur) cur = { anyOffer: 0, offers: 0, amount: [], others: 0, intendNo: 0, finaleHasOther: 0 };
      if (s.phase.kind === 'DECIDE' && waitingOn(s).length) {
        for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
        continue;
      }
      if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}:${s.phase.step}`);
    }
    if (cur) recs.push(cur);
    cur = null;
  }
  const any = recs.map((r) => r.anyOffer);
  const withOther = recs.filter((r) => r.finaleHasOther);
  const amounts = recs.flatMap((r) => r.amount);
  console.log(`${n} seats: finales with at least one offer to seat 1 ${f(any)} (n=${recs.length}); among finales with another seat's change ${f(withOther.map((r) => r.anyOffer))} (n=${withOther.length}); offers per finale ${f(recs.map((r) => r.offers), false)}; offers per other change ${f(recs.flatMap((r) => Array.from({ length: r.others }, (_, k) => (k < r.offers ? 1 : 0))))}; mean offer ${amounts.length ? f(amounts, false) : 'n/a'} coins`);
}
