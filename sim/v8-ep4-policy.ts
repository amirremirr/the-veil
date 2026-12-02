// V8 task 1 (measurement only): Episode 4 payoffs under each HireBot policy, forced on the same seeds.
//   npx tsx sim/v8-ep4-policy.ts --games 400 --players 4 --difficulty NORMAL [--seed v8e4]
// Each seed is played four times. Everything up to the policy vote is identical (same seed, same bots); the
// vote still happens (bots' votes are recorded), then the simulator overwrites the winning policy with the forced
// one before the first policy round, exactly as the engine's own resolve would set it (Blind Hiring also gets the
// pooled belief). No game rule, parameter or engine file is changed. Bots only: these numbers describe the bots.
// Coins are each contestant's round money (pay, judge pay, training, levy, gifts, calls; before living cost),
// summed over the rounds that run under the policy. Paired differences are per seed; SE = sd / sqrt(n).
import { createInitialState, step } from '../src/engine/engine';
import { currentRules } from '../src/engine/version';
import { baseline4, type P4Round, type P4State } from '../src/engine/play/ep4';
import type { Difficulty, GameState } from '../src/engine/types';
import { botParams } from '../src/engine/core';
import { playEffortShares, playRoundValue } from '../src/engine/play/rules';
import { logitProbs } from '../src/engine/bots/utility';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '400'));
const n = Number(arg('players', '4')) as 2 | 3 | 4;
const difficulty = arg('difficulty', 'NORMAL') as Difficulty;
const seedBase = arg('seed', 'v8e4');
const POL = ['A', 'B', 'C', 'D'] as const;
type Pol = (typeof POL)[number];

interface Game {
  ids: string[];
  shape: Record<string, string>;
  care: Record<string, boolean>;
  values: Record<string, string>;
  votes: Record<string, string>;
  won: string;
  /** Per player: coins over the policy rounds. */
  coins: Record<string, number>;
  /** Worker-rounds and judge-rounds in the policy rounds: [coins, trained?] or judge. */
  workerRounds: Array<{ c: number; trained: boolean }>;
  judgeRounds: number[];
  total: number;
  /** Each bot's value of this run's outcome: its own values trait over the per-round mean coins of everyone. */
  value: Record<string, number>;
  lambda: Record<string, number>;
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
  const workerRounds: Game['workerRounds'] = [];
  const judgeRounds: number[] = [];
  for (const r of after) {
    for (const id of ids) {
      if (id === r.judge) judgeRounds.push(r.W[id]);
      else workerRounds.push({ c: r.W[id], trained: !!r.train[id] });
    }
  }
  const perRound = ids.map((id) => coins[id] / Math.max(1, after.length));
  const eff = playEffortShares(s);
  const value = Object.fromEntries(s.players.map((p, i) => [p.id, playRoundValue(s, p.values, perRound, i, eff, null)]));
  const lambda = Object.fromEntries(ids.map((id) => [id, botParams(s, id).lambda]));
  return {
    value,
    lambda,
    ids,
    shape: { ...l.groups },
    care: { ...l.care },
    values: Object.fromEntries(s.players.map((p) => [p.id, p.values])),
    votes: { ...(l.policyVotes ?? {}) } as Record<string, string>,
    won,
    coins,
    workerRounds,
    judgeRounds,
    total: ids.reduce((a, id) => a + coins[id], 0),
  };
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

// Groups: a per-game mean over the players in that group (games with nobody in it are skipped).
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

const out: string[] = [];
out.push(`## Episode 4, ${n} seats, ${difficulty}: ${games} seeds x 4 forced policies; rules ${currentRules('PLAY').rules}`);
out.push('');
out.push('Mean coins per player over the policy rounds (mean ± SE over games):');
out.push('');
out.push(`| Group | ${POL.join(' | ')} |`);
out.push(`|---|${POL.map(() => '---').join('|')}|`);
for (const [name, f] of groups) out.push(`| ${name} | ${POL.map((p) => fmt(ms(runs[p].map((x) => groupMean(x, f)).filter((v): v is number => v !== null)))).join(' | ')} |`);
out.push(`| worker-round, trained | ${POL.map((p) => fmt(ms(runs[p].flatMap((x) => x.workerRounds.filter((w) => w.trained).map((w) => w.c))))).join(' | ')} |`);
out.push(`| worker-round, untrained | ${POL.map((p) => fmt(ms(runs[p].flatMap((x) => x.workerRounds.filter((w) => !w.trained).map((w) => w.c))))).join(' | ')} |`);
out.push(`| judge-round | ${POL.map((p) => fmt(ms(runs[p].flatMap((x) => x.judgeRounds)))).join(' | ')} |`);
out.push(`| share of worker-rounds trained | ${POL.map((p) => { const w = runs[p].flatMap((x) => x.workerRounds); return `${((100 * w.filter((y) => y.trained).length) / w.length).toFixed(1)}%`; }).join(' | ')} |`);
out.push(`| table total per game | ${POL.map((p) => fmt(ms(runs[p].map((x) => x.total)))).join(' | ')} |`);
out.push('');
out.push('Paired difference, B minus each other policy, same seeds (negative = the group is worse off under B):');
out.push('');
out.push('| Group | B - A | B - C | B - D |');
out.push('|---|---|---|---|');
for (const [name, f] of [...groups, ['everyone', () => true] as [string, GroupFn]]) {
  const cells = (['A', 'C', 'D'] as Pol[]).map((o) => {
    const d: number[] = [];
    for (let g = 0; g < games; g++) {
      const b = groupMean(runs.B[g], f);
      const x = groupMean(runs[o][g], f);
      if (b !== null && x !== null) d.push(b - x);
    }
    return fmt(ms(d));
  });
  out.push(`| ${name} | ${cells.join(' | ')} |`);
}
// The vote (identical in every forced run of a seed: it happens before the policy is forced).
const base = runs.A;
const share = (pred: (x: Game, id: string) => boolean) => {
  const c: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let k = 0;
  for (const x of base) for (const id of x.ids) if (pred(x, id)) { c[x.votes[id]] = (c[x.votes[id]] ?? 0) + 1; k++; }
  return `${POL.map((p) => `${p} ${k ? ((100 * c[p]) / k).toFixed(0) : '-'}%`).join(', ')} (n=${k})`;
};
out.push('');
out.push('Bot votes by type (the vote before forcing):');
out.push('');
const won: Record<string, number> = {};
for (const x of base) won[x.won] = (won[x.won] ?? 0) + 1;
out.push(`- Policy that won the vote: ${POL.map((p) => `${p} ${((100 * (won[p] ?? 0)) / games).toFixed(1)}%`).join(', ')}`);
out.push(`- All bots: ${share(() => true)}`);
for (const sh of ['CIRCLE', 'SQUARE']) for (const cr of [true, false]) out.push(`- ${sh === 'CIRCLE' ? 'Circle' : 'Square'}, ${cr ? 'childcare duty' : 'no childcare duty'}: ${share((x, id) => x.shape[id] === sh && x.care[id] === cr)}`);
for (const v of ['EGOIST', 'RAWLSIAN', 'UTILITARIAN', 'MERITOCRAT']) out.push(`- values trait ${v}: ${share((x, id) => x.values[id] === v)}`);
// Did each bot vote for the policy that, on its own seed, paid it most in the forced runs?
let best = 0;
let tot = 0;
for (let g = 0; g < games; g++) for (const id of base[g].ids) {
  const pay = POL.map((p) => runs[p][g].coins[id]);
  const top = POL[pay.indexOf(Math.max(...pay))];
  tot++;
  if (base[g].votes[id] === top) best++;
}
out.push(`- Bots whose vote matched the policy that paid them most on their own seed (realized, all four forced): ${((100 * best) / tot).toFixed(1)}% (chance 25%)`);
// Counterfactual: the same logit rule, but each bot values each policy by what that policy actually paid
// everyone on its own seed (realized outcome, one draw), instead of by the engine's simplified expectation.
const cf: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
let cfN = 0;
for (let g = 0; g < games; g++) for (const id of base[g].ids) {
  const u = POL.map((p) => runs[p][g].value[id]);
  logitProbs(u, base[g].lambda[id]).forEach((q, k) => (cf[POL[k]] += q));
  cfN++;
}
out.push(`- Counterfactual vote share if bots valued policies by realized outcomes (same values traits and logit): ${POL.map((p) => `${p} ${((100 * cf[p]) / cfN).toFixed(1)}%`).join(', ')}`);
out.push(`- ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(out.join('\n'));
