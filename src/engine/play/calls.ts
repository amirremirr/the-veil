// H1 to H2: "Call it", the fifth verb (v2 Section 3.7, D-194). After the claims are shown, a contestant may
// stake PLAY.CALL_STAKE on one other contestant's claim this round. The claim is checked at once and the
// result is public: a lie pays the caller PLAY.CALL_PAYOUT (the stake comes back) and is stamped CAUGHT; a
// true claim costs the caller the stake, paid to the claimant, and is stamped CALLED WRONG. Each episode
// says what a caught lie means there (calls.ts only handles the money, the stamps, the record and the bots).
import { reliabilityOf } from '../core';
import { hashString } from '../rng';
import { honestyRange } from './claims';
import type { GameState, PlayerId } from '../types';
import { PLAY } from './params';
import { isPlay, playEffortShares, playRoundValue } from './rules';
import type { CallRecord } from './types';

export const callsOn = (s: GameState): boolean => isPlay(s) && PLAY.CALL_ENABLED;

/** V12 (D-248): a call's stake size: S, N or L ("target#L"). Without confidence stakes every call is N. */
export type StakeSize = 'S' | 'N' | 'L';

/** The target and stake size of a call value ("ugo" or "ugo#L"). */
export function parseCall(x: string): { target: PlayerId; size: StakeSize } {
  const [target, z] = x.split('#');
  return { target, size: PLAY.CALL_STAKES_ON && (z === 'S' || z === 'L') ? z : 'N' };
}

/** The coins a call stakes, and what a caught lie pays (the same ratio as CALL_PAYOUT / CALL_STAKE). */
export function stakeOf(size: StakeSize): { stake: number; payout: number } {
  const stake = PLAY.CALL_STAKES_ON ? PLAY.CALL_STAKES[size] : PLAY.CALL_STAKE;
  return { stake, payout: (stake * PLAY.CALL_PAYOUT) / PLAY.CALL_STAKE };
}

/** A call decision field, validated: another contestant with a claim on record this round (and a stake size when confidence stakes are on), or null. */
export function validCall(s: GameState, caller: PlayerId, x: unknown, claimants: readonly PlayerId[]): PlayerId | null {
  if (!callsOn(s) || typeof x !== 'string') return null;
  const { target, size } = parseCall(x);
  if (target === caller || !claimants.includes(target)) return null;
  return size === 'N' ? target : `${target}#${size}`;
}

/**
 * Settle this round's calls. `isLie(target)` says whether the target's claim was false. Returns each
 * contestant's money from calls (to add to the round's W and the ledger). Marks the claim checked in the
 * public record (a caught lie counts as a broken word) and logs every call for stamps and the Receipts.
 */
export function settleCalls(s: GameState, calls: Record<PlayerId, PlayerId | null | undefined>, isLie: (target: PlayerId) => boolean, markRecord = true): Record<PlayerId, number> {
  const net: Record<PlayerId, number> = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  if (!callsOn(s)) return net;
  const pl = s.play!;
  pl.calls ??= [];
  const checked = new Set<PlayerId>();
  for (const p of s.players) {
    const call = calls[p.id];
    if (!call) continue;
    const { target, size } = parseCall(call);
    const { stake, payout } = stakeOf(size);
    const lie = isLie(target);
    if (lie) {
      net[p.id] += payout;
      net[target] -= payout;
    } else {
      net[p.id] -= stake;
      net[target] += stake;
    }
    const rec: CallRecord = { level: s.levelIndex, round: s.round, caller: p.id, target, lie, ...(PLAY.CALL_STAKES_ON ? { stake } : {}) };
    pl.calls.push(rec);
    checked.add(target);
  }
  // The checked claim enters the public record now (once, however many callers).
  if (markRecord) for (const m of s.messages) {
    if (m.level !== s.levelIndex || m.round !== s.round || m.resolved || m.msg.type !== 'CLAIM' || !checked.has(m.from)) continue;
    m.resolved = true;
    m.kept = !isLie(m.from);
    s.reliability[m.from].made++;
    if (m.kept) s.reliability[m.from].kept++;
  }
  return net;
}

/** This round's calls so far (for stamps and screens). */
export function callsThisRound(s: GameState): CallRecord[] {
  return (s.play?.calls ?? []).filter((c) => c.level === s.levelIndex && c.round === s.round);
}

/** The value of one coin of own money to contestant i now, in Play points (to price stakes for claims). */
export function coinValue(s: GameState, i: number): number {
  const W0 = s.players.map(() => 0);
  const W1 = W0.slice();
  W1[i] += 1;
  const card = s.players[i].values;
  const eff = playEffortShares(s);
  return Math.max(1e-6, playRoundValue(s, card, W1, i, eff) - playRoundValue(s, card, W0, i, eff));
}

/** V12 (D-247): a seat's call rule (a human's, for predicting calls, is AUTO). */
export function callRule(s: GameState, pid: PlayerId): { line: number; soft: number; suspect: number } {
  const p = s.players.find((q) => q.id === pid);
  const r = PLAY.CALL_RULE[!p || p.isHuman || !p.botProfile ? 'AUTO' : p.botProfile.key] ?? PLAY.CALL_RULE.AUTO;
  return { line: r.line === 'EV' ? PLAY.CALL_STAKE / (PLAY.CALL_STAKE + PLAY.CALL_PAYOUT) : r.line, soft: r.soft ?? 0, suspect: r.suspect?.[s.levelIndex] ?? 1 };
}

/** The belief `p` that a claim is false, as a seat with suspicion `k` reads it (the odds of "false" times k). */
const suspectOf = (p: number, k: number) => (k === 1 ? p : (k * p) / (k * p + 1 - p));

/** The chance a seat with this rule calls a claim it doubts with belief `p` (0 or 1 for a hard line). */
function callProb(rule: { line: number; soft: number }, p: number): number {
  if (rule.soft <= 0) return p > rule.line + 1e-9 ? 1 : 0;
  return 1 / (1 + Math.exp(-(p - rule.line) / rule.soft));
}

/**
 * V12 (D-247): a bot's call. For each other contestant with a claim this round, its own belief that the claim is
 * false (`pFalse`: its own beliefs, the speaker's public personality and public record), read through its
 * personality's suspicion. It looks at the claim it most doubts and calls it by its personality's rule
 * (CALL_RULE): a hard line, or a chance that rises with its doubt, drawn from a hash of the seed and the moment,
 * so no random stream moves. With confidence stakes it stakes by that belief (CALL_SIZE_AT).
 */
/** V12 (D-247): whether bots call now (in a life, only from the episode where calling is first shown). */
export const botsCallNow = (s: GameState): boolean => PLAY.CALL_BOTS && (s.mode !== 'LIFE' || s.levelIndex >= PLAY.CALL_BOTS_LIFE_FROM);

export function botCall(s: GameState, pid: PlayerId, claimants: readonly PlayerId[], pFalse: (target: PlayerId) => number | null): PlayerId | null {
  if (!callsOn(s) || !botsCallNow(s)) return null;
  const rule = callRule(s, pid);
  let best: { t: PlayerId; p: number } | null = null;
  for (const t of claimants) {
    if (t === pid) continue;
    const p0 = pFalse(t);
    if (p0 === null) continue;
    const p = suspectOf(p0, rule.suspect);
    if (!best || p > best.p + 1e-9) best = { t, p };
  }
  if (!best) return null;
  const u = hashString(`${s.seed}|call|${pid}|L${s.levelIndex}|n${s.levelsPlayed.length}|r${s.round}|p${s.phaseIdx}`) / 4294967296;
  if (u >= callProb(rule, best.p)) return null;
  if (!PLAY.CALL_STAKES_ON) return best.t;
  const size: StakeSize = best.p >= PLAY.CALL_SIZE_AT.LARGE ? 'L' : best.p >= PLAY.CALL_SIZE_AT.NORMAL ? 'N' : 'S';
  return size === 'N' ? best.t : `${best.t}#${size}`;
}

/**
 * H2, V12 (D-247): the chance a claim is called, as the speaker can foresee it. The speaker cannot see anyone's
 * private beliefs, so it reads each possible caller's doubt as the table's average doubt (what the audience poll
 * shows), through that caller's public call rule. A human caller is taken to call, as before V12 (D-194), with
 * chance equal to that doubt once it clears the risk-neutral line.
 */
export function callChance(s: GameState, pid: PlayerId, pFalseBy: (obs: PlayerId) => number | null): number {
  if (!callsOn(s)) return 0;
  const callers = s.players.filter((o) => o.id !== pid && (botsCallNow(s) || o.isHuman));
  const doubts = callers.map((o) => pFalseBy(o.id)).filter((x): x is number => x !== null);
  if (!doubts.length) return 0;
  const avg = doubts.reduce((a, b) => a + b, 0) / doubts.length;
  let none = 1;
  for (const o of callers) {
    if (pFalseBy(o.id) === null) continue;
    const rule = callRule(s, o.id);
    const p = suspectOf(avg, rule.suspect);
    none *= 1 - (o.isHuman ? (p > rule.line ? Math.min(1, p) : 0) : callProb(rule, p));
  }
  return 1 - none;
}

/**
 * H2 (D-194): a bot's belief that a claim is false, by Bayes' rule. `pTrue` is its belief that the claimed
 * value is true from the evidence alone; an honest speaker always says the truth and a dishonest one says the
 * claimed value whatever is true, so the claim multiplies the odds of "true" by 1 / (1 - h). The speaker's
 * honesty h is its own personality's honesty prior updated by its public record (as HireBot reads claims, D-159).
 */
/**
 * V13 (D-254): a human seat's record from the previous game on this device, when the game was set up with one
 * (solo Play only), cleaned: whole non-negative counts, at most 100 claims, kept no more than made.
 */
export function rememberedOf(s: GameState, pid: PlayerId): { made: number; kept: number } | null {
  if (!isPlay(s)) return null;
  const r = s.config.remembered?.[pid];
  if (!r || !s.players.find((p) => p.id === pid)?.isHuman) return null;
  const made = Math.min(100, Math.max(0, Math.floor(Number(r.made) || 0)));
  const kept = Math.min(made, Math.max(0, Math.floor(Number(r.kept) || 0)));
  return made ? { made, kept } : null;
}

export function lieBelief(s: GameState, target: PlayerId, pTrue: number): number {
  // The speaker's personality is public (v2 3.5: Chet lies often, Marigold almost never), so the prior is the
  // midpoint of its own honesty range (a human's is the AUTO range), updated by its public record.
  const tp = s.players.find((p) => p.id === target);
  const [lo, hi] = honestyRange(s, !tp || tp.isHuman || !tp.botProfile ? 'AUTO' : tp.botProfile.key);
  const h0 = (lo + hi) / 2;
  const r0 = s.reliability[target] ?? { made: 0, kept: 0 };
  // V13 (D-254): the previous game's record on this device counts half as much as this game's.
  const rm = rememberedOf(s, target);
  const r = rm ? { made: r0.made + PLAY.MEMORY_WEIGHT * rm.made, kept: r0.kept + PLAY.MEMORY_WEIGHT * rm.kept } : r0;
  const hr = Math.min(0.99, (r.kept + 2 * h0) / (r.made + 2));
  // V12 (D-247): with bots calling, a less-than-honest speaker mostly tells the truth anyway.
  const h = botsCallNow(s) ? 1 - (1 - hr) * (PLAY.CALL_LIE_SHARE[s.levelIndex] ?? 1) : hr;
  const p = Math.min(1, Math.max(0, pTrue));
  const f = (1 - p) * (1 - h);
  return f + p > 0 ? f / (f + p) : 0;
}

/** Re-exported for episodes that weigh a caught lie's record cost. */
export const recordOf = reliabilityOf;
