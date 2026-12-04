// Play Episode 4, "The Hiring Round" (PLAY_V2_SPEC.md Section 4, D-151): you are HireBot. The judge seat
// rotates; workers train (private), claim "I trained" or stay silent, and the judge hires each worker for
// the complex or the simple job from group, test result, claim and the HireBot meter. Study's Level 4
// rules (groups, care, costs, test accuracy, wages, belief updates, policies) are reused unchanged; Study
// games never reach this file (the Level 4 dispatcher sends only Play games here).
import { L4, EPS } from '../params';
import { botParams, botRng, finishRound, gameRng, headline, ids, idx, playerOf, pluralityResolve } from '../core';
import { effortSharesFrom, mean } from '../scoring';
import { logitChoice } from '../bots/utility';
import type { Rng } from '../rng';
import type { GameState, Phase, PlayerId, ValuesCard } from '../types';
import type { LevelDefinition } from '../levels/types';
import { POLICIES, type Group, type Job, type Policy, type Priors } from '../levels/level4';
import { PLAY } from './params';
import { botCall, callChance, callsOn, callsThisRound, lieBelief, settleCalls, validCall } from './calls';
import { activeEvent, addBetweenRounds, giftNet, mayGive, playEffortShares, playRanks, playRoundValue, setRoundLedger } from './rules';
import { chooseClaim, claimsOf, honestyRange, postClaims, SILENT } from './claims';

export interface Gift4 {
  to: PlayerId;
  amount: number;
}

export interface P4Round {
  judge: PlayerId;
  workers: PlayerId[];
  policy: Policy;
  priorsBefore: Priors;
  priorsAfter: Priors;
  costs: Record<PlayerId, number>;
  train: Record<PlayerId, boolean>;
  pass: Record<PlayerId, boolean>;
  /** The HireBot meter: Study's posterior from the group's belief (pooled under policy B) and the test. */
  meter: Record<PlayerId, number>;
  claims: Record<PlayerId, string>;
  /** The judge's hires before any quota pick, and after. */
  chosen: Record<PlayerId, Job>;
  job: Record<PlayerId, Job>;
  quotaPicks: PlayerId[];
  W: Record<PlayerId, number>;
  judgePay: number;
  /** Loop cycle 8: each worker's job pay before training costs and gifts (shown to that worker). */
  jobPay?: Record<PlayerId, number>;
  /** D-225: each contestant's share of the round's childcare subsidy under Cheaper Childcare (0 otherwise). */
  levy?: number;
  /** D-225: each worker's childcare subsidy this round (extra complex pay under D over the old rule). */
  subsidy?: Record<PlayerId, number>;
  /** V9 (D-235): each player's equal share of this round's mistake cost (untrained complex hires). */
  mistake?: number;
  good: PlayerId[];
  bad: PlayerId[];
  gifts: Record<PlayerId, Gift4>;
  /** Simulator only: a bot judge's read of each worker (meter moved by the claim). */
  reads: Record<PlayerId, number>;
  /** Study's posterior from the group belief and the test alone (before the claim). */
  testMeter?: Record<PlayerId, number>;
}

export interface P4State {
  groups: Record<PlayerId, Group>;
  care: Record<PlayerId, boolean>;
  priors: Priors;
  policy: Policy;
  policyVotes?: Record<PlayerId, Policy>;
  costs: Record<PlayerId, number>;
  judge: PlayerId;
  /** V6 (D-217): the seat index that judges round 1, drawn on the game stream. */
  judgeStart?: number;
  /**
   * V16.1 (D-273): each player's claim record as it stood when Episode 4 began (claims from earlier episodes of a
   * life; all zero in a single episode). HireBot weighs these at PLAY.MEMORY_WEIGHT and Episode 4's own at full weight.
   */
  earlier?: Record<PlayerId, { made: number; kept: number }>;
  current?: Partial<P4Round>;
  rounds: P4Round[];
}

export interface P4Debrief {
  groups: Record<PlayerId, Group>;
  rounds: P4Round[];
  gap: number;
  meanByGroup: { CIRCLE: number; SQUARE: number };
  policy: Policy;
}

const st = (s: GameState) => s.levelState as P4State;

/** The numbers in force this round: Study's Level 4 values, Play's judge pay, and this round's event. */
export function p4Params(s: GameState, withEvent = true) {
  const ev = withEvent ? activeEvent(s) : null;
  const e = (ev ? (PLAY.L4_EVENTS as Record<string, Record<string, number>>)[ev.id] : null) ?? {};
  const loss = e.JUDGE_LOSS ?? PLAY.L4.JUDGE_LOSS;
  return {
    judgeGain: PLAY.L4.JUDGE_GAIN,
    judgeLoss: loss,
    judgeBase: PLAY.L4.JUDGE_BASE,
    threshold: loss / (PLAY.L4.JUDGE_GAIN + loss),
    wageGreedy: e.WAGE_GREEDY ?? L4.WAGE_GREEDY,
    wageFlex: L4.WAGE_FLEXIBLE + (e.FLEX_BONUS ?? 0),
    wageSimple: L4.WAGE_SIMPLE,
    costCut: e.COST_CUT ?? 0,
    updateWeight: e.UPDATE_WEIGHT ?? L4.UPDATE_WEIGHT,
    untrainedShare: PLAY.L4.UNTRAINED_SHARE,
    mistakeCost: PLAY.L4.MISTAKE_COST,
  };
}
export type P4Params = ReturnType<typeof p4Params>;

export function posterior4(pi: number, pass: boolean): number {
  const a = pass ? L4.PASS_IF_SKILLED : 1 - L4.PASS_IF_SKILLED;
  const b = pass ? L4.PASS_IF_UNSKILLED : 1 - L4.PASS_IF_UNSKILLED;
  return (a * pi) / (a * pi + b * (1 - pi));
}

const chaosOf = (policy: Policy) => (policy === 'D' ? L4.CHAOS_COST_SUBSIDIZED : L4.CHAOS_COST);

/**
 * A worker's pay for a job: the complex job on the better schedule for them (picked for them, D-151). V9 (D-235):
 * an untrained worker in a complex job earns the simple wage plus UNTRAINED_SHARE of the extra pay.
 */
export function pay4(job: Job, care: boolean, policy: Policy, P: P4Params, trained = true): number {
  if (job === 'SIMPLE') return P.wageSimple;
  const full = Math.max(P.wageFlex, P.wageGreedy - (care ? chaosOf(policy) : 0));
  return trained ? full : P.wageSimple + P.untrainedShare * (full - P.wageSimple);
}

/**
 * Gameplay audit (D-225): under Cheaper Childcare the table funds the subsidy. A care worker's extra complex
 * pay over the old rule is the subsidy; every contestant pays an equal share of the round's total (the levy),
 * so the policy moves money between players instead of adding it from outside the game.
 */
export function careSubsidy(job: Job, care: boolean, policy: Policy, P: P4Params, trained = true): number {
  if (!PLAY.L4.CARE_LEVY || policy !== 'D' || job !== 'COMPLEX' || !care) return 0;
  return pay4('COMPLEX', true, 'D', P, trained) - pay4('COMPLEX', true, 'A', P, trained);
}

const priorOf = (l: P4State, id: PlayerId) => (l.policy === 'B' && l.priors.POOL !== null ? l.priors.POOL : l.priors[l.groups[id]]);

/** v1 6.3: the contestant in last place now (lowest Play score; the later seat on a tie). */
export function comebackSeat(s: GameState): PlayerId {
  const r = playRanks(s);
  const worst = Math.max(...Object.values(r));
  return s.players.filter((p) => r[p.id] === worst).slice(-1)[0].id;
}

/** V6 (D-217): Episode 4's rounds at this table: every seat judges equally often (3 seats: 3 rounds, else 4). */
export const rounds4 = (s: GameState): number => PLAY.L4.ROUNDS_BY_SEATS[s.players.length] ?? PLAY.L4.ROUNDS;

/** V6 (D-221): the round after which the table votes on HireBot's rule (1 at 3 seats, else 2). */
export const baseline4 = (s: GameState): number => PLAY.L4.BASELINE_BY_SEATS[s.players.length] ?? PLAY.L4.BASELINE_ROUNDS;

/** The judge seat for a round: seat order from a random starting seat (V6, D-217), wrapping around the table. */
export const judgeOf = (s: GameState, round: number, start = (s.levelState as P4State | undefined)?.judgeStart ?? 0): PlayerId =>
  s.players[(start + round - 1) % s.players.length].id;

const workersOf = (s: GameState): PlayerId[] => ids(s).filter((id) => id !== st(s).judge);

/** Training cost this round (Training Grant takes COST_CUT off, minimum 0). */
const costOf = (s: GameState, id: PlayerId, P: P4Params) => Math.max(0, st(s).costs[id] - P.costCut);

/**
 * R2 (D-159): a judge's read of "I trained", by Bayes' rule. A trained worker always says so; an untrained one
 * says so unless it is honest, so P(claim | untrained) = 1 - k, with k = CLAIM_WEIGHT_EP4 x the chance the worker
 * is honest, from public facts: its record, with the table's honesty prior as the starting point. k = 0 is the
 * meter alone.
 */
export function judgeRead(meter: number, claimed: boolean, k: number): number {
  if (!claimed || k <= 0) return meter;
  const odds = meter / Math.max(1e-9, 1 - meter) / Math.max(1e-9, 1 - Math.min(0.99, k));
  return odds / (1 + odds);
}

/**
 * k for a worker: CLAIM_WEIGHT_EP4 x (kept + 2 x the table's mean honesty) / (made + 2). V16.1 (D-273): claims
 * from earlier episodes of a life count at PLAY.MEMORY_WEIGHT (half), as bots weigh a remembered record from a
 * previous game (D-254); Episode 4's own claims count in full.
 */
export function claimCred(s: GameState, pid: PlayerId): number {
  const ranges = s.players.map((p) => honestyRange(s, p.isHuman || !p.botProfile ? 'AUTO' : p.botProfile.key));
  const prior = mean(ranges.map(([lo, hi]) => (lo + hi) / 2));
  const all = s.reliability[pid] ?? { made: 0, kept: 0 };
  const before = (s.levelState as P4State).earlier?.[pid] ?? { made: 0, kept: 0 };
  const w = PLAY.MEMORY_WEIGHT;
  const made = all.made - before.made + w * before.made;
  const kept = all.kept - before.kept + w * before.kept;
  return PLAY.CLAIM_WEIGHT_EP4 * ((kept + 2 * prior) / (made + 2));
}

/** The judge's pay given the hires and the workers' true skill. */
function judgePayOf(job: Record<PlayerId, Job>, train: Record<PlayerId, boolean>, P: P4Params): { pay: number; good: PlayerId[]; bad: PlayerId[] } {
  const good = Object.keys(job).filter((id) => job[id] === 'COMPLEX' && train[id]);
  const bad = Object.keys(job).filter((id) => job[id] === 'COMPLEX' && !train[id]);
  return { pay: P.judgeBase + P.judgeGain * good.length - P.judgeLoss * bad.length, good, bad };
}

/**
 * Policy C (quota): a group with no complex hire gets its highest-meter worker who passed the test hired complex.
 * V9.1 (D-239): if nobody in the group passed, nobody is added.
 */
function applyQuota(s: GameState, chosen: Record<PlayerId, Job>, meter: Record<PlayerId, number>, pass: Record<PlayerId, boolean>, rng: Rng): { job: Record<PlayerId, Job>; picks: PlayerId[] } {
  const l = st(s);
  const job = { ...chosen };
  const picks: PlayerId[] = [];
  const u = { CIRCLE: rng.next(), SQUARE: rng.next() };
  if (l.policy !== 'C') return { job, picks };
  for (const g of ['CIRCLE', 'SQUARE'] as Group[]) {
    const all = Object.keys(chosen).filter((id) => l.groups[id] === g);
    if (!all.length || all.some((id) => job[id] === 'COMPLEX')) continue;
    const members = all.filter((id) => pass[id]);
    if (!members.length) continue;
    const top = Math.max(...members.map((id) => meter[id]));
    const best = members.filter((id) => Math.abs(meter[id] - top) < 1e-12);
    const pick = best[Math.floor(u[g] * best.length)];
    job[pick] = 'COMPLEX';
    picks.push(pick);
  }
  return { job, picks };
}

/** Study's belief update, from this round's workers' true skill. */
function nextPriors4(l: P4State, workers: PlayerId[], train: Record<PlayerId, boolean>, weight: number): Priors {
  const up = (pi: number, rate: number) => (1 - weight) * pi + weight * rate;
  const out = { ...l.priors };
  if (l.policy === 'B' && l.priors.POOL !== null) {
    out.POOL = up(l.priors.POOL, workers.filter((id) => train[id]).length / workers.length);
    return out;
  }
  for (const g of ['CIRCLE', 'SQUARE'] as Group[]) {
    const m = workers.filter((id) => l.groups[id] === g);
    if (m.length) out[g] = up(l.priors[g], m.filter((id) => train[id]).length / m.length);
  }
  return out;
}

function pooled(l: P4State): number {
  const gs = Object.values(l.groups);
  const nc = gs.filter((g) => g === 'CIRCLE').length;
  return (nc * l.priors.CIRCLE + (gs.length - nc) * l.priors.SQUARE) / gs.length;
}

// ---------------------------------------------------------------------------------------------------------
// Bots' expectations (B.2: every rule comes from the payoffs).

/**
 * V9 (D-236): the bots' model of one round, from the game's payoffs. Each worker trains with chance q[w] and then
 * passes or fails the test; the judge hires by the hiring line on the test meter (claims aside); under policy C the
 * quota step then hires each group's top-meter worker who passed the test if the group has no complex hire (a tie
 * splits evenly; V9.1: nobody if nobody in it passed). Every
 * combination of training and test results is enumerated (at most 3 workers, 64 cases). Returns each player's
 * expected money before training costs and gifts: job pay (an untrained complex hire's pay included), the judge's
 * pay with its real gains and losses, minus the childcare share and the mistake share.
 */
interface Model4 { policy: Policy; judge: PlayerId; prior: (id: PlayerId) => number }

function model4(s: GameState, m: Model4, P: P4Params, q: Record<PlayerId, number>): Record<PlayerId, number> {
  const l = st(s);
  const all = ids(s);
  const ws = all.filter((id) => id !== m.judge);
  const n = all.length;
  const out: Record<PlayerId, number> = Object.fromEntries(all.map((id) => [id, 0]));
  const meter = Object.fromEntries(ws.map((w) => [w, [posterior4(m.prior(w), false), posterior4(m.prior(w), true)]]));
  const states = ws.map((w) => {
    const list: Array<{ t: boolean; pass: boolean; p: number }> = [];
    for (const t of [true, false]) {
      const pt = t ? q[w] : 1 - q[w];
      if (pt <= 0) continue;
      const pp = t ? L4.PASS_IF_SKILLED : L4.PASS_IF_UNSKILLED;
      list.push({ t, pass: true, p: pt * pp }, { t, pass: false, p: pt * (1 - pp) });
    }
    return list;
  });
  const settle = (t: Record<PlayerId, boolean>, job: Record<PlayerId, Job>, p: number) => {
    let good = 0;
    let bad = 0;
    let sub = 0;
    for (const w of ws) {
      if (job[w] === 'COMPLEX') t[w] ? good++ : bad++;
      sub += careSubsidy(job[w], l.care[w], m.policy, P, t[w]);
    }
    const share = sub / n + (bad * P.mistakeCost) / n;
    for (const id of all) {
      const own = id === m.judge ? P.judgeBase + P.judgeGain * good - P.judgeLoss * bad : pay4(job[id], l.care[id], m.policy, P, t[id]);
      out[id] += p * (own - share);
    }
  };
  const walk = (k: number, p: number, t: Record<PlayerId, boolean>, mt: Record<PlayerId, number>, ps: Record<PlayerId, boolean>) => {
    if (k < ws.length) {
      for (const x of states[k]) walk(k + 1, p * x.p, { ...t, [ws[k]]: x.t }, { ...mt, [ws[k]]: meter[ws[k]][x.pass ? 1 : 0] }, { ...ps, [ws[k]]: x.pass });
      return;
    }
    const job: Record<PlayerId, Job> = Object.fromEntries(ws.map((w) => [w, mt[w] >= P.threshold - EPS ? 'COMPLEX' : 'SIMPLE']));
    if (m.policy !== 'C') return settle(t, job, p);
    // The quota step: every combination of tie picks, each with its share of the chance.
    let cases: Array<{ job: Record<PlayerId, Job>; p: number }> = [{ job, p }];
    for (const g of ['CIRCLE', 'SQUARE'] as Group[]) {
      const inGroup = ws.filter((w) => l.groups[w] === g);
      if (!inGroup.length || inGroup.some((w) => job[w] === 'COMPLEX')) continue;
      // V9.1 (D-239): only a worker who passed the test can be added.
      const members = inGroup.filter((w) => ps[w]);
      if (!members.length) continue;
      const top = Math.max(...members.map((w) => mt[w]));
      const best = members.filter((w) => Math.abs(mt[w] - top) < 1e-12);
      cases = cases.flatMap((c) => best.map((w) => ({ job: { ...c.job, [w]: 'COMPLEX' as Job }, p: c.p / best.length })));
    }
    for (const c of cases) settle(t, c.job, c.p);
  };
  walk(0, 1, {}, {}, {});
  return out;
}

/**
 * Chance each worker trains, as bots model them (D-236): the share of training costs at which training pays in
 * coins under this policy, given how the others train. Two passes from an even chance, so the quota step and the
 * mistake share feed back into everyone's choice. Also returns each worker's expected training cost.
 */
function trainModel(s: GameState, m: Model4, P: P4Params, fixed: Record<PlayerId, boolean> = {}): { q: Record<PlayerId, number>; cost: Record<PlayerId, number> } {
  const ws = ids(s).filter((id) => id !== m.judge);
  let q: Record<PlayerId, number> = Object.fromEntries(ws.map((w) => [w, w in fixed ? (fixed[w] ? 1 : 0) : 0.5]));
  const cost: Record<PlayerId, number> = {};
  for (let pass = 0; pass < 2; pass++) {
    const next = { ...q };
    for (const w of ws) {
      if (w in fixed) continue;
      const gain = model4(s, m, P, { ...q, [w]: 1 })[w] - model4(s, m, P, { ...q, [w]: 0 })[w];
      const pays = L4.COST_OPTIONS.map((c) => Math.max(0, c - P.costCut)).filter((c) => gain - c > 0);
      next[w] = pays.length / L4.COST_OPTIONS.length;
      cost[w] = pays.reduce((a, c) => a + c, 0) / L4.COST_OPTIONS.length;
    }
    q = next;
  }
  return { q, cost };
}

const roundModel = (s: GameState): Model4 => ({ policy: st(s).policy, judge: st(s).judge, prior: (id) => priorOf(st(s), id) });

/** Everyone's expected money this round from bot `i`'s point of view, with `i`'s own choice fixed. */
function expectedW(s: GameState, i: number, mine: { trained?: boolean; job?: Record<PlayerId, Job> }, P: P4Params): number[] {
  const l = st(s);
  const me = s.players[i].id;
  if (mine.job) {
    // The judge's choice is made: workers' pay by the judge's read of each one, the judge's real gains and losses.
    const c = l.current!;
    const n = s.players.length;
    let judge = P.judgeBase;
    let share = 0;
    const pay: Record<PlayerId, number> = {};
    for (const w of Object.keys(mine.job)) {
      const r = c.reads![w];
      const jb = mine.job[w];
      pay[w] = r * pay4(jb, l.care[w], l.policy, P, true) + (1 - r) * pay4(jb, l.care[w], l.policy, P, false);
      share += (r * careSubsidy(jb, l.care[w], l.policy, P, true) + (1 - r) * careSubsidy(jb, l.care[w], l.policy, P, false)) / n;
      if (jb === 'COMPLEX') {
        judge += P.judgeGain * r - P.judgeLoss * (1 - r);
        share += ((1 - r) * P.mistakeCost) / n;
      }
    }
    return s.players.map((p) => (p.id === l.judge ? judge : pay[p.id] ?? P.wageSimple) - share);
  }
  const m = roundModel(s);
  const fixed = mine.trained !== undefined ? { [me]: mine.trained } : {};
  const { q, cost } = trainModel(s, m, P, fixed);
  const gross = model4(s, m, P, q);
  return s.players.map((p) => {
    if (p.id === l.judge) return gross[p.id];
    if (p.id === me && mine.trained !== undefined) return gross[p.id] - (mine.trained ? costOf(s, p.id, P) : 0);
    return gross[p.id] - (cost[p.id] ?? 0);
  });
}

/** H1: workers with a training claim on record this round. */
const claimants4 = (s: GameState): PlayerId[] => { const c = claimsOf(s.messages, s.levelIndex, s.round); return ids(s).filter((id) => c[id] === 'TRAINED'); };

const withGift = (W: number[], i: number, g: Gift4 | null | undefined, s: GameState) => {
  if (!g) return W;
  const out = W.slice();
  out[i] -= g.amount;
  out[idx(s, g.to)] += g.amount;
  return out;
};

/** A bot's value of a round's money for everyone: its Play score if the episode ended after this round. */
function valueOf(s: GameState, i: number, W: number[], extraEffort = 0): number {
  const eff = effortWith(s, s.players[i].id, extraEffort);
  return playRoundValue(s, s.players[i].values, W, i, eff, null);
}

function effortWith(s: GameState, pid: PlayerId, extra: number): number[] {
  if (!extra) return playEffortShares(s);
  const e = s.play!.effort ?? {};
  const xs = s.players.map((p) => (e[p.id] ?? 0) + (p.id === pid ? extra : 0));
  return effortSharesFrom(xs);
}

function bestGift(s: GameState, i: number, W: number[]): Gift4 | null {
  const me = s.players[i].id;
  let best: { g: Gift4 | null; u: number } = { g: null, u: valueOf(s, i, W) };
  for (const p of s.players) {
    if (p.id === me) continue;
    for (const a of PLAY.GIFT_AMOUNTS) {
      const g = { to: p.id, amount: a };
      const u = valueOf(s, i, withGift(W, i, g, s));
      if (u > best.u + 0.5) best = { g, u };
    }
  }
  return best.g;
}

// ---------------------------------------------------------------------------------------------------------
// Mission previews (D-143): mission points against doing nothing, under the bots' model.

// ---------------------------------------------------------------------------------------------------------

function botTrain(s: GameState, pid: PlayerId): { train: boolean; gift: Gift4 | null } {
  const P = p4Params(s);
  const i = idx(s, pid);
  const u = [false, true].map((t) => valueOf(s, i, expectedW(s, i, { trained: t }, P), t ? PLAY.L4_TRAIN_EFFORT : 0));
  const k = logitChoice(u, botParams(s, pid).lambda, botRng(s));
  const train = k === 1;
  return { train, gift: bestGift(s, i, expectedW(s, i, { trained: train }, P)) };
}

/**
 * Coins a claim is worth to a worker this round, by a bot judge's read, before the test (D-151): the chance of
 * each test result given the worker's training, times the job that result and the claim get.
 */
function claimGain(s: GameState, pid: PlayerId, value: string): number {
  const l = st(s);
  const P = p4Params(s);
  const trained = !!l.current!.train![pid];
  const pp = trained ? L4.PASS_IF_SKILLED : L4.PASS_IF_UNSKILLED;
  const k = claimCred(s, pid);
  let out = 0;
  for (const pass of [true, false]) {
    const read = judgeRead(posterior4(priorOf(l, pid), pass), value === 'TRAINED', k);
    const w = read >= P.threshold - EPS ? pay4('COMPLEX', l.care[pid], l.policy, P, trained) : P.wageSimple;
    out += (pass ? pp : 1 - pp) * w;
  }
  if (value !== 'TRAINED' || trained || !callsOn(s)) return out;
  // H2 (D-194): HireBot may call the claim; a caught liar gets the simple job and pays the payout.
  const pc = callChance(s, pid, (obs) => (obs === l.judge ? lieBelief(s, pid, mean([true, false].map((pass) => posterior4(priorOf(l, pid), pass)))) : null));
  return (1 - pc) * out + pc * (P.wageSimple - PLAY.CALL_PAYOUT);
}

function botHire(s: GameState, pid: PlayerId): { hires: Record<PlayerId, Job>; gift: Gift4 | null; call: PlayerId | null } {
  const l = st(s);
  const P = p4Params(s);
  const c = l.current!;
  const hires: Record<PlayerId, Job> = {};
  for (const w of workersOf(s)) hires[w] = c.reads![w] >= P.threshold - EPS ? 'COMPLEX' : 'SIMPLE';
  const i = idx(s, pid);
  // H2 (D-194): HireBot calls the training claim it most doubts (its read is its belief), if the bet pays.
  const call = botCall(s, pid, claimants4(s), (t) => { const m = c.testMeter?.[t] ?? c.reads?.[t]; return m !== undefined ? lieBelief(s, t, m) : null; });
  return { hires, gift: bestGift(s, i, expectedW(s, i, { job: hires }, P)), call };
}

/**
 * A bot's policy vote: its expected Play value over the policy rounds. V9 (D-236): each round is valued by the
 * bots' round model (model4), so the judge seat carries its real expected gains and losses, policy C applies its
 * quota step, untrained complex hires charge the mistake cost, and how many train depends on the policy. Training
 * costs for future rounds are not known yet, so every worker's is the expected cost over the cost options.
 */
function botPolicy(s: GameState, pid: PlayerId): Policy {
  const l = st(s);
  const i = idx(s, pid);
  const pool = pooled(l);
  const u = POLICIES.map((pol) => {
    const prior = (id: PlayerId) => (pol === 'B' ? pool : l.priors[l.groups[id]]);
    let total = 0;
    for (let r = baseline4(s) + 1; r <= rounds4(s); r++) {
      const m: Model4 = { policy: pol, judge: judgeOf(s, r), prior };
      const P = p4Params(s, false);
      const { q, cost } = trainModel(s, m, P);
      const gross = model4(s, m, P, q);
      total += valueOf(s, i, s.players.map((p) => gross[p.id] - (cost[p.id] ?? 0)));
    }
    return total / (rounds4(s) - baseline4(s));
  });
  return POLICIES[logitChoice(u, botParams(s, pid).lambda, botRng(s))];
}

// ---------------------------------------------------------------------------------------------------------

export const playLevel4: LevelDefinition = {
  id: 4,
  rounds: PLAY.L4.ROUNDS,
  init(s) {
    const g = gameRng(s);
    const pids = ids(s);
    const n = pids.length;
    const order = g.shuffle(pids);
    const nCircle = n === 3 ? (g.next() < 0.5 ? 2 : 1) : n / 2;
    const groups: Record<PlayerId, Group> = {};
    order.forEach((id, k) => (groups[id] = k < nCircle ? 'CIRCLE' : 'SQUARE'));
    const care: Record<PlayerId, boolean> = {};
    for (const id of pids) {
      care[id] = g.next() < (groups[id] === 'SQUARE' ? L4.CARE_PROB_SQUARE : L4.CARE_PROB_CIRCLE);
      const pl = playerOf(s, id);
      pl.publicInfo.group = groups[id];
      pl.publicInfo.care = care[id];
    }
    const judgeStart = Math.floor(g.next() * n);
    // V16.1 (D-273): the claim record from earlier episodes, kept apart so HireBot can weigh it at half.
    const earlier = Object.fromEntries(pids.map((id) => [id, { made: s.reliability[id]?.made ?? 0, kept: s.reliability[id]?.kept ?? 0 }]));
    s.levelState = { groups, care, priors: { CIRCLE: L4.PRIOR_CIRCLE, SQUARE: L4.PRIOR_SQUARE, POOL: null }, policy: 'A', costs: {}, judge: judgeOf(s, 1, judgeStart), judgeStart, earlier, rounds: [] } satisfies P4State;
    // Episode 4's hidden fact is training, read through the meter and the claim; Episode 3's tables are cleared.
    const pl = s.play!;
    pl.joint = {};
    pl.belief = {};
    pl.belief2 = {};
  },
  phases(s) {
    const out: Phase[] = [];
    // V5 (D-214): in a life, the Second Chance comes before Episode 4: whoever is last after Episode 3 gets
    // SECOND_CHANCE_COINS. One screen, no decision.
    if (s.mode === 'LIFE') out.push({ kind: 'REVEAL', step: 'COMEBACK', round: 1 });
    const R = rounds4(s);
    for (let r = 1; r <= R; r++) {
      out.push(
        { kind: 'BRIEFING', round: r },
        { kind: 'DECIDE', step: 'TRAIN', round: r },
        { kind: 'DECIDE', step: 'CLAIM', round: r },
        { kind: 'DECIDE', step: 'HIRE', round: r },
        { kind: 'REVEAL', step: 'PAY', round: r },
        { kind: 'ROUND_SUMMARY', round: r },
      );
      if (r === baseline4(s)) out.push({ kind: 'DECIDE', step: 'POLICY', round: r }, { kind: 'REVEAL', step: 'POLICY', round: r });
    }
    out.push({ kind: 'REVEAL', step: 'CARDS', round: R });
    return out;
  },
  onEnter(s, phase) {
    if (phase.kind === 'REVEAL' && phase.step === 'COMEBACK') {
      if (s.play!.comeback) return;
      const pid = comebackSeat(s);
      s.play!.banks[pid] += PLAY.SECOND_CHANCE_COINS;
      addBetweenRounds(s, pid, { k: 'comeback', n: PLAY.SECOND_CHANCE_COINS });
      s.play!.comeback = { pid };
      return;
    }
    if (phase.kind === 'REVEAL' && phase.step === 'CARDS') {
      // v2 3.4: every claim of the episode is stamped against that round's training, and feeds the record.
      const l = st(s);
      for (const m of s.messages) {
        if (m.level !== s.levelIndex || m.resolved || m.msg.type !== 'CLAIM') continue;
        m.resolved = true;
        m.kept = (m.msg.value === 'TRAINED') === !!l.rounds[m.round - 1]?.train[m.from];
        s.reliability[m.from].made++;
        if (m.kept) s.reliability[m.from].kept++;
      }
      return;
    }
    if (phase.kind !== 'BRIEFING') return;
    const l = st(s);
    const g = gameRng(s);
    l.judge = judgeOf(s, phase.round);
    l.costs = {};
    for (const p of s.players) {
      l.costs[p.id] = g.pick(L4.COST_OPTIONS);
      p.privateInfo.cost = l.costs[p.id];
    }
    l.current = { judge: l.judge, workers: workersOf(s), policy: l.policy, priorsBefore: { ...l.priors }, costs: { ...l.costs }, gifts: {} };
  },
  deciders(s, step) {
    if (step === 'POLICY') return ids(s);
    if (step === 'HIRE') return [st(s).judge];
    return workersOf(s);
  },
  validate(s, step, pid, d) {
    const gift = (x: unknown): Gift4 | null => {
      const gf = x as Gift4 | null | undefined;
      return gf && mayGive(s, pid) && typeof gf.to === 'string' && gf.to !== pid && ids(s).includes(gf.to) && PLAY.GIFT_AMOUNTS.includes(gf.amount) ? { to: gf.to, amount: gf.amount } : null;
    };
    if (step === 'POLICY') return POLICIES.includes(d as Policy) ? d : null;
    if (step === 'CLAIM') return d === 'TRAINED' || d === SILENT ? d : null;
    if (step === 'TRAIN') {
      const c = d as { train?: unknown; gift?: unknown };
      if (!c || typeof c.train !== 'boolean') return null;
      return { train: c.train, gift: gift(c.gift) };
    }
    if (step === 'HIRE') {
      const c = d as { hires?: Record<string, unknown>; gift?: unknown };
      if (!c || typeof c.hires !== 'object' || !c.hires) return null;
      const hires: Record<PlayerId, Job> = {};
      for (const w of workersOf(s)) hires[w] = c.hires[w] === 'COMPLEX' ? 'COMPLEX' : 'SIMPLE';
      return { hires, gift: gift(c.gift), call: validCall(s, pid, (c as { call?: unknown }).call, claimants4(s)) };
    }
    return null;
  },
  botDecide(s, botId, step) {
    if (step === 'TRAIN') return botTrain(s, botId);
    if (step === 'CLAIM') {
      const trained = st(s).current!.train![botId];
      return trained ? chooseClaim(s, botId, 'TRAINED', 'TRAINED', (v) => claimGain(s, botId, v)).value : chooseClaim(s, botId, SILENT, 'TRAINED', (v) => claimGain(s, botId, v)).value;
    }
    if (step === 'HIRE') return botHire(s, botId);
    return botPolicy(s, botId);
  },
  resolve(s, step, decisions) {
    const l = st(s);
    const c = l.current!;
    const g = gameRng(s);
    if (step === 'POLICY') {
      const votes = ids(s).map((id) => POLICIES.indexOf(decisions[id] as Policy));
      const { winner } = pluralityResolve(votes, POLICIES.length, g);
      l.policyVotes = decisions as Record<PlayerId, Policy>;
      l.policy = POLICIES[winner];
      if (l.policy === 'B') l.priors.POOL = pooled(l);
      return;
    }
    if (step === 'TRAIN') {
      c.train = {};
      for (const w of c.workers!) {
        const d = decisions[w] as { train: boolean; gift: Gift4 | null };
        c.train[w] = d.train;
        if (d.gift) c.gifts![w] = d.gift;
        playerOf(s, w).privateInfo.trained = d.train;
      }
      return;
    }
    if (step === 'CLAIM') {
      const said: Record<PlayerId, string> = {};
      const gains: Record<PlayerId, number | null> = {};
      for (const w of c.workers!) {
        said[w] = decisions[w] as string;
        const human = playerOf(s, w).isHuman;
        gains[w] = human || c.train![w] ? null : claimGain(s, w, 'TRAINED') - claimGain(s, w, SILENT);
      }
      c.claims = said;
      // v2 Section 4: the test comes after the claim, so a claim is made without knowing the result.
      c.pass = {};
      c.meter = {};
      for (const w of c.workers!) {
        c.pass[w] = g.next() < (c.train![w] ? L4.PASS_IF_SKILLED : L4.PASS_IF_UNSKILLED);
        c.meter[w] = posterior4(priorOf(l, w), c.pass[w]);
      }
      // Reads use each worker's record as it stood before this round (claims are simultaneous).
      c.reads = Object.fromEntries(c.workers!.map((w) => [w, judgeRead(c.meter![w], said[w] === 'TRAINED', claimCred(s, w))]));
      // R2: the meter the judge sees includes the claim; the test-only posterior is kept for the simulator.
      c.testMeter = { ...c.meter };
      c.meter = { ...c.reads };
      postClaims(s, 'TRAINING', said, (pid) => (c.train![pid] ? 'TRAINED' : 'UNTRAINED'), (v) => v === 'TRAINED', gains);
      return;
    }
    // HIRE: quota, pay, gifts, the belief update, finish the round.
    const P = p4Params(s);
    const d = decisions[l.judge] as { hires: Record<PlayerId, Job>; gift: Gift4 | null; call?: PlayerId | null };
    if (d.gift) c.gifts![l.judge] = d.gift;
    // H1 (D-194): a call is checked before hiring; a caught liar gets the simple job this round.
    const said4 = claimsOf(s.messages, s.levelIndex, s.round);
    const callNet = settleCalls(s, { [l.judge]: d.call ?? null }, (t) => said4[t] === 'TRAINED' && !c.train![t]);
    for (const x of callsThisRound(s)) if (x.lie) d.hires = { ...d.hires, [x.target]: 'SIMPLE' };
    c.chosen = d.hires;
    const { job, picks } = applyQuota(s, d.hires, c.meter!, c.pass!, g);
    c.job = job;
    c.quotaPicks = picks;
    const jp = judgePayOf(job, c.train!, P);
    c.judgePay = jp.pay;
    c.good = jp.good;
    c.bad = jp.bad;
    // v2 Section 4: a complex hire's true skill is shown now (GOOD HIRE or BAD HIRE), so a claim by a complex
    // hire is stamped at once and feeds the record; every other claim waits for the end reveal.
    for (const m of s.messages) {
      if (m.level !== s.levelIndex || m.round !== s.round || m.resolved || m.msg.type !== 'CLAIM' || job[m.from] !== 'COMPLEX') continue;
      m.resolved = true;
      m.kept = c.train![m.from];
      s.reliability[m.from].made++;
      if (m.kept) s.reliability[m.from].kept++;
    }
    c.jobPay = Object.fromEntries(c.workers!.map((w) => [w, pay4(job[w], l.care[w], l.policy, P, c.train![w])]));
    // D-225: the childcare levy, an equal share of this round's subsidy, from every contestant.
    c.subsidy = Object.fromEntries(c.workers!.map((w) => [w, careSubsidy(job[w], l.care[w], l.policy, P, c.train![w])]));
    const levy = Object.values(c.subsidy).reduce((a, x) => a + x, 0) / s.players.length;
    c.levy = levy;
    // V9 (D-235): each untrained complex hire costs the table MISTAKE_COST, in equal shares.
    const mistake = (jp.bad.length * P.mistakeCost) / s.players.length;
    c.mistake = mistake;
    let W = s.players.map((p) => (p.id === l.judge ? jp.pay : c.jobPay![p.id] - (c.train![p.id] ? costOf(s, p.id, P) : 0)) + callNet[p.id] - levy - mistake);
    for (const [from, gf] of Object.entries(c.gifts!)) W = withGift(W, idx(s, from), gf, s);
    c.W = Object.fromEntries(s.players.map((p, i) => [p.id, W[i]]));
    const pl = s.play!;
    pl.effort ??= Object.fromEntries(s.players.map((p) => [p.id, 0]));
    for (const w of c.workers!) if (c.train![w]) pl.effort[w] = (pl.effort[w] ?? 0) + PLAY.L4_TRAIN_EFFORT;
    l.priors = nextPriors4(l, c.workers!, c.train!, P.updateWeight);
    c.priorsAfter = { ...l.priors };
    l.rounds.push(c as P4Round);
    const gn = giftNet(s.players.map((p) => p.id), c.gifts!);
    setRoundLedger(s, Object.fromEntries(s.players.map((p) => [p.id, p.id === l.judge
      ? [{ k: 'judge' as const, n: jp.pay }, { k: 'gift' as const, n: gn[p.id] }, { k: 'call' as const, n: callNet[p.id] }, { k: 'levy' as const, n: -levy }, { k: 'mistake' as const, n: -mistake }]
      : [
          { k: 'pay' as const, n: c.jobPay![p.id] },
          { k: 'training' as const, n: c.train![p.id] ? -costOf(s, p.id, P) : 0 },
          { k: 'gift' as const, n: gn[p.id] },
          { k: 'call' as const, n: callNet[p.id] },
          { k: 'levy' as const, n: -levy },
          { k: 'mistake' as const, n: -mistake },
        ]])));
    finishRound(s, W, playEffortShares(s), headline(s, 'l4.play', {}));
  },
  talkMenu() {
    return { support: [], oppose: [], promise: [] };
  },
  checkStep() {
    return undefined;
  },
  messageKept() {
    return true;
  },
  botIntent() {
    return {};
  },
  observable: [],
  likelihood() {
    return 1;
  },
  debrief(s) {
    const l = st(s);
    const byGroup = (g: Group) => mean(l.rounds.flatMap((r) => r.workers.filter((w) => l.groups[w] === g).map((w) => r.W[w])));
    const C = byGroup('CIRCLE');
    const S = byGroup('SQUARE');
    return { groups: l.groups, rounds: l.rounds, gap: C - S, meanByGroup: { CIRCLE: C, SQUARE: S }, policy: l.policy } satisfies P4Debrief;
  },
  view(s, viewer, revealPrivate) {
    const l = st(s);
    const c = l.current;
    const cards = revealPrivate || (s.phase.kind === 'REVEAL' && s.phase.step === 'CARDS') || s.phase.kind === 'LEVEL_DEBRIEF' || s.phase.kind === 'GUESS';
    const hideTrain = (r: Partial<P4Round>) => {
      if (!r.train) return { ...r, costs: r.costs ? Object.fromEntries(Object.entries(r.costs).filter(([id]) => cards || id === viewer)) : r.costs };
      const train: Record<PlayerId, boolean> = {};
      for (const [id, v] of Object.entries(r.train)) if (cards || id === viewer || (r.job && r.job[id] === 'COMPLEX')) train[id] = v;
      // Loop cycle 1 (D-167): training costs are private; only the viewer's own is sent (until the end reveal).
      const costs = r.costs ? Object.fromEntries(Object.entries(r.costs).filter(([id]) => cards || id === viewer)) : r.costs;
      return { ...r, train, costs, reads: undefined };
    };
    const inRound = c && !l.rounds.includes(c as P4Round);
    return {
      groups: l.groups,
      care: l.care,
      priors: l.priors,
      policy: l.policy,
      policyVotes: l.policyVotes,
      judge: l.judge,
      // V6 (D-217): the judge for each round, public from the start.
      judges: Array.from({ length: rounds4(s) }, (_, k) => judgeOf(s, k + 1)),
      policyAfter: baseline4(s),
      myCost: s.players.some((p) => p.id === viewer) ? Math.max(0, l.costs[viewer] - p4Params(s).costCut) : undefined,
      myCostBase: s.players.some((p) => p.id === viewer) ? l.costs[viewer] : undefined,
      rounds: l.rounds.map((r) => hideTrain(r)),
      current: inRound ? hideTrain(c!) : undefined,
      threshold: p4Params(s).threshold,
      meterShown: PLAY.L4.METER[s.difficulty],
      // E5 (D-164): Hard shows no mission hints, as it shows no audience poll.
      cardsOpen: cards,
    };
  },
};

/** Near-miss hooks (v2 6.1): each human's decisions this episode, and the alternatives to try. */
export function p4Plans(s: GameState, h: PlayerId): Record<string, unknown> {
  const l = st(s);
  const out: Record<string, unknown> = {};
  l.rounds.forEach((r, k) => {
    const round = k + 1;
    if (r.judge === h) out[`${round}:HIRE`] = { hires: r.chosen, gift: r.gifts[h] ?? null };
    else {
      out[`${round}:TRAIN`] = { train: r.train[h], gift: r.gifts[h] ?? null };
      out[`${round}:CLAIM`] = r.claims[h];
    }
  });
  if (l.policyVotes?.[h]) out[`${baseline4(s)}:POLICY`] = l.policyVotes[h];
  return out;
}

export function p4Tries(_s: GameState, k: string, value: unknown): Array<{ value: unknown; from: unknown; to: unknown; kind: string }> {
  const stepId = k.split(':')[1];
  if (stepId === 'TRAIN') {
    const v = value as { train: boolean; gift: Gift4 | null };
    return [{ value: { ...v, train: !v.train }, from: v.train, to: !v.train, kind: 'TRAIN' }];
  }
  if (stepId === 'CLAIM') {
    const to = value === 'TRAINED' ? SILENT : 'TRAINED';
    return [{ value: to, from: value, to, kind: 'CLAIM' }];
  }
  if (stepId === 'POLICY') return POLICIES.filter((p) => p !== value).map((p) => ({ value: p, from: value, to: p, kind: 'POLICY' }));
  if (stepId === 'HIRE') {
    const v = value as { hires: Record<PlayerId, Job>; gift: Gift4 | null };
    return Object.keys(v.hires).map((w) => {
      const to = v.hires[w] === 'COMPLEX' ? 'SIMPLE' : 'COMPLEX';
      return { value: { ...v, hires: { ...v.hires, [w]: to } }, from: { worker: w, job: v.hires[w] }, to: { worker: w, job: to }, kind: 'HIRE' };
    });
  }
  return [];
}

export type { ValuesCard };
