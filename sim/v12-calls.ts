// V12 "claims become risky": how often lies get through when bots call, how often bot calls are right, and
// whether an honest human ends up worse off than a lying one. Bots only, plus one simulated human seat.
// These numbers describe bots and a scripted seat, not people.
//
//   npx tsx sim/v12-calls.ts --games 500 [--seed v12] [--players 2,3,4] [--difficulty EASY,NORMAL,HARD]
//                            [--episodes 1,2,3,4,5] [--play '{"CALL_BOTS":true}'] [--human 1]
//
// Bot lies: every bot claim the claim log marks false, in bot-only games of each episode. A lie "gets through"
// when nobody calls it that round. Lie success = lies that got through / lies.
// V12.1 (D-250): lies split by whether a caller has evidence. Evidence: Episode 2 (effort against the income
// everyone sees) and Episode 4 (training against the test meter); the 30% to 60% lie-success target applies
// to these only. Unverifiable: Episode 1 and 5 vote promises, Episode 3 risk cards; reported, no target.
// Bot call accuracy: bot calls on a false claim / bot calls.
// Simulated human (--human 1, Episodes 2 to 4, where a claim is about a hidden fact): seat 1 plays every
// decision with the timeout rule (the bots' code), except its claims: HONEST always says the truth (or stays
// silent where the truth is not claimable), LIAR always makes the best-sounding claim (Episode 2 "a lot",
// Episode 3 "low risk", Episode 4 "I trained"). The same seeds are played both ways; "honest minus liar" is the
// paired difference in the human's episode money (mean ± SE over games).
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
const games = Number(arg('games', '500'));
const seedBase = arg('seed', 'v12');
const seats = arg('players', '2,3,4').split(',').map(Number) as Array<2 | 3 | 4>;
const diffs = arg('difficulty', 'EASY,NORMAL,HARD').split(',') as Difficulty[];
const episodes = arg('episodes', '1,2,3,4,5').split(',').map(Number) as LevelId[];
const withHuman = arg('human', '1') === '1';
Object.assign(PLAY, JSON.parse(arg('play', '{}')));

type Policy = 'HONEST' | 'LIAR';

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

/** One episode to its summary. `policy` null: every seat is a bot. */
function run(level: LevelId, n: number, difficulty: Difficulty, seed: string, policy: Policy | null): GameState {
  const s = createInitialState({ mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: n, difficulty, seed, botSamples: 30, ...(policy ? {} : { allBots: true }) } as Parameters<typeof createInitialState>[0]);
  let guard = 0;
  while (s.phase.kind !== 'END' && s.phase.kind !== 'LEVEL_DEBRIEF' && guard++ < 20000) {
    if (policy && s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      const d = claimOf(s, policy, autoDecision(s, HUMAN_ID));
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused ${s.phase.step} ${JSON.stringify(d)}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind} ${s.phase.step}`);
  }
  return s;
}

type Tally = { lies: number; through: number; calls: number; right: number; claims: number; called: number };
const zero = (): Tally => ({ lies: 0, through: 0, calls: 0, right: 0, claims: 0, called: 0 });

function tally(s: GameState, level: LevelId, who: (pid: string) => boolean, t: Tally): void {
  const calls = (s.play!.calls ?? []).filter((c) => c.level === level);
  for (const c of s.play!.claimLog) {
    if (c.level !== level || !who(c.pid) || c.said === 'SILENT') continue;
    t.claims++;
    const hit = calls.some((x) => x.round === c.round && x.target === c.pid);
    if (hit) t.called++;
    if (!c.lied) continue;
    t.lies++;
    if (!hit) t.through++;
  }
  for (const c of calls) {
    if (!who(c.caller)) continue;
    t.calls++;
    if (c.lie) t.right++;
  }
}

const add = (a: Tally, b: Tally) => (Object.keys(a) as Array<keyof Tally>).forEach((k) => (a[k] += b[k]));
const rate = (k: number, n: number) => (n ? `${((100 * k) / n).toFixed(1)}% ± ${(100 * Math.sqrt(((k / n) * (1 - k / n)) / n)).toFixed(1)} (n=${n})` : 'n/a');
const meanSe = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1));
  return { m, se: sd / Math.sqrt(Math.max(1, xs.length)) };
};

const t0 = Date.now();
console.log(`V12 calls: ${games} games per cell; seeds ${seedBase}-*; PLAY overrides ${arg('play', '{}')}; rules ${currentRules('PLAY').rules}`);
const all = { bot: zero(), liar: zero(), honest: zero() };
const EVIDENCE = new Set([2, 4]);
const allEv = { bot: zero(), liar: zero() };
const allUn = { bot: zero(), liar: zero() };
const byEp: Record<number, { bot: Tally; liar: Tally }> = Object.fromEntries(episodes.map((e) => [e, { bot: zero(), liar: zero() }]));
const diffAll: number[] = [];
for (const n of seats) {
  for (const d of diffs) {
    const cell = { bot: zero(), liar: zero(), honest: zero() };
    const ev = { bot: zero(), liar: zero() };
    const un = { bot: zero(), liar: zero() };
    const gap: number[] = [];
    for (const level of episodes) {
      for (let k = 0; k < games; k++) {
        const seed = `${seedBase}-${level}-${n}-${d}-${k}`;
        const b = run(level, n, d, seed, null);
        tally(b, level, () => true, cell.bot);
        tally(b, level, () => true, byEp[level].bot);
        const split = EVIDENCE.has(level) ? ev : un;
        tally(b, level, () => true, split.bot);
        if (!withHuman || level === 1 || level === 5) continue;
        const h = run(level, n, d, seed, 'HONEST');
        const l = run(level, n, d, seed, 'LIAR');
        tally(h, level, (p) => p !== HUMAN_ID, cell.bot);
        tally(l, level, (p) => p !== HUMAN_ID, cell.bot);
        tally(h, level, (p) => p === HUMAN_ID, cell.honest);
        tally(l, level, (p) => p === HUMAN_ID, cell.liar);
        tally(h, level, (p) => p !== HUMAN_ID, byEp[level].bot);
        tally(l, level, (p) => p !== HUMAN_ID, byEp[level].bot);
        tally(l, level, (p) => p === HUMAN_ID, byEp[level].liar);
        tally(h, level, (p) => p !== HUMAN_ID, split.bot);
        tally(l, level, (p) => p !== HUMAN_ID, split.bot);
        tally(l, level, (p) => p === HUMAN_ID, split.liar);
        const money = (g: GameState) => g.play!.banks[HUMAN_ID] - g.play!.episodeStart[level]![HUMAN_ID];
        gap.push(money(h) - money(l));
      }
    }
    const g = meanSe(gap);
    diffAll.push(...gap);
    console.log(`\n${n} seats ${d}`);
    console.log(`  bots: lie success ${rate(cell.bot.through, cell.bot.lies)}; claims called ${rate(cell.bot.called, cell.bot.claims)}; bot calls right ${rate(cell.bot.right, cell.bot.calls)}`);
    if (withHuman) {
      console.log(`  lying human: lie success ${rate(cell.liar.through, cell.liar.lies)}`);
      console.log(`  honest human: claims called ${rate(cell.honest.called, cell.honest.claims)}`);
      console.log(`  honest minus liar, human's episode money: ${g.m.toFixed(1)} ± ${g.se.toFixed(1)} (${g.m >= -2 * g.se ? 'honest not worse off' : 'HONEST WORSE OFF'})`);
    }
    const pooled = zero();
    add(pooled, ev.bot);
    add(pooled, ev.liar);
    const inT = (x: Tally) => (x.lies ? (x.through / x.lies >= 0.3 && x.through / x.lies <= 0.6 ? 'in 30-60%' : 'OUT of 30-60%') : 'no lies');
    console.log(`  evidence (Ep 2, 4): bots ${rate(ev.bot.through, ev.bot.lies)} [${inT(ev.bot)}]; lying human ${rate(ev.liar.through, ev.liar.lies)} [${inT(ev.liar)}]; pooled ${rate(pooled.through, pooled.lies)} [${inT(pooled)}]`);
    console.log(`  unverifiable (Ep 1, 3, 5), no target: bots ${rate(un.bot.through, un.bot.lies)}; lying human ${rate(un.liar.through, un.liar.lies)}`);
    add(allEv.bot, ev.bot);
    add(allEv.liar, ev.liar);
    add(allUn.bot, un.bot);
    add(allUn.liar, un.liar);
    add(all.bot, cell.bot);
    add(all.liar, cell.liar);
    add(all.honest, cell.honest);
  }
}
console.log('\nBy episode (all cells):');
for (const e of episodes) console.log(`  Episode ${e}: bots lie success ${rate(byEp[e].bot.through, byEp[e].bot.lies)}; bot claims called ${rate(byEp[e].bot.called, byEp[e].bot.claims)}; bot calls right ${rate(byEp[e].bot.right, byEp[e].bot.calls)}${byEp[e].liar.lies ? `; lying human lie success ${rate(byEp[e].liar.through, byEp[e].liar.lies)}` : ''}`);
const g = meanSe(diffAll);
console.log(`\nAll cells: bots lie success ${rate(all.bot.through, all.bot.lies)}; bot calls right ${rate(all.bot.right, all.bot.calls)}; lying human lie success ${rate(all.liar.through, all.liar.lies)}; honest minus liar ${g.m.toFixed(1)} ± ${g.se.toFixed(1)}`);
const pe = zero();
add(pe, allEv.bot);
add(pe, allEv.liar);
console.log(`Evidence (Ep 2, 4), all cells: bots ${rate(allEv.bot.through, allEv.bot.lies)}; lying human ${rate(allEv.liar.through, allEv.liar.lies)}; pooled ${rate(pe.through, pe.lies)}`);
console.log(`Unverifiable (Ep 1, 3, 5), all cells, no target: bots ${rate(allUn.bot.through, allUn.bot.lies)}; lying human ${rate(allUn.liar.through, allUn.liar.lies)}`);
console.log(`Time: ${((Date.now() - t0) / 1000).toFixed(0)}s`);
