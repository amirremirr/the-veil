// V15 (D-264): claims and calls from Episode 1 in a life. How often, in one simulated life, does the human seat get
// a claim screen, and a move screen with someone to call? Bots plus one seat played by the auto player (the same
// moves a timed-out human gets). These numbers describe bots and a scripted seat, not people.
//
//   npx tsx sim/v15-verbs.ts --games 200 [--seed v15] [--players 2,3,4] [--difficulty NORMAL] [--arms before,after]
//
// Arms, same seeds:
//   before  the v14 life: claims from Episode 2 and calls from Episode 3 for the human (UI V4, D-206; a hidden claim
//           is "Say nothing", a hidden call is no call), bots call from Episode 3 (CALL_BOTS_LIFE_FROM 3).
//   after   v15: claims and calls from Episode 1 for the human; bots as in params (CALL_BOTS_LIFE_FROM 3).
//   --bots-from 1 runs the after arm with bots calling from Episode 1 too (simulated in V15 and not kept, D-264).
// A claim screen: a round where the human is asked what to tell the table (Episode 1 CLAIM, Episode 2's claim on the
// EFFORT screen, Episode 3 CLAIM while the pool is open, Episode 4 CLAIM; Episode 5 has none, D-233).
// A call chance: a move screen of the human's (Episode 1 VOTE, Episode 2 PRIZE, Episode 3 CHOICE, Episode 4 HIRE
// when the human is the judge) with at least one other player's claim this round to call (Episode 4: "trained").
// All runs skip the near-miss and turning-point replays (RUNPLAN G.2).
import { createInitialState, step, waitingOn, HUMAN_ID } from '../src/engine/engine';
import { autoDecision } from '../src/engine/auto';
import { PLAY } from '../src/engine/play/params';
import { currentRules } from '../src/engine/version';
import type { Difficulty, GameState, Message } from '../src/engine/types';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const games = Number(arg('games', '200'));
const seedBase = arg('seed', 'v15');
const seats = arg('players', '2,3,4').split(',').map(Number) as Array<2 | 3 | 4>;
const diffs = arg('difficulty', 'NORMAL').split(',') as Difficulty[];
const arms = arg('arms', 'before,after').split(',') as Arm[];
type Arm = 'before' | 'after';
const afterBotsFrom = Number(arg('bots-from', String(PLAY.CALL_BOTS_LIFE_FROM)));
/** The v14 life's unlock episodes for the human (UI V4, D-206). */
const BEFORE_FROM = { claim: 2, call: 3 };
const CALL_STEP: Record<number, string> = { 1: 'VOTE', 2: 'PRIZE', 3: 'CHOICE', 4: 'HIRE' };
const CLAIM_STEP: Record<number, string> = { 1: 'CLAIM', 2: 'EFFORT', 3: 'CLAIM', 4: 'CLAIM' };

/** Other players' claims this round that the human could call (the UI's claimantsNow). */
function claimants(s: GameState): string[] {
  const out = new Set<string>();
  for (const m of s.messages as Message[]) {
    if (m.level !== s.levelIndex || m.round !== s.round || m.msg.type !== 'CLAIM' || m.from === HUMAN_ID) continue;
    const value = (m.msg as { value: string }).value;
    if (value === 'SILENT' || (s.levelIndex === 4 && value !== 'TRAINED')) continue;
    out.add(m.from);
  }
  return [...out];
}

/** The human's decision under an arm: in `before`, a hidden claim is "Say nothing" and a hidden call is no call. */
function decide(s: GameState, arm: Arm): unknown {
  const d = autoDecision(s, HUMAN_ID) as Record<string, unknown> | string | boolean | number | null;
  if (arm === 'after') return d;
  const lvl = s.levelIndex;
  const stp = s.phase.step;
  if (lvl < BEFORE_FROM.claim && stp === CLAIM_STEP[lvl]) return lvl === 2 ? { ...(d as object), claim: 'SILENT' } : 'SILENT';
  if (lvl < BEFORE_FROM.call && stp === CALL_STEP[lvl] && d && typeof d === 'object') return { ...d, call: null };
  return d;
}

type Life = { claimScreens: number[]; callChances: number[]; humanCalls: number; botCalls: number; callsOnHuman: number; money: number };

function life(n: 2 | 3 | 4, difficulty: Difficulty, seed: string, arm: Arm): Life {
  PLAY.CALL_BOTS_LIFE_FROM = arm === 'before' ? 3 : afterBotsFrom;
  const s = createInitialState({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: n, difficulty, seed, botSamples: 30, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  const o: Life = { claimScreens: [0, 0, 0, 0, 0, 0], callChances: [0, 0, 0, 0, 0, 0], humanCalls: 0, botCalls: 0, callsOnHuman: 0, money: 0 };
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 50000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      const lvl = s.levelIndex;
      const stp = s.phase.step;
      const claimOn = arm === 'after' || lvl >= BEFORE_FROM.claim;
      const callOn = arm === 'after' || lvl >= BEFORE_FROM.call;
      if (lvl <= 4 && stp === CLAIM_STEP[lvl] && claimOn) o.claimScreens[lvl]++;
      if (lvl <= 4 && stp === CALL_STEP[lvl] && callOn && claimants(s).length > 0) o.callChances[lvl]++;
      const d = decide(s, arm);
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused Ep${lvl} ${stp} ${JSON.stringify(d)}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind} ${s.phase.step}`);
  }
  for (const c of s.play!.calls ?? []) {
    if (c.caller === HUMAN_ID) o.humanCalls++;
    else o.botCalls++;
    if (c.target === HUMAN_ID) o.callsOnHuman++;
  }
  o.money = s.play!.banks[HUMAN_ID];
  return o;
}

const meanSe = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1));
  return { m, se: sd / Math.sqrt(Math.max(1, xs.length)) };
};
const pm = (xs: number[], d = 2) => {
  const g = meanSe(xs);
  return `${g.m.toFixed(d)} ± ${g.se.toFixed(d)}`;
};

const t0 = Date.now();
console.log(`V15 verbs: ${games} lives per cell; seeds ${seedBase}-*; arms ${arms.join(', ')}; after arm: bots call from Episode ${afterBotsFrom}; rules ${currentRules('PLAY').rules}`);
for (const n of seats) {
  for (const d of diffs) {
    console.log(`\n${n} seats ${d}`);
    for (const arm of arms) {
      const lives = Array.from({ length: games }, (_, k) => life(n, d, `${seedBase}-${n}-${d}-${k}`, arm));
      const per = (f: (l: Life) => number) => pm(lives.map(f));
      const byEp = (key: 'claimScreens' | 'callChances') => [1, 2, 3, 4].map((e) => `Ep${e} ${per((l) => l[key][e])}`).join('; ');
      console.log(`  ${arm.padEnd(6)} claim screens per life ${per((l) => l.claimScreens.reduce((a, b) => a + b, 0))} (${byEp('claimScreens')})`);
      console.log(`  ${''.padEnd(6)} call chances per life  ${per((l) => l.callChances.reduce((a, b) => a + b, 0))} (${byEp('callChances')})`);
      console.log(`  ${''.padEnd(6)} calls per life: human ${per((l) => l.humanCalls)}, bots ${per((l) => l.botCalls)}, on the human ${per((l) => l.callsOnHuman)}; human's final bank ${pm(lives.map((l) => l.money), 1)}`);
    }
  }
}
console.log(`\nTime: ${Math.round((Date.now() - t0) / 1000)}s`);
