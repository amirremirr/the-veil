// Gameplay audit measurements (docs/GAMEPLAY_AUDIT_REPORT.md), bot-only. These numbers describe the bots, not people.
//   npx tsx sim/gameplay-audit.ts --games 400 --lives 200 [--seed ga] [--difficulty NORMAL] [--only 2,3,4,5]
// Per seat count (2, 3, 4), single episodes:
//   Ep1  claims per principle (P4 included) and how often a claim matches the vote.
//   Ep2  Hustle Prize: share of rounds split, decided by votes, decided by the audience; tax chosen.
//   Ep3  the Bar: bars per game, rounds where every applicant was barred, rounds with an empty pool.
//   Ep4  judge turns per seat, policy chosen, care workers' and others' Episode 4 money by policy.
// Then 4-seat lives: bot call count (bots do not call), finale gap compression and bottom-player change.
import { createInitialState, step } from '../src/engine/engine';
import { standalone } from '../src/engine/rng';
import { currentRules } from '../src/engine/version';
import type { Difficulty, GameState, LevelId } from '../src/engine/types';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '400'));
const livesN = Number(arg('lives', '200'));
const seedBase = arg('seed', 'ga');
const difficulty = arg('difficulty', 'NORMAL') as Difficulty;
const only = arg('only', '1,2,3,4,5').split(',').map(Number);

function run(level: LevelId | null, n: number, seed: string): GameState {
  const s = createInitialState({ mode: level ? 'EPISODE' : 'LIFE', ...(level ? { level } : {}), ruleset: 'PLAY', nPlayers: n, difficulty, seed, allBots: true } as Parameters<typeof createInitialState>[0]);
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 20000) if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
  return s;
}

function boot(xs: number[]): string {
  if (!xs.length) return 'n/a';
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const rng = standalone(4242);
  const bs: number[] = [];
  for (let k = 0; k < 200; k++) {
    let t = 0;
    for (let j = 0; j < xs.length; j++) t += xs[Math.floor(rng.next() * xs.length)];
    bs.push(t / xs.length);
  }
  const mu = bs.reduce((a, b) => a + b, 0) / bs.length;
  const se = Math.sqrt(bs.reduce((a, b) => a + (b - mu) ** 2, 0) / Math.max(1, bs.length - 1));
  return `${m.toFixed(3)} ± ${se.toFixed(3)}`;
}
const pct = (k: number, n: number) => (n ? `${((100 * k) / n).toFixed(1)}%` : 'n/a');

const out: string[] = [];
const r = currentRules('PLAY');
out.push(`Gameplay audit: ${games} games per seat count per episode, ${livesN} lives; ${difficulty}; seeds ${seedBase}-*; rules ${r.rules}`);

type Msg = { level: number; round: number; from: string; msg: { type: string; value?: string }; kept?: boolean };

for (const n of [2, 3, 4]) {
  out.push(`\n=== ${n} seats ===`);
  if (only.includes(1)) {
    const claims: Record<string, number> = {};
    let kept = 0;
    let resolved = 0;
    for (let g = 0; g < games; g++) {
      const s = run(1, n, `${seedBase}-e1-${n}-${g}`);
      for (const m of s.messages as unknown as Msg[]) {
        if (m.msg.type !== 'CLAIM' || m.level !== 1) continue;
        const v = (m.msg.value ?? '').split(':').pop()!;
        claims[v] = (claims[v] ?? 0) + 1;
        if (m.kept !== undefined) {
          resolved++;
          if (m.kept) kept++;
        }
      }
    }
    out.push(`Ep1 claims by principle: ${JSON.stringify(claims)}; claims kept ${pct(kept, resolved)} of ${resolved}`);
  }
  if (only.includes(2)) {
    let rounds = 0;
    let split = 0;
    let none = 0;
    let audience = 0;
    const taxes: Record<string, number> = {};
    for (let g = 0; g < games; g++) {
      const s = run(2, n, `${seedBase}-e2-${n}-${g}`);
      const l = s.levelState as { t: number; rounds: Array<{ winners: string[]; votes: Record<string, string>; tied?: string[] }> };
      taxes[l.t] = (taxes[l.t] ?? 0) + 1;
      for (const rd of l.rounds) {
        rounds++;
        if (rd.winners.length > 1) split++;
        if (!rd.winners.length) none++;
        if (rd.tied) audience++;
      }
    }
    out.push(`Ep2 Hustle Prize: ${rounds} rounds; split ${pct(split, rounds)}; nobody ${pct(none, rounds)}; tied on votes, decided by the audience ${pct(audience, rounds)}`);
    out.push(`Ep2 tax chosen (share of games): ${Object.entries(taxes).sort((a, b) => Number(a[0]) - Number(b[0])).map(([t, k]) => `${t}: ${pct(k, games)}`).join(', ')}`);
  }
  if (only.includes(3)) {
    let bars = 0;
    let barRounds = 0;
    let allBarred = 0;
    let emptyPool = 0;
    let volRounds = 0;
    let homogeneous = 0;
    for (let g = 0; g < games; g++) {
      const s = run(3, n, `${seedBase}-e3-${n}-${g}`);
      const l = s.levelState as { types: Record<string, string>; rounds: Array<{ choices: Record<string, { buy: boolean }>; applied?: Record<string, boolean>; bar?: { barred: string[]; refused: string[] } }> };
      if (new Set(Object.values(l.types)).size < 2) homogeneous++;
      l.rounds.forEach((rd, k) => {
        if (k === 0) return;
        volRounds++;
        if (!Object.values(rd.choices).some((c) => c.buy)) emptyPool++;
        if (!rd.bar) return;
        bars += rd.bar.barred.length;
        if (rd.bar.barred.length) barRounds++;
        const applicants = Object.entries(rd.applied ?? {}).filter(([, a]) => a).map(([id]) => id);
        if (applicants.length >= 2 && applicants.every((a) => rd.bar!.refused.includes(a))) allBarred++;
      });
    }
    out.push(`Ep3 bar: ${(bars / games).toFixed(2)} bars per game; rounds with a bar ${pct(barRounds, volRounds)}; rounds where 2+ applicants were all barred ${pct(allBarred, volRounds)}; rounds after launch with nobody insured ${pct(emptyPool, volRounds)}; tables with one risk type ${pct(homogeneous, games)}`);
  }
  if (only.includes(4)) {
    const judge: number[][] = [];
    const policy: Record<string, number> = {};
    const careMoney: Record<string, number[]> = {};
    const otherMoney: Record<string, number[]> = {};
    for (let g = 0; g < games; g++) {
      const s = run(4, n, `${seedBase}-e4-${n}-${g}`);
      const l = s.levelState as { policy: string; care: Record<string, boolean>; rounds: Array<{ judge: string; W: Record<string, number> }> };
      const ids = s.players.map((p) => p.id);
      judge.push(ids.map((id) => l.rounds.filter((rd) => rd.judge === id).length));
      policy[l.policy] = (policy[l.policy] ?? 0) + 1;
      for (const id of ids) {
        const m = l.rounds.reduce((a, rd) => a + (rd.W[id] ?? 0), 0);
        (l.care[id] ? (careMoney[l.policy] ??= []) : (otherMoney[l.policy] ??= [])).push(m);
      }
    }
    const per = judge[0].map((_, j) => judge.reduce((a, x) => a + x[j], 0) / judge.length);
    const unequal = judge.filter((x) => Math.max(...x) - Math.min(...x) > 0).length;
    out.push(`Ep4 judge turns per seat (mean): ${per.map((x) => x.toFixed(2)).join(', ')}; games with unequal turns ${pct(unequal, games)}`);
    out.push(`Ep4 policy chosen: ${['A', 'B', 'C', 'D'].map((p) => `${p} ${pct(policy[p] ?? 0, games)}`).join(', ')}`);
    for (const p of ['A', 'B', 'C', 'D'])
      if (careMoney[p] || otherMoney[p]) out.push(`  policy ${p}: care workers' Ep4 money ${boot(careMoney[p] ?? [])}; others ${boot(otherMoney[p] ?? [])}`);
  }
}

if (only.includes(5) && livesN > 0) {
  out.push(`\n=== Lives, 4 seats ===`);
  let botCalls = 0;
  const compress: number[] = [];
  const bottomGain: number[] = [];
  const redistributed: number[] = [];
  let floorHelps = 0;
  let predicted = 0;
  for (let g = 0; g < livesN; g++) {
    const s = run(null, 4, `${seedBase}-life-${g}`);
    botCalls += (s.play!.calls ?? []).length;
    const l = s.levelState as { whole?: { before: Record<string, number>; after: Record<string, number>; base: Record<string, number>; rule: { t: number; F: number } } };
    const w = l.whole;
    if (!w) continue;
    const ids = Object.keys(w.before);
    // Earnings since Episode 1 before the rule (donations and calls landed) and after it (living cost added back).
    const lc = ids.map((id) => w.after[id] - w.before[id]);
    const eb = ids.map((id) => w.before[id] - w.base[id]);
    const ea = eb.map((e, j) => e + lc[j]);
    const gb = Math.max(...eb) - Math.min(...eb);
    const ga = Math.max(...ea) - Math.min(...ea);
    if (gb > 0) compress.push(1 - ga / gb);
    const bottom = eb.indexOf(Math.min(...eb));
    bottomGain.push(ea[bottom] - eb[bottom]);
    redistributed.push(lc.reduce((a, x) => a + Math.max(0, x), 0));
    if (eb.some((e) => e < w.rule.F)) floorHelps++;
    // Order kept: the rule is monotonic in earnings (ties allowed).
    if (ids.every((_, a) => ids.every((__, b) => !(eb[a] > eb[b] + 1e-9) || ea[a] >= ea[b] - 1e-9))) predicted++;
  }
  out.push(`Bot calls over ${livesN} lives: ${botCalls} (CALL_BOTS off: only humans call)`);
  out.push(`Finale gap compression (1 - gap after / gap before, earnings since Ep1): ${boot(compress)}`);
  out.push(`Finale change for the bottom earner (coins): ${boot(bottomGain)}`);
  out.push(`Finale coins received by those the rule helps (sum of positive changes): ${boot(redistributed)}`);
  out.push(`Lives where the floor is above someone's earnings: ${pct(floorHelps, livesN)}; lives where the rule keeps the earnings order: ${pct(predicted, livesN)}`);
}
console.log(out.join('\n'));
