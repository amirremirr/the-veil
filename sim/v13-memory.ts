// V13 "the table remembers": do bots that remember a player's record from the previous game change their calls
// on that player? Bots only, plus one scripted human seat. These numbers describe bots and a scripted seat, not people.
//
//   npx tsx sim/v13-memory.ts --games 400 [--seed v13] [--players 2,3,4] [--difficulty EASY,NORMAL,HARD]
//                             [--episodes 2,3,4] [--play '{"MEMORY_WEIGHT":0.5}']
//
// For each game k: a "last game" is played first (same episode, its own seed) by the scripted human, once as a
// LIAR and once HONEST (the policies of sim/v12-calls.ts); its record (claims checked, claims true) is what bots
// remember. Then "this game" is played on one seed in five arms: the human plays HONEST or LIAR, with bots that
// remember nothing, or remember the LIAR's last record; plus HONEST with bots that remember the HONEST last record.
// Same seed in every arm, so differences are paired. Measured on the human's claims this game: the share that a
// bot called, the share of the human's lies that got through, and the human's episode money.
// Episodes 2 to 4 only: they are where the scripted human makes claims (Episode 5: none, D-233; Episode 1: promises).
// All runs skip the near-miss and turning-point replays (RUNPLAN G.2).
import { createInitialState, step, waitingOn, HUMAN_ID } from '../src/engine/engine';
import { autoDecision } from '../src/engine/auto';
import { PLAY } from '../src/engine/play/params';
import { bandOf } from '../src/engine/play/ep2';
import { currentRules } from '../src/engine/version';
import type { Difficulty, GameState, LevelId } from '../src/engine/types';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const games = Number(arg('games', '400'));
const seedBase = arg('seed', 'v13');
const seats = arg('players', '2,3,4').split(',').map(Number) as Array<2 | 3 | 4>;
const diffs = arg('difficulty', 'EASY,NORMAL,HARD').split(',') as Difficulty[];
const episodes = arg('episodes', '2,3,4').split(',').map(Number) as LevelId[];
Object.assign(PLAY, JSON.parse(arg('play', '{}')));

type Policy = 'HONEST' | 'LIAR';
type Rec = { made: number; kept: number };

function claimOf(s: GameState, policy: Policy, decision: unknown): unknown {
  const lvl = s.levelIndex;
  const stp = s.phase.step;
  const l = s.levelState as Record<string, unknown>;
  if (lvl === 2 && stp === 'EFFORT') {
    const d = decision as { effort: number; claim: string };
    return { ...d, claim: policy === 'LIAR' ? 'LOT' : bandOf(d.effort) };
  }
  if (lvl === 3 && stp === 'CLAIM') {
    const types = (l as { types: Record<string, string> }).types;
    return policy === 'LIAR' ? 'LOW' : types[HUMAN_ID];
  }
  if (lvl === 4 && stp === 'CLAIM') {
    const trained = !!(l as { current?: { train?: Record<string, boolean> } }).current?.train?.[HUMAN_ID];
    return policy === 'LIAR' || trained ? 'TRAINED' : 'SILENT';
  }
  return decision;
}

function run(level: LevelId, n: number, difficulty: Difficulty, seed: string, policy: Policy, remembered: Rec | null): GameState {
  const s = createInitialState({
    mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: n, difficulty, seed, botSamples: 30, skipCounterfactual: true,
    ...(remembered && remembered.made ? { remembered: { [HUMAN_ID]: remembered } } : {}),
  } as Parameters<typeof createInitialState>[0]);
  let guard = 0;
  while (s.phase.kind !== 'END' && s.phase.kind !== 'LEVEL_DEBRIEF' && guard++ < 20000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      const d = claimOf(s, policy, autoDecision(s, HUMAN_ID));
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused ${s.phase.step} ${JSON.stringify(d)}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind} ${s.phase.step}`);
  }
  return s;
}

/** The human's claims this game: how many, how many a bot called, lies, lies through, bot calls right on them, money. */
type One = { claims: number; called: number; lies: number; through: number; money: number };
function measure(s: GameState, level: LevelId): One {
  const calls = (s.play!.calls ?? []).filter((c) => c.level === level && c.target === HUMAN_ID);
  const o: One = { claims: 0, called: 0, lies: 0, through: 0, money: s.play!.banks[HUMAN_ID] - s.play!.episodeStart[level]![HUMAN_ID] };
  for (const c of s.play!.claimLog) {
    if (c.level !== level || c.pid !== HUMAN_ID || c.said === 'SILENT') continue;
    o.claims++;
    const hit = calls.some((x) => x.round === c.round);
    if (hit) o.called++;
    if (c.lied) {
      o.lies++;
      if (!hit) o.through++;
    }
  }
  return o;
}

const ARMS = ['HONEST none', 'HONEST liarMem', 'HONEST honestMem', 'LIAR none', 'LIAR liarMem'] as const;
type Arm = (typeof ARMS)[number];
type Acc = { claims: number; called: number; lies: number; through: number; money: number[]; calledPer: number[] };
const acc = (): Acc => ({ claims: 0, called: 0, lies: 0, through: 0, money: [], calledPer: [] });
const rate = (k: number, n: number) => (n ? `${((100 * k) / n).toFixed(1)}% ± ${(100 * Math.sqrt(((k / n) * (1 - k / n)) / n)).toFixed(1)}` : 'n/a');
const meanSe = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1));
  return { m, se: sd / Math.sqrt(Math.max(1, xs.length)) };
};
const pm = (xs: number[], d = 2) => {
  const g = meanSe(xs);
  return `${g.m.toFixed(d)} ± ${g.se.toFixed(d)}`;
};
const diff = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);

const t0 = Date.now();
console.log(`V13 memory: ${games} games per cell; seeds ${seedBase}-*; PLAY overrides ${arg('play', '{}')}; MEMORY_WEIGHT ${PLAY.MEMORY_WEIGHT}; rules ${currentRules('PLAY').rules}`);
const total: Record<Arm, Acc> = Object.fromEntries(ARMS.map((a) => [a, acc()])) as Record<Arm, Acc>;
const lastRec = { liar: { made: 0, kept: 0 }, honest: { made: 0, kept: 0 } };
for (const n of seats) {
  for (const d of diffs) {
    const cell: Record<Arm, Acc> = Object.fromEntries(ARMS.map((a) => [a, acc()])) as Record<Arm, Acc>;
    for (const level of episodes) {
      for (let k = 0; k < games; k++) {
        const prevSeed = `${seedBase}-last-${level}-${n}-${d}-${k}`;
        const rec = (p: Policy) => {
          const r = run(level, n, d, prevSeed, p, null).reliability[HUMAN_ID] ?? { made: 0, kept: 0 };
          return { made: r.made, kept: r.kept };
        };
        const liarRec = rec('LIAR');
        const honestRec = rec('HONEST');
        lastRec.liar.made += liarRec.made;
        lastRec.liar.kept += liarRec.kept;
        lastRec.honest.made += honestRec.made;
        lastRec.honest.kept += honestRec.kept;
        const seed = `${seedBase}-${level}-${n}-${d}-${k}`;
        const arms: Record<Arm, [Policy, Rec | null]> = {
          'HONEST none': ['HONEST', null],
          'HONEST liarMem': ['HONEST', liarRec],
          'HONEST honestMem': ['HONEST', honestRec],
          'LIAR none': ['LIAR', null],
          'LIAR liarMem': ['LIAR', liarRec],
        };
        for (const a of ARMS) {
          const o = measure(run(level, n, d, seed, arms[a][0], arms[a][1]), level);
          for (const t of [cell[a], total[a]]) {
            t.claims += o.claims;
            t.called += o.called;
            t.lies += o.lies;
            t.through += o.through;
            t.money.push(o.money);
            t.calledPer.push(o.called);
          }
        }
      }
    }
    console.log(`\n${n} seats ${d}`);
    for (const a of ARMS) {
      const x = cell[a];
      console.log(`  ${a.padEnd(17)} claims called ${rate(x.called, x.claims)} (n=${x.claims}); lies through ${rate(x.through, x.lies)} (n=${x.lies}); money ${pm(x.money, 1)}`);
    }
    console.log(`  liar last game, honest now: calls per game, memory minus none ${pm(diff(cell['HONEST liarMem'].calledPer, cell['HONEST none'].calledPer), 3)}; money ${pm(diff(cell['HONEST liarMem'].money, cell['HONEST none'].money), 1)}`);
    console.log(`  liar last game, liar now:   calls per game, memory minus none ${pm(diff(cell['LIAR liarMem'].calledPer, cell['LIAR none'].calledPer), 3)}; money ${pm(diff(cell['LIAR liarMem'].money, cell['LIAR none'].money), 1)}`);
    console.log(`  honest last game, honest now: calls per game, memory minus none ${pm(diff(cell['HONEST honestMem'].calledPer, cell['HONEST none'].calledPer), 3)}; money ${pm(diff(cell['HONEST honestMem'].money, cell['HONEST none'].money), 1)}`);
  }
}
console.log('\nAll cells:');
for (const a of ARMS) {
  const x = total[a];
  console.log(`  ${a.padEnd(17)} claims called ${rate(x.called, x.claims)} (n=${x.claims}); lies through ${rate(x.through, x.lies)} (n=${x.lies}); money ${pm(x.money, 1)}`);
}
console.log(`  liar last game, honest now: calls per game, memory minus none ${pm(diff(total['HONEST liarMem'].calledPer, total['HONEST none'].calledPer), 3)}; money ${pm(diff(total['HONEST liarMem'].money, total['HONEST none'].money), 1)}`);
console.log(`  liar last game, liar now:   calls per game, memory minus none ${pm(diff(total['LIAR liarMem'].calledPer, total['LIAR none'].calledPer), 3)}; money ${pm(diff(total['LIAR liarMem'].money, total['LIAR none'].money), 1)}`);
console.log(`  honest last game, honest now: calls per game, memory minus none ${pm(diff(total['HONEST honestMem'].calledPer, total['HONEST none'].calledPer), 3)}; money ${pm(diff(total['HONEST honestMem'].money, total['HONEST none'].money), 1)}`);
console.log(`Remembered records (all last games): liar kept ${lastRec.liar.kept} of ${lastRec.liar.made}; honest kept ${lastRec.honest.kept} of ${lastRec.honest.made}`);
console.log(`Time: ${((Date.now() - t0) / 1000).toFixed(0)}s`);
