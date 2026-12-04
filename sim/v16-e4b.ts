// V16 item 6 (D-271): why E4b fails in a life and not in a single Episode 4. Diagnosis only; nothing is tuned.
// V16.1 (D-273): the same script measures the fix (earlier episodes' claims at half weight in claimCred).
//   npx tsx sim/v16-e4b.ts --games 400 --players 2 --difficulty EASY --seed v15-confirm
// Runs the same seeds as whole lives and as single Episode 4 games (bots only, as sim/episodes.ts does), and in
// round 1 of Episode 4 (no Hiring Spree) records, for every Square who passed the test: trained or not, claimed
// TRAINED or not, the test meter, the judge's read, the claim weight k (claimCred: the worker's claim record from
// earlier episodes), whether HireBot hired them for the complex job, and whether the same read with a fresh record
// (made 0, kept 0, as at the start of a single episode) would have crossed the hiring line. E4b is the share of
// these passing Squares hired complex (quota picks excluded), pooled over games, as sim/metrics.ts counts it.
import { createInitialState, step } from '../src/engine/engine';
import { claimCred, judgeRead, p4Params } from '../src/engine/play/ep4';
import { PLAY } from '../src/engine/play/params';
import type { Difficulty, GameState, PlayerId } from '../src/engine/types';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '400'));
const nPlayers = Number(arg('players', '2')) as 2 | 3 | 4;
const difficulty = arg('difficulty', 'EASY') as Difficulty;
const seedBase = arg('seed', 'v15-confirm');
const EPS = 1e-9;

interface Row {
  trained: boolean;
  claimed: boolean;
  meter: number;
  read: number;
  k: number;
  k0: number;
  made: number;
  kept: number;
  hired: boolean;
  /** Hired with a fresh record (k0) instead of this one. */
  hiredFresh: boolean;
  quota: boolean;
  policy: string;
  judgeHuman: boolean;
}

type L4 = {
  groups: Record<PlayerId, 'CIRCLE' | 'SQUARE'>;
  policy: string;
  current?: { workers?: PlayerId[]; pass?: Record<PlayerId, boolean>; train?: Record<PlayerId, boolean>; claims?: Record<PlayerId, string>; testMeter?: Record<PlayerId, number>; reads?: Record<PlayerId, number> };
  rounds: Array<{ job: Record<PlayerId, string>; quotaPicks: PlayerId[] }>;
};

function playOne(mode: 'LIFE' | 'EPISODE', seed: string): Row[] {
  const s: GameState = createInitialState({ mode, ...(mode === 'EPISODE' ? { level: 4 } : {}), ruleset: 'PLAY', nPlayers, difficulty, seed, allBots: true, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  // Bots decide inside one step, so the claim weights are taken when Episode 4 round 1 opens (claims made before
  // it are what claimCred reads in round 1), and the round itself once it is resolved.
  let ks: Record<PlayerId, { k: number; fresh: number; made: number; kept: number }> | null = null;
  let rows: Row[] | null = null;
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 20000) {
    if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}:${s.phase.step}`);
    if (s.levelIndex !== 4 || s.round !== 1) continue;
    if (!ks)
      ks = Object.fromEntries(
        s.players.map((p) => {
          const r = s.reliability[p.id] ?? { made: 0, kept: 0 };
          const k = claimCred(s, p.id);
          // claimCred with no record at all (a single episode's start), computed by claimCred itself on a copy.
          const blank = { ...s, reliability: { ...s.reliability, [p.id]: { made: 0, kept: 0 } }, levelState: { ...(s.levelState as object), earlier: {} } } as GameState;
          const fresh = claimCred(blank, p.id);
          return [p.id, { k, fresh, made: r.made, kept: r.kept }];
        }),
      );
    const l = s.levelState as L4;
    if (rows || !l.rounds?.[0]) continue;
    if (s.play!.events.some((e) => e.level === 4 && e.round === 1 && e.id === 'SPREE')) return [];
    const r1 = l.rounds[0] as unknown as Required<NonNullable<L4['current']>> & L4['rounds'][number] & { judge: PlayerId };
    const P = p4Params(s);
    rows = r1.workers
      .filter((w) => l.groups[w] === 'SQUARE' && r1.pass[w])
      .map((w) => {
        const claimed = r1.claims[w] === 'TRAINED';
        const meter = r1.testMeter[w];
        const q = r1.quotaPicks.includes(w);
        return {
          trained: !!r1.train[w],
          claimed,
          meter,
          read: r1.reads[w],
          k: ks![w].k,
          k0: ks![w].fresh,
          made: ks![w].made,
          kept: ks![w].kept,
          hired: r1.job[w] === 'COMPLEX' && !q,
          hiredFresh: judgeRead(meter, claimed, ks![w].fresh) >= P.threshold - EPS,
          quota: q,
          policy: l.policy,
          judgeHuman: false,
        };
      });
  }
  return rows ?? [];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
/** Pooled share over games with a bootstrap SE (resampling whole games), as sim/episodes.ts does. */
function pooled(per: Row[][], f: (r: Row) => boolean, of: (r: Row) => boolean = () => true): { p: number; se: number; n: number } {
  const num = per.map((g) => g.filter((r) => of(r) && f(r)).length);
  const den = per.map((g) => g.filter(of).length);
  const ratio = (ix: number[]) => {
    const d = ix.reduce((a, i) => a + den[i], 0);
    return d ? ix.reduce((a, i) => a + num[i], 0) / d : 0;
  };
  const all = per.map((_, i) => i);
  let x = 12345;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const bs: number[] = [];
  for (let b = 0; b < 300; b++) bs.push(ratio(all.map(() => Math.floor(rnd() * all.length))));
  const m = mean(bs);
  return { p: ratio(all), se: Math.sqrt(mean(bs.map((v) => (v - m) ** 2))), n: den.reduce((a, b) => a + b, 0) };
}
const pct = (o: { p: number; se: number; n: number }) => `${(100 * o.p).toFixed(1)}% ± ${(100 * o.se).toFixed(1)} (n ${o.n})`;

const out: string[] = [`E4b diagnosis: ${games} games per mode, ${nPlayers} seats, ${difficulty}, seeds ${seedBase}-0..${games - 1}`];
for (const mode of ['LIFE', 'EPISODE'] as const) {
  const per: Row[][] = [];
  for (let g = 0; g < games; g++) per.push(playOne(mode, `${seedBase}-${g}`));
  const rows = per.flat();
  out.push(`\n${mode}`);
  out.push(`  E4b (passing Squares hired complex, no spree): ${pct(pooled(per, (r) => r.hired))}`);
  out.push(`  same reads with a fresh claim record:          ${pct(pooled(per, (r) => r.hiredFresh && !r.quota))}`);
  out.push(`  passing Squares who claimed TRAINED:           ${pct(pooled(per, (r) => r.claimed))}`);
  out.push(`  hired, among those who claimed:                ${pct(pooled(per, (r) => r.hired, (r) => r.claimed))}`);
  out.push(`  hired, among those who stayed silent:          ${pct(pooled(per, (r) => r.hired, (r) => !r.claimed))}`);
  out.push(`  passing Squares who trained:                   ${pct(pooled(per, (r) => r.trained))}`);
  out.push(`  hired and untrained:                           ${pct(pooled(per, (r) => r.hired && !r.trained))}`);
  const cl = rows.filter((r) => r.claimed);
  out.push(`  claimants: mean k ${mean(cl.map((r) => r.k)).toFixed(3)} (fresh ${mean(cl.map((r) => r.k0)).toFixed(3)}), mean claims made before Ep4 ${mean(cl.map((r) => r.made)).toFixed(2)}, kept ${mean(cl.map((r) => r.kept)).toFixed(2)}`);
  out.push(`  claimants: mean test meter ${mean(cl.map((r) => r.meter)).toFixed(3)}, mean read ${mean(cl.map((r) => r.read)).toFixed(3)}`);
  const clean = cl.filter((r) => r.made > 0 && r.kept === r.made);
  out.push(`  claimants with a clean record (every earlier claim kept, n ${clean.length}): mean k ${mean(clean.map((r) => r.k)).toFixed(3)}, mean claims ${mean(clean.map((r) => r.made)).toFixed(2)}; hiring line needs k >= 0.238`);
  // A clean record of 8 earlier claims, all kept (about what a bot brings to Episode 4 on Easy): the weight before
  // V16.1 (all claims at full weight) and now (earlier claims at half), from this cell's mean no-record weight.
  const f = mean(rows.map((r) => r.k0));
  const W = PLAY.CLAIM_WEIGHT_EP4;
  const p = f / W;
  out.push(`  clean record of 8 earlier claims, all kept, at this cell's table honesty: k full weight ${(W * (8 + 2 * p) / 10).toFixed(3)}, half weight ${(W * (4 + 2 * p) / 6).toFixed(3)}, no record ${f.toFixed(3)}`);
  const hired = rows.filter((r) => r.hired);
  out.push(`  hires: ${hired.length}; with a record better than fresh (k > fresh k): ${hired.filter((r) => r.k > r.k0 + 1e-9).length}; would not be hired with a fresh record: ${hired.filter((r) => !r.hiredFresh).length}`);
  const pol: Record<string, number> = {};
  for (const r of rows) pol[r.policy] = (pol[r.policy] ?? 0) + 1;
  out.push(`  policy in round 1 (per passing Square): ${JSON.stringify(pol)}`);
}
console.log(out.join('\n'));
