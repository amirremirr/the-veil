// V9 (D-235): Episode 4 payoffs under each HireBot policy, forced on the same seeds (the V8 method, sim/v8-ep4-policy.ts).
//   npx tsx sim/v9-ep4-policy.ts --games 400 --players 4 --difficulty NORMAL [--seed v8e4] [--play '{"L4":{...}}'] [--json out.json]
// Each seed is played four times. Everything up to the policy vote is identical (same seed, same bots); the vote
// still happens and is recorded, then the winning policy is overwritten with the forced one before the first policy
// round, as the engine's own resolve would set it (Blind Hiring also gets the pooled belief). Bots only.
// Coins are each player's round money (pay, judge pay, training, childcare share, mistake share, gifts, calls; before
// living cost) over the rounds that run under the policy. Paired differences are per seed. SE = sd / sqrt(n).
// --play merges JSON into PLAY (in memory only, for sweeps); nested L4 keys are merged, not replaced.
import { createInitialState, step } from '../src/engine/engine';
import { currentRules } from '../src/engine/version';
import { baseline4, type P4Round, type P4State } from '../src/engine/play/ep4';
import { PLAY } from '../src/engine/play/params';
import type { Difficulty, GameState } from '../src/engine/types';
import { writeFileSync } from 'node:fs';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '400'));
const n = Number(arg('players', '4')) as 2 | 3 | 4;
const difficulty = arg('difficulty', 'NORMAL') as Difficulty;
const seedBase = arg('seed', 'v8e4');
const over = JSON.parse(arg('play', '{}')) as Record<string, unknown>;
for (const [k, v] of Object.entries(over)) {
  const cur = (PLAY as Record<string, unknown>)[k];
  if (v && typeof v === 'object' && cur && typeof cur === 'object') Object.assign(cur, v);
  else (PLAY as Record<string, unknown>)[k] = v;
}
const POL = ['A', 'B', 'C', 'D'] as const;
type Pol = (typeof POL)[number];

interface WR { c: number; pay: number; trained: boolean }
interface Game {
  ids: string[];
  shape: Record<string, string>;
  care: Record<string, boolean>;
  votes: Record<string, string>;
  won: string;
  coins: Record<string, number>;
  workerRounds: WR[];
  judgeRounds: number[];
  total: number;
  badComplex: number;
}

function play(seed: string, force: Pol): Game {
  const s: GameState = createInitialState({ mode: 'EPISODE', level: 4, ruleset: 'PLAY', nPlayers: n, difficulty, seed, allBots: true } as Parameters<typeof createInitialState>[0]);
  let forced = false;
  let won = '';
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 20000) {
    if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
    const l = s.levelState as P4State;
    if (!forced && l.policyVotes) {
      won = l.policy;
      l.policy = force;
      if (force === 'B') {
        const gs = Object.values(l.groups);
        const nc = gs.filter((g) => g === 'CIRCLE').length;
        l.priors.POOL = (nc * l.priors.CIRCLE + (gs.length - nc) * l.priors.SQUARE) / gs.length;
      }
      forced = true;
    }
  }
  const l = s.levelState as P4State;
  const ids = s.players.map((p) => p.id);
  const after = l.rounds.filter((_r: P4Round, k) => k + 1 > baseline4(s));
  const coins = Object.fromEntries(ids.map((id) => [id, after.reduce((a, r) => a + (r.W[id] ?? 0), 0)]));
  const workerRounds: WR[] = [];
  const judgeRounds: number[] = [];
  let badComplex = 0;
  for (const r of after) {
    badComplex += r.bad.length;
    for (const id of ids) {
      if (id === r.judge) judgeRounds.push(r.W[id]);
      else workerRounds.push({ c: r.W[id], pay: r.jobPay?.[id] ?? NaN, trained: !!r.train[id] });
    }
  }
  return { ids, shape: { ...l.groups }, care: { ...l.care }, votes: { ...(l.policyVotes ?? {}) } as Record<string, string>, won, coins, workerRounds, judgeRounds, total: ids.reduce((a, id) => a + coins[id], 0), badComplex };
}

const ms = (xs: number[]) => {
  const k = xs.length;
  if (!k) return { m: NaN, se: NaN, k };
  const m = xs.reduce((a, b) => a + b, 0) / k;
  const v = k > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (k - 1) : 0;
  return { m, se: Math.sqrt(v / k), k };
};
const fmt = (x: { m: number; se: number }) => (Number.isNaN(x.m) ? 'n/a' : `${x.m.toFixed(1)} ± ${x.se.toFixed(1)}`);

const t0 = Date.now();
const runs: Record<Pol, Game[]> = { A: [], B: [], C: [], D: [] };
for (let g = 0; g < games; g++) for (const p of POL) runs[p].push(play(`${seedBase}-${n}-${difficulty}-${g}`, p));

type GroupFn = (x: Game, id: string) => boolean;
const groups: Array<[string, GroupFn]> = [
  ['Circle', (x, id) => x.shape[id] === 'CIRCLE'],
  ['Square', (x, id) => x.shape[id] === 'SQUARE'],
  ['childcare duty', (x, id) => x.care[id]],
  ['no childcare duty', (x, id) => !x.care[id]],
];
const groupMean = (x: Game, f: GroupFn): number | null => {
  const ids = x.ids.filter((id) => f(x, id));
  return ids.length ? ids.reduce((a, id) => a + x.coins[id], 0) / ids.length : null;
};
const paired = (P: Pol, Q: Pol, f: GroupFn) => {
  const d: number[] = [];
  for (let g = 0; g < games; g++) {
    const a = groupMean(runs[P][g], f);
    const b = groupMean(runs[Q][g], f);
    if (a !== null && b !== null) d.push(a - b);
  }
  return ms(d);
};

const summary: Record<string, unknown> = { n, difficulty, games, seedBase, rules: currentRules('PLAY').rules, play: over };
const out: string[] = [];
out.push(`## Episode 4, ${n} seats, ${difficulty}: ${games} seeds x 4 forced policies; rules ${currentRules('PLAY').rules}; seed ${seedBase}; overrides ${JSON.stringify(over)}`);
out.push('');
out.push(`| Row | ${POL.join(' | ')} |`);
out.push(`|---|${POL.map(() => '---').join('|')}|`);
const rows: Record<string, Record<Pol, { m: number; se: number }>> = {};
const row = (name: string, f: (p: Pol) => { m: number; se: number }) => {
  rows[name] = Object.fromEntries(POL.map((p) => [p, f(p)])) as Record<Pol, { m: number; se: number }>;
  out.push(`| ${name} | ${POL.map((p) => fmt(rows[name][p])).join(' | ')} |`);
};
for (const [name, f] of groups) row(name, (p) => ms(runs[p].map((x) => groupMean(x, f)).filter((v): v is number => v !== null)));
const wr = (p: Pol, t: boolean) => runs[p].flatMap((x) => x.workerRounds.filter((w) => w.trained === t));
row('worker-round coins, trained', (p) => ms(wr(p, true).map((w) => w.c)));
row('worker-round coins, untrained', (p) => ms(wr(p, false).map((w) => w.c)));
row('gap, trained minus untrained (coins)', (p) => { const a = ms(wr(p, true).map((w) => w.c)); const b = ms(wr(p, false).map((w) => w.c)); return { m: a.m - b.m, se: Math.sqrt(a.se ** 2 + b.se ** 2) }; });
row('job pay, trained', (p) => ms(wr(p, true).map((w) => w.pay)));
row('job pay, untrained', (p) => ms(wr(p, false).map((w) => w.pay)));
row('judge-round', (p) => ms(runs[p].flatMap((x) => x.judgeRounds)));
row('training share of worker-rounds (%)', (p) => { const w = runs[p].flatMap((x) => x.workerRounds); return ms(w.map((y) => (y.trained ? 100 : 0))); });
row('untrained complex hires per game', (p) => ms(runs[p].map((x) => x.badComplex)));
row('table total per game', (p) => ms(runs[p].map((x) => x.total)));
summary.rows = rows;

out.push('');
out.push('Each policy against the others, paired on seeds: the group and other policy where this policy is most clearly worse (most negative difference in SE units).');
out.push('');
out.push('| Policy | Worst group | Against | Difference | Worse off by more than 2 SE? |');
out.push('|---|---|---|---|---|');
const worst: Record<string, unknown> = {};
for (const P of POL) {
  let best: { g: string; q: Pol; d: { m: number; se: number } } | null = null;
  for (const [gname, f] of groups) for (const Q of POL) {
    if (Q === P) continue;
    const d = paired(P, Q, f);
    if (!best || d.m / Math.max(1e-9, d.se) < best.d.m / Math.max(1e-9, best.d.se)) best = { g: gname, q: Q, d };
  }
  worst[P] = best;
  out.push(`| ${P} | ${best!.g} | ${best!.q} | ${fmt(best!.d)} | ${best!.d.m < -2 * best!.d.se ? 'yes' : 'NO'} |`);
}
summary.worst = worst;
const totals = POL.map((p) => rows['table total per game'][p].m);
summary.highestTotal = POL[totals.indexOf(Math.max(...totals))];
out.push('');
out.push(`Highest table total: ${summary.highestTotal}`);

const base = runs.A;
const won: Record<string, number> = {};
for (const x of base) won[x.won] = (won[x.won] ?? 0) + 1;
const votes: Record<string, number> = {};
let nv = 0;
for (const x of base) for (const id of x.ids) { votes[x.votes[id]] = (votes[x.votes[id]] ?? 0) + 1; nv++; }
summary.won = Object.fromEntries(POL.map((p) => [p, (won[p] ?? 0) / games]));
summary.voteShare = Object.fromEntries(POL.map((p) => [p, (votes[p] ?? 0) / nv]));
const wonSe = (p: Pol) => { const q = (won[p] ?? 0) / games; return Math.sqrt((q * (1 - q)) / games); };
out.push(`Vote won (share of games, ± SE): ${POL.map((p) => `${p} ${((100 * (won[p] ?? 0)) / games).toFixed(1)}% ± ${(100 * wonSe(p)).toFixed(1)}`).join(', ')}`);
out.push(`Bot votes (share of all votes): ${POL.map((p) => `${p} ${((100 * (votes[p] ?? 0)) / nv).toFixed(1)}%`).join(', ')} (n=${nv})`);
const share = (pred: (x: Game, id: string) => boolean) => {
  const c: Record<string, number> = {};
  let k = 0;
  for (const x of base) for (const id of x.ids) if (pred(x, id)) { c[x.votes[id]] = (c[x.votes[id]] ?? 0) + 1; k++; }
  return `${POL.map((p) => `${p} ${k ? ((100 * (c[p] ?? 0)) / k).toFixed(0) : '-'}%`).join(', ')} (n=${k})`;
};
for (const sh of ['CIRCLE', 'SQUARE']) for (const cr of [true, false]) out.push(`- ${sh === 'CIRCLE' ? 'Circle' : 'Square'}, ${cr ? 'childcare duty' : 'no childcare duty'}: ${share((x, id) => x.shape[id] === sh && x.care[id] === cr)}`);
out.push(`- ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(out.join('\n'));
const j = arg('json', '');
if (j) writeFileSync(j, JSON.stringify(summary, null, 1));
