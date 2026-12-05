// Funness audit measurements (FUNNESS_AUDIT.md), bot-only: per-episode spread, pivotal votes, claims, lies,
// calls, payments, finale lead changes over whole lives. Seat 1 stands in for "a player's seat"; every seat is a
// bot, so these numbers describe structure, not people (D-76).
//   npx tsx sim/fun-audit.ts [games=120] [seats=4] [EASY|NORMAL|HARD]
import { createInitialState, step } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';

const games = Number(process.argv[2] ?? 120);
const n = Number(process.argv[3] ?? 4) as 2 | 3 | 4;
const diff = (process.argv[4] ?? 'NORMAL') as 'EASY' | 'NORMAL' | 'HARD';

type Acc = Record<string, number[]>;
const acc: Acc = {};
const add = (k: string, x: number) => ((acc[k] ??= []).push(x));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

for (let gi = 0; gi < games; gi++) {
  const s: GameState = createInitialState({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: n, difficulty: diff, seed: `fun-${gi}`, allBots: true, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  const ls: Record<number, any> = {};
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 30000) {
    if (!step(s, { type: 'ADVANCE' })) throw new Error('stuck');
    ls[s.levelIndex] = s.levelState;
  }
  const pl = s.play!;
  const ids = s.players.map((p) => p.id);
  const lastBanks = (lv: number) => {
    const h = pl.bankHistory.filter((x) => x.level === lv).slice(-1)[0];
    return ids.map((id) => h.banks[id]);
  };
  const base = lastBanks(1);
  const scoreAfter = (lv: number) => lastBanks(lv).map((b, i) => b - base[i]);
  // Per-episode relative gain spread (how much an episode separates players), episodes 2..5.
  let prev = ids.map(() => 0);
  const winnerAfter: number[] = [];
  for (let lv = 2; lv <= 5; lv++) {
    const sc = scoreAfter(lv);
    const d = sc.map((x, i) => x - prev[i]);
    const m = mean(d);
    add(`spread.E${lv}`, mean(d.map((x) => Math.abs(x - m))));
    add(`range.E${lv}`, Math.max(...d) - Math.min(...d));
    prev = sc;
    winnerAfter[lv] = sc.indexOf(Math.max(...sc));
  }
  const fin = scoreAfter(5);
  const after4 = scoreAfter(4);
  add('finaleChangedWinner', winnerAfter[4] !== winnerAfter[5] ? 1 : 0);
  add('after3ChangedWinner', winnerAfter[3] !== winnerAfter[5] ? 1 : 0);
  const sorted4 = after4.slice().sort((a, b) => b - a);
  add('gap1to2.after4', sorted4[0] - sorted4[1]);
  const sortedF = fin.slice().sort((a, b) => b - a);
  add('gap1toLast.final', sortedF[0] - sortedF[sortedF.length - 1]);
  // Seat 0's score rank after E2 vs final: does last after E2 recover?

  // E1 (unscored in a life): peeks, pivotal seat 0 vote.
  const l1 = ls[1];
  for (const r of l1.rounds) {
    add('E1.peekShare', r.peeked.length / n);
    const c = r.counts as number[];
    const top = Math.max(...c);
    add('E1.winnerVotes', top);
    const v0 = ['P1', 'P2', 'P3', 'P4'].indexOf(r.votes[ids[0]]);
    let piv = 0;
    for (let alt = 0; alt < 4; alt++) {
      if (alt === v0) continue;
      const c2 = c.slice();
      c2[v0]--;
      c2[alt]++;
      const t2 = Math.max(...c2);
      const w1 = c.map((x, k) => (x === top ? k : -1)).filter((k) => k >= 0).join();
      const w2 = c2.map((x, k) => (x === t2 ? k : -1)).filter((k) => k >= 0).join();
      if (w1 !== w2) piv = 1;
    }
    add('E1.seat0Pivotal', piv);
    const liars = ids.filter((id) => r.claims[id] && r.claims[id] !== 'SILENT' && r.claims[id] !== r.votes[id]).length;
    const claimers = ids.filter((id) => r.claims[id] && r.claims[id] !== 'SILENT').length;
    add('E1.claimLieShare', claimers ? liars / claimers : 0);
  }
  // E2: prize to hardest worker, lies.
  const l2 = ls[2];
  for (const r of l2.rounds) {
    const e = ids.map((id) => r.effort[id]);
    const top = Math.max(...e);
    add('E2.prizeToHardest', r.winners.some((w: string) => r.effort[w] === top) ? 1 : 0);
    const lies = ids.filter((id) => r.claims[id] === 'LOT' && r.effort[id] <= 6).length;
    add('E2.overclaimsPerRound', lies);
    add('E2.prizeShareOfRoundMoneySpread', 30 / Math.max(1, Math.max(...ids.map((id) => r.W[id])) - Math.min(...ids.map((id) => r.W[id]))));
  }
  // E3: hits, bars, regime.
  const l3 = ls[3];
  let hits = 0;
  let bars = 0;
  for (const r of l3.rounds) {
    hits += ids.filter((id) => r.events[id]).length;
    bars += r.bar?.barred.length ?? 0;
  }
  add('E3.wheelHitsPerEpisode', hits);
  add('E3.barsPerEpisode', bars);
  add('E3.seat0Hit', l3.rounds.some((r: any) => r.events[ids[0]]) ? 1 : 0);
  add('E3.regimeMandate', l3.regime !== 'VOL' ? 1 : 0);
  add('E3.poolCollapsed', l3.insurerActive ? 0 : 1);
  // E4: complex pay gap, squares hired, judge deviation not measurable (bots follow line).
  const l4 = ls[4];
  for (const r of l4.rounds) {
    for (const w of r.workers) {
      const g = l4.groups[w];
      add(`E4.complex.${g}`, r.job[w] === 'COMPLEX' ? 1 : 0);
      if (g === 'SQUARE' && r.train[w] && r.pass[w]) add('E4.squareTrainedPassedComplex', r.job[w] === 'COMPLEX' ? 1 : 0);
      if (g === 'SQUARE') add('E4.squareTrains', r.train[w] ? 1 : 0);
      if (g === 'CIRCLE') add('E4.circleTrains', r.train[w] ? 1 : 0);
    }
    const ws = r.workers.map((w: string) => r.W[w]);
    add('E4.workerRoundSpread', Math.max(...ws) - Math.min(...ws));
  }
  add(`E4.policy.${l4.policy}`, 1);
  // E5: proposals, pass, pivotal, payments.
  const l5 = ls[5];
  add('E5.proposals', l5.order.length);
  let pays = 0;
  let paidYes = 0;
  let paidVotes = 0;
  for (const [from, lb] of Object.entries<any>(l5.lobby ?? {})) {
    if (lb.donateTo) {
      pays++;
      const a = l5.amendments.find((x: any) => x.proposer === from && !x.withdrawn);
      if (a) {
        paidVotes++;
        if (a.votes[lb.donateTo]) paidYes++;
      }
    }
  }
  add('E5.paymentsPerGame', pays);
  if (paidVotes) add('E5.paidVotedYes', paidYes / paidVotes);
  for (const a of l5.amendments) {
    if (a.withdrawn) continue;
    add('E5.passRate', a.passed ? 1 : 0);
    const v0 = a.votes[ids[0]];
    const piv = (a.yes === a.need && v0) || (a.yes === a.need - 1 && !v0) ? 1 : 0;
    add('E5.seat0Pivotal', piv);
    add('E5.anyPivotalExists', ids.some((id) => (a.yes === a.need && a.votes[id]) || (a.yes === a.need - 1 && !a.votes[id])) ? 1 : 0);
  }
  const rc = ids.map((id) => l5.ruleChange?.[id] ?? 0);
  add('E5.absRuleChange', mean(rc.map(Math.abs)));
  const finaleDelta = fin.map((x, i) => x - after4[i]);
  add('E5.absFinaleDelta', mean(finaleDelta.map(Math.abs)));
  add('E5.finaleDeltaRange', Math.max(...finaleDelta) - Math.min(...finaleDelta));
  // Calls per episode (bots).
  for (let lv = 1; lv <= 5; lv++) {
    const cs = (pl.calls ?? []).filter((c) => c.level === lv);
    add(`calls.E${lv}`, cs.length);
    if (cs.length) add(`callsRight.E${lv}`, cs.filter((c) => c.lie).length / cs.length);
  }
  // Lies per episode from claim log.
  for (let lv = 1; lv <= 5; lv++) {
    const cl = pl.claimLog.filter((c) => c.level === lv && c.said !== 'SILENT');
    add(`claims.E${lv}`, cl.length);
    add(`lies.E${lv}`, cl.filter((c) => c.lied).length);
  }
  if (pl.comeback) {
    const k = ids.indexOf(pl.comeback.pid);
    add('secondChanceWinnerFinishesTop', fin.indexOf(Math.max(...fin)) === k ? 1 : 0);
  }
}

const keys = Object.keys(acc).sort();
console.log(`LIFE ${games} bot games, ${n} seats, ${diff}`);
for (const k of keys) console.log(`${k.padEnd(36)} mean ${mean(acc[k]).toFixed(3)}  (n=${acc[k].length})`);
