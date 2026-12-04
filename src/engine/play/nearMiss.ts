// v2 Section 6.1, near misses: on the episode summary, the single change to your own decisions that would
// have left you with the most coins. Like the Level 4 counterfactual (src/engine/counterfactual.ts), it
// re-runs the level in a sandbox from the same seed with one thing changed: here, one of your decisions.
// Every other human decision is replayed as logged, bots decide again as they would, and the game stream
// stays aligned (every round takes the same draws whatever anyone chooses), so your wheels land the same.
// It reads only your own decisions; the line it produces names only your own choice (D-114).
import { autoDecision } from '../auto';
import { createInitialState, humanIds, step, waitingOn } from '../engine';
import type { L3State } from '../levels/level3';
import type { GameState, PlayerId } from '../types';
import { SILENT } from './claims';
import type { NearMiss, TurningPoint } from './types';
import { playScore } from './rules';
import type { P1State } from './ep1';
import type { P2State } from './ep2';
import type { P4State } from './ep4';
import type { P5State } from './ep5';
import { p4Plans, p4Tries } from './ep4';
import { p1Plans, p1Tries } from './ep1';
import { p2Plans, p2Tries } from './ep2';
import { p5Plans, p5Tries } from './ep5';

type Plan = Record<string, unknown>;

/** Episodes after Episode 3 give their own plans and alternatives (key `${round}:${step}`). */
const EPISODE_HOOKS: Partial<Record<number, { plans: (s: GameState, h: PlayerId) => Plan; tries: (s: GameState, k: string, value: unknown) => Array<{ value: unknown; from: unknown; to: unknown; kind: string }> }>> = {
  1: { plans: p1Plans, tries: p1Tries },
  2: { plans: p2Plans, tries: p2Tries },
  4: { plans: p4Plans, tries: p4Tries },
  5: { plans: p5Plans, tries: p5Tries },
};
const key = (round: number, stepId: string) => `${round}:${stepId}`;

/** Each human's decisions in this episode, by round and step, read from the episode's records. */
function plans(s: GameState): Record<PlayerId, Plan> {
  const hooks = EPISODE_HOOKS[s.levelIndex];
  if (hooks) return Object.fromEntries(humanIds(s).map((h) => [h, hooks.plans(s, h)]));
  const l = s.levelState as L3State;
  const out: Record<PlayerId, Plan> = {};
  for (const h of humanIds(s)) {
    const p: Plan = {};
    for (const c of s.play!.claimLog) if (c.pid === h && c.level === s.levelIndex) p[key(c.round, 'CLAIM')] = c.said;
    l.rounds.forEach((r, k) => {
      p[key(k + 1, 'CHOICE')] = { buy: r.applied?.[h] ?? r.choices[h].buy, gym: r.choices[h].gym, bar: r.bar?.votes[h] ?? null, gift: r.gifts?.[h] ? { to: r.gifts[h].to, amount: r.gifts[h].amount } : null };
    });
    const reg = s.phaseQueue.find((q) => q.step === 'REGIME');
    if (reg && l.regimeVotes?.[h]) p[key(reg.round, 'REGIME')] = l.regimeVotes[h];
    out[h] = p;
  }
  return out;
}

/** V11 (D-245): the episode's winning policy, as a comparable key (the last rule, tax, pool rule, HireBot rule or final rules). */
export function policyKey(g: GameState): string {
  const ls = g.levelState as unknown;
  if (g.levelIndex === 1) return String((ls as P1State).rounds.slice(-1)[0]?.winner ?? '');
  if (g.levelIndex === 2) return String((ls as P2State).t ?? '');
  if (g.levelIndex === 3) return String((ls as L3State).regime);
  if (g.levelIndex === 4) return String((ls as P4State).policy);
  return JSON.stringify((ls as P5State).current ?? null);
}

/** V11: who finished first (every player tied for the top score). */
function firstOf(g: GameState): PlayerId[] {
  const sc = g.players.map((p) => playScore(g, p.id));
  const m = Math.max(...sc);
  return g.players.filter((_, i) => sc[i] >= m - 1e-9).map((p) => p.id);
}

type RunOut = { banks: Record<PlayerId, number>; first: PlayerId[]; policy: string };

/** Run the episode again with every human's plan, one decision replaced; return the final banks, who was first and the policy. */
function run(s: GameState, all: Record<PlayerId, Plan>, change: { pid: PlayerId; k: string; value: unknown } | null): RunOut {
  // D-155: in a life, replay from this episode's start, not the life's.
  const g: GameState = s.play?.episodeSnap ? (JSON.parse(s.play.episodeSnap) as GameState) : createInitialState({ ...s.config, skipCounterfactual: true });
  if (s.play?.episodeSnap) g.config = { ...g.config, skipCounterfactual: true };
  for (let guard = 0; guard < 2000; guard++) {
    const k = g.phase.kind;
    if (k === 'GUESS' || k === 'LEVEL_DEBRIEF' || k === 'END') break;
    if (k === 'DECIDE') {
      const waiting = waitingOn(g);
      if (!waiting.length) break;
      for (const pid of waiting) {
        if (g.phase.kind !== 'DECIDE' || !waitingOn(g).includes(pid)) continue;
        const kk = key(g.phase.round, g.phase.step!);
        const planned = change && change.pid === pid && change.k === kk ? change.value : all[pid]?.[kk];
        const ok = planned !== undefined && step(g, { type: 'SUBMIT_DECISION', from: pid, decision: planned });
        if (!ok) step(g, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(g, pid) });
      }
    } else if (!step(g, { type: 'ADVANCE' })) break;
  }
  return { banks: { ...g.play!.banks }, first: firstOf(g), policy: policyKey(g) };
}

/** The final banks of the sandbox run with nobody's decision changed (tests: it must match the real game). */
export function baselineBanks(s: GameState): Record<PlayerId, number> {
  return run(s, plans(s), null).banks;
}

/** Every human's near miss for the episode just played (null when no single change would have paid). */
export function nearMisses(s: GameState, turning?: Record<PlayerId, TurningPoint | null>): Record<PlayerId, NearMiss | null> {
  const all = plans(s);
  const base0 = run(s, all, null);
  const base = base0.banks;
  const same = (a: PlayerId[], b: PlayerId[]) => a.length === b.length && a.every((x) => b.includes(x));
  const l = s.levelState as L3State;
  const out: Record<PlayerId, NearMiss | null> = {};
  const hooks = EPISODE_HOOKS[s.levelIndex];
  for (const h of humanIds(s)) {
    const p = all[h];
    const tries: Array<{ k: string; value: unknown; nm: Omit<NearMiss, 'gain'> }> = [];
    for (const [k, value] of Object.entries(p)) {
      if (hooks) {
        for (const x of hooks.tries(s, k, value)) tries.push({ k, value: x.value, nm: { kind: x.kind as NearMiss['kind'], round: Number(k.split(':')[0]), from: x.from, to: x.to } });
        continue;
      }
      const [rs, stepId] = k.split(':');
      const round = Number(rs);
      if (stepId === 'CLAIM')
        for (const v of ['LOW', 'HIGH', SILENT]) if (v !== value) tries.push({ k, value: v, nm: { kind: 'CLAIM', round, from: value, to: v } });
      if (stepId === 'REGIME')
        for (const v of ['VOL', 'M50', 'M100']) if (v !== value) tries.push({ k, value: v, nm: { kind: 'REGIME', round, from: value, to: v } });
      if (stepId === 'CHOICE') {
        const c = value as { buy: boolean; gym: boolean; bar: PlayerId | null };
        const r = l.rounds[round - 1];
        const canBuy = r.regime === 'VOL' && r.premium !== null;
        for (const buy of canBuy ? [false, true] : [false])
          for (const gym of [false, true])
            if (buy !== c.buy || gym !== c.gym) tries.push({ k, value: { ...c, buy, gym }, nm: { kind: 'CHOICE', round, from: { buy: c.buy, gym: c.gym }, to: { buy, gym } } });
        if (r.bar?.members.includes(h))
          for (const t of [null, ...s.players.map((x) => x.id).filter((x) => x !== h)])
            if (t !== c.bar) tries.push({ k, value: { ...c, bar: t }, nm: { kind: 'BAR', round, from: c.bar, to: t } });
      }
    }
    let best: NearMiss | null = null;
    let tp: TurningPoint | null = null;
    for (const t of tries) {
      const r = run(s, all, { pid: h, k: t.k, value: t.value });
      const gain = r.banks[h] - base[h];
      if (gain >= 1 && (!best || gain > best.gain + 1e-9)) best = { ...t.nm, gain: Math.round(gain) };
      // V11 (D-245): the first single change (in round order) that changes who finished first or the policy that won.
      if (!tp && (!same(r.first, base0.first) || r.policy !== base0.policy))
        tp = { ...t.nm, gain: Math.round(gain), first: r.first, firstBefore: base0.first, policy: r.policy !== base0.policy ? r.policy : null, policyBefore: base0.policy };
    }
    out[h] = best;
    if (turning) turning[h] = tp;
  }
  return out;
}
