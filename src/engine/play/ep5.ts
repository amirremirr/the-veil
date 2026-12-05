// Play Episode 5, "Grand Finale: Rewrite the Rules" (PLAY_V2_SPEC.md Section 4, D-154): write the rules behind
// the veil, see where you stand, then propose amendments, buy votes in secret (up to DONATION_MAX), claim how
// you'll vote, and watch the ballots land. Study's Level 5 constitutions, floor top-up and supermajority are
// reused; Study games never reach this file.
import { BOT, L5 } from '../params';
import { botParams, botRng, finishRound, gameRng, headline, ids, idx, lowerMedian, orderedDraws, playerOf, reliabilityOf } from '../core';
import { equalShares, mean, valuesMetric } from '../scoring';
import { argmax, logitChoice, logitProbs } from '../bots/utility';
import { ALL_CONSTITUTIONS, bandOf, constitutionWealth, olsSlope, supermajority, veilCE, type Constitution } from '../levels/level5';
import type { GameState, Phase, PlayerId, ValuesCard } from '../types';
import type { LevelDefinition } from '../levels/types';
import { PLAY } from './params';
import { botCall, callChance, coinValue, lieBelief, settleCalls, validCall } from './calls';
import { activeEvent, bankBase, playEffortShares, playRoundValue, livingCost, setRoundLedger } from './rules';
import { chooseClaim, credibilityValue, expectedRecord, honestyOf, postClaims, SILENT } from './claims';

export interface Lobby5 {
  donateTo: PlayerId | null;
  amount: number;
  proposal: Constitution | null;
}

export interface Amend5 {
  proposer: PlayerId;
  proposal: Constitution;
  statusQuo: Constitution;
  votes: Record<PlayerId, boolean>;
  claims: Record<PlayerId, string>;
  yes: number;
  need: number;
  passed: boolean;
  withdrawn?: boolean;
}

export interface P5State {
  /** H1 (D-194): each contestant's money from calls, paid when the ballots land. */
  callNet?: Record<PlayerId, number>;
  veil?: Record<PlayerId, Constitution>;
  adopted?: Constitution;
  current?: Constitution;
  incomes?: Record<PlayerId, number>;
  incomesRevealed: boolean;
  fair1?: Record<PlayerId, number>;
  fair2?: Record<PlayerId, number>;
  lobby?: Record<PlayerId, Lobby5>;
  order: PlayerId[];
  /** Per voter, per proposer: "YES", "NO" or SILENT. */
  claims?: Record<PlayerId, Record<PlayerId, string>>;
  /**
   * V22 (D-305): each contestant's money with the final rules minus their money with the starting rules (the veil
   * vote's), with the same payments and calls under both: what the changes that passed did to each. Set at finalize.
   */
  ruleChange?: Record<PlayerId, number>;
  /** V10 (D-233): a human's votes on every change, cast once at the VOTES step (proposer -> yes). */
  humanVotes?: Record<PlayerId, Record<PlayerId, boolean>>;
  amendments: Amend5[];
  /** V23 (D-307): a human's own decisions in the reactive finale, by step (for the near-miss replays). */
  hdec?: Record<PlayerId, Record<string, unknown>>;
  W?: Record<PlayerId, number>;
  /**
   * V5 (D-215, D-216), LIFE only: the winning rule applied at the end of the finale to what each contestant has
   * earned since the end of Episode 1 (the scored bank). `before` is each bank with the finale's donations and
   * calls; `after` is the bank once the rule has acted; `base` is the bank at the end of Episode 1 (not taxed).
   */
  whole?: { before: Record<PlayerId, number>; after: Record<PlayerId, number>; base: Record<PlayerId, number>; rule: Constitution };
}

const st = (s: GameState) => s.levelState as P5State;
const same = (a: Constitution, b: Constitution) => Math.abs(a.t - b.t) < 1e-9 && a.F === b.F;
const snap = (x: number, grid: readonly number[]) => grid.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) - 1e-9 ? b : a), grid[0]);
/** H1: one call per contestant in the finale; claimants on amendment k (a yes or no on record). */
const calledAlready = (s: GameState, pid: PlayerId) => (s.play?.calls ?? []).some((c) => c.level === s.levelIndex && c.caller === pid);
const claimants5 = (s: GameState, k: number): PlayerId[] => { const l = st(s); const pr = l.order?.[k]; return pr ? ids(s).filter((id) => l.claims?.[id]?.[pr] === 'YES' || l.claims?.[id]?.[pr] === 'NO') : []; };
const amendIndex = (step: string) => (step.startsWith('AMEND_') ? Number(step.slice(6)) : -1);

/**
 * V23 to V25 (D-307 to D-309): the reactive finale's switches for this game. The master flag and each sub-flag
 * (PLAY.L5), or the game's own setting (config.finale5). Offers and calls need ballots: both act at a human's ballot.
 */
export function reactive5(s: Pick<GameState, 'config'>): { ballots: boolean; offers: boolean; calls: boolean } {
  const o = s.config?.finale5;
  const R = PLAY.L5;
  const on = o ? !!o.reactive : R.REACTIVE;
  const ballots = on && (o ? !!o.ballots : R.REACTIVE_BALLOTS);
  return { ballots, offers: ballots && (o ? !!o.offers : R.REACTIVE_OFFERS), calls: ballots && (o ? !!o.calls : R.REACTIVE_CALLS) };
}

export function p5Params(s: GameState) {
  const ev = activeEvent(s) ?? (s.play?.event && s.play.event.level === 5 && s.play.event.id !== 'QUIET' ? s.play.event : null);
  const e = (ev ? (PLAY.L5_EVENTS as Record<string, Record<string, number>>)[ev.id] : null) ?? {};
  const n = s.players.length;
  return { maxDonation: e.DONATION_MAX ?? PLAY.L5.DONATION_MAX, leaked: ev?.id === 'LEAKED_RECEIPTS', need: e.ALL_BUT_ONE ? Math.max(1, n - 1) : supermajority(n) };
}

/** The deck incomes come from in a single episode (v1: Study's deck times 2). */
export const p5Deck = () => L5.INCOME_DECK.map((y) => y * PLAY.L5.INCOME_SCALE);

function withDonations(s: GameState, W: number[], lobby: Record<PlayerId, Lobby5> | undefined): number[] {
  if (!lobby) return W;
  const out = W.slice();
  for (const [from, l] of Object.entries(lobby)) {
    if (!l.donateTo || l.amount <= 0) continue;
    out[idx(s, from)] -= l.amount;
    out[idx(s, l.donateTo)] += l.amount;
  }
  return out;
}

const value = (s: GameState, i: number, W: number[]) => playRoundValue(s, s.players[i].values, W, i, playEffortShares(s), null);

/** Behind the veil, a bot's Play value of each constitution over every deal of the deck. */
function veilValues(s: GameState, i: number): number[] {
  const draws = orderedDraws(p5Deck(), s.players.length);
  return ALL_CONSTITUTIONS.map((c) => mean(draws.map((inc) => value(s, i, constitutionWealth(inc, c)))));
}

function incomesOf(s: GameState): number[] {
  return ids(s).map((id) => st(s).incomes![id]);
}

/**
 * V5 (D-215): a rule applied to whole banks. Each pays the tax on their bank above 0; the pot tops everyone (a debt
 * too) up to the floor, and what is left is shared equally. When the pot is short, each top-up is cut in proportion.
 */
export function wholeBankRule(banks: readonly number[], c: Constitution): number[] {
  const after = banks.map((b) => b - c.t * Math.max(0, b));
  const pot = banks.reduce((a, b) => a + c.t * Math.max(0, b), 0);
  const short = after.map((a) => Math.max(0, c.F - a));
  const need = short.reduce((a, b) => a + b, 0);
  if (need <= pot + 1e-9) return after.map((a, i) => a + short[i] + (pot - need) / banks.length);
  const ratio = need > 0 ? pot / need : 0;
  return after.map((a, i) => a + short[i] * ratio);
}

/**
 * The finale's money for everyone (seat order) under rule `c`, with the lobby's donations and `moves` (coins
 * that change hands in the finale: a donor's plan, the calls). In a single episode the rule acts on the dealt
 * incomes and the moves come after it. In a life (V5, D-216) the rule acts once at the end of the finale, moves
 * included, on each contestant's earnings since the end of Episode 1 (the scored bank, bank minus bankBase): only
 * positive earnings are taxed, the floor tops up earnings below it, the rest is shared equally. Birth income is not
 * taxed, as it is not scored. The finale covers the living cost.
 */
function roundW(s: GameState, c: Constitution, lobby: Record<PlayerId, Lobby5> | undefined | null, moves?: readonly number[]): number[] {
  const add = (W: number[]) => (moves ? W.map((w, j) => w + moves[j]) : W);
  if (s.mode !== 'LIFE') return add(withDonations(s, constitutionWealth(incomesOf(s), c), lobby ?? undefined));
  const banks = ids(s).map((id) => s.play!.banks[id]);
  const base = ids(s).map((id) => bankBase(s, id));
  const pre = add(withDonations(s, banks.slice(), lobby ?? undefined));
  return wholeBankRule(pre.map((b, j) => b - base[j]), c).map((a, j) => a + base[j] - banks[j] + livingCost(s));
}

/** A bot's proposal: its sigma mix of the mission-best and the money-best constitution, as Study. */
function botProposal(s: GameState, pid: PlayerId): Constitution | null {
  const i = idx(s, pid);
  const Ws = ALL_CONSTITUTIONS.map((c) => roundW(s, c, null));
  // G2 (D-188): the Play value already weighs the bot's own bank and its mission; Study's extra pull toward
  // the money-best constitution (sigma) counted own money twice, so the proposal is the Play-value best.
  const prop = PLAY.L5.PROPOSAL_PLAY_VALUE
    ? ALL_CONSTITUTIONS[argmax(Ws.map((W) => value(s, i, W)))]
    : (() => {
        const { sigma } = botParams(s, pid);
        const bestS = ALL_CONSTITUTIONS[argmax(Ws.map((W) => value(s, i, W)))];
        const bestW = ALL_CONSTITUTIONS[argmax(Ws.map((W) => W[i]))];
        return { t: snap((1 - sigma) * bestS.t + sigma * bestW.t, L5.TAX_OPTIONS), F: snap((1 - sigma) * bestS.F + sigma * bestW.F, L5.FLOOR_OPTIONS) };
      })();
  return same(prop, st(s).current!) ? null : prop;
}

function passProbability(s: GameState, pid: PlayerId, prop: Constitution, target: PlayerId | null, d: number, P: ReturnType<typeof p5Params>): number {
  const Wa = roundW(s, prop, null);
  const Wc = roundW(s, st(s).current!, null);
  const claims = st(s).claims;
  const ps = ids(s).map((id, j) => {
    if (id === pid) return 1;
    let p = Wa[j] > Wc[j] + 1e-9 ? BOT.VOTE_PREDICT_CONFIDENCE : Wa[j] < Wc[j] - 1e-9 ? 1 - BOT.VOTE_PREDICT_CONFIDENCE : 0.5;
    // R1 (D-158): a vote claim on this amendment moves the prediction toward it by the voter's record, (kept + 1) / (made + 2).
    const c = claims?.[id]?.[pid];
    if (c === 'YES' || c === 'NO') {
      const r = reliabilityOf(s, id);
      p = r * (c === 'YES' ? 1 : 0) + (1 - r) * p;
    }
    if (id === target) p = Math.min(1, p + (PLAY.L5.RECIPROCITY * d) / P.maxDonation);
    return p;
  });
  let dist = [1];
  for (const p of ps) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((q, k) => {
      next[k] += q * (1 - p);
      next[k + 1] += q * p;
    });
    dist = next;
  }
  return dist.slice(P.need).reduce((a, b) => a + b, 0);
}

/**
 * R1 (D-158): a donor funds only delegates who claimed "I'll vote yes" on its amendment, choosing the one and the
 * amount that raise its expected Play value most, by the pass chance (which counts each claim by its record).
 * `claimsOverride` lets a voter ask what this donor would do if it claimed differently.
 */
function donorPlan(s: GameState, pid: PlayerId, logit: boolean, claimsOverride?: Record<PlayerId, Record<PlayerId, string>>): { to: PlayerId | null; d: number } {
  const l = st(s);
  const prop = l.lobby?.[pid]?.proposal;
  if (!prop) return { to: null, d: 0 };
  const saved = l.claims;
  if (claimsOverride) l.claims = claimsOverride;
  const P = p5Params(s);
  const i = idx(s, pid);
  const amounts = PLAY.L5.DONATION_OPTIONS_BOT.filter((a) => a <= P.maxDonation);
  const combos: Array<{ to: PlayerId | null; d: number }> = [{ to: null, d: 0 }];
  for (const to of ids(s)) if (to !== pid && l.claims?.[to]?.[pid] === 'YES') for (const d of amounts) if (d > 0) combos.push({ to, d });
  const u = combos.map(({ to, d }) => {
    // V5 (D-215): in a life the donation moves coins before the rule acts on the whole bank.
    const moves = ids(s).map(() => 0);
    if (to) {
      moves[i] -= d;
      moves[idx(s, to)] += d;
    }
    const p = passProbability(s, pid, prop, to, d, P);
    return p * value(s, i, roundW(s, prop, null, moves)) + (1 - p) * value(s, i, roundW(s, st(s).current!, null, moves));
  });
  l.claims = saved;
  const k = logit ? logitChoice(u, botParams(s, pid).lambda, botRng(s)) : argmax(u);
  return combos[k];
}

/** What every voter intends on each amendment now (the claim it would make if it told the truth). */
function intents(s: GameState): Record<PlayerId, Record<PlayerId, string>> {
  const l = st(s);
  return Object.fromEntries(ids(s).map((v) => [v, Object.fromEntries(l.order.map((p, k) => [p, p === v ? 'YES' : pYes(s, v, k, l.current!).p >= 0.5 ? 'YES' : 'NO']))]));
}

/** Coins a vote claim on `proposer`'s amendment is worth to `pid`: the donation it would draw (others assumed truthful). */
function claimDonation(s: GameState, pid: PlayerId, proposer: PlayerId, value: string, base: Record<PlayerId, Record<PlayerId, string>>): number {
  const c = { ...base, [pid]: { ...base[pid], [proposer]: value } };
  const plan = donorPlan(s, proposer, false, c);
  return plan.to === pid ? plan.d : 0;
}

/**
 * V23 (D-307): what `proposer`'s payment model would pay `to` for a yes promise on its change, with every other
 * voter assumed truthful (the same `claimDonation` bots use to price their own promises). 0 when no offer.
 */
export function offerFor(s: GameState, to: PlayerId, proposer: PlayerId): number {
  if (to === proposer || !st(s).lobby?.[proposer]?.proposal) return 0;
  return claimDonation(s, to, proposer, 'YES', intents(s));
}

/** A bot's chance of voting yes on amendment k: logit on its Play value, plus reciprocity to a donor (Study). */
function pYes(s: GameState, pid: PlayerId, k: number, statusQuo: Constitution): { p: number; gap: number } {
  const l = st(s);
  const a = l.lobby![l.order[k]];
  const i = idx(s, pid);
  const Sa = value(s, i, roundW(s, a.proposal!, l.lobby));
  const Sc = value(s, i, roundW(s, statusQuo, l.lobby));
  let p = logitProbs([Sa, Sc], botParams(s, pid).lambda)[0];
  if (a.donateTo === pid) p = Math.min(1, p + (PLAY.L5.RECIPROCITY * a.amount) / p5Params(s).maxDonation);
  return { p, gap: Sa - Sc };
}

function metricBestTax(s: GameState, card: ValuesCard, F: number, i: number, incomes: number[][]): number {
  const eq = equalShares(s.players.length);
  const vals = L5.TAX_OPTIONS.map((t) => mean(incomes.map((inc) => valuesMetric(card, constitutionWealth(inc, { t, F }), i, eq))));
  return L5.TAX_OPTIONS[argmax(vals)];
}

/** Study's fair-answer rule (programmed: E5 is labeled as such): the mission's best tax, mixed toward the money-best tax once incomes are known. */
/** R4 (D-161): the first fair answer before anything is known (no floor yet), as Episode 5's "before". Programmed, as E5. */
export function fairBefore(s: GameState, pid: PlayerId): number {
  return metricBestTax(s, playerOf(s, pid).values, 0, 0, orderedDraws(p5Deck(), s.players.length));
}

function botFair(s: GameState, pid: PlayerId, after: boolean): number {
  const l = st(s);
  const me = playerOf(s, pid);
  const F = l.current?.F ?? 0;
  if (!after) return metricBestTax(s, me.values, F, 0, orderedDraws(p5Deck(), s.players.length));
  const i = idx(s, pid);
  const inc = incomesOf(s);
  const tM = metricBestTax(s, me.values, F, i, [inc]);
  const tW = L5.TAX_OPTIONS[argmax(L5.TAX_OPTIONS.map((t) => constitutionWealth(inc, { t, F })[i]))];
  const { sigma } = botParams(s, pid);
  return snap((1 - sigma) * tM + sigma * tW, L5.TAX_OPTIONS);
}

function finalize(s: GameState): void {
  const l = st(s);
  if (l.W) return;
  const calls = ids(s).map((id) => l.callNet?.[id] ?? 0);
  const W = roundW(s, l.current!, l.lobby, calls);
  l.W = Object.fromEntries(ids(s).map((id, i) => [id, W[i]]));
  // V22 (D-305): the same finale with the starting rules, so every "what the changes did" number has one baseline.
  const W0 = roundW(s, l.adopted!, l.lobby, calls);
  l.ruleChange = Object.fromEntries(ids(s).map((id, i) => [id, W[i] - W0[i]]));
  const don = withDonations(s, ids(s).map(() => 0), l.lobby);
  if (s.mode === 'LIFE') {
    // V5 (D-216): the rule acts on everyone's earnings since Episode 1 once the donations and calls have landed;
    // the staged beat shows each bank and its earnings before and after. The finale covers the living cost.
    const banks = ids(s).map((id) => s.play!.banks[id]);
    l.whole = {
      before: Object.fromEntries(ids(s).map((id, i) => [id, banks[i] + don[i] + calls[i]])),
      after: Object.fromEntries(ids(s).map((id, i) => [id, banks[i] + W[i] - livingCost(s)])),
      base: Object.fromEntries(ids(s).map((id) => [id, bankBase(s, id)])),
      rule: { ...l.current! },
    };
    setRoundLedger(s, Object.fromEntries(ids(s).map((id, i) => [id, [
      { k: 'income' as const, n: livingCost(s) },
      { k: 'donation' as const, n: don[i] },
      { k: 'call' as const, n: calls[i] },
      { k: 'rule' as const, n: W[i] - livingCost(s) - don[i] - calls[i] },
    ]])));
  } else {
    // G1: the money lines. In a single episode the rules act on the dealt incomes.
    const inc = incomesOf(s);
    const after = constitutionWealth(inc, l.current!);
    setRoundLedger(s, Object.fromEntries(ids(s).map((id, i) => [id, [
      { k: 'income' as const, n: inc[i] },
      { k: 'rule' as const, n: after[i] - inc[i] },
      { k: 'donation' as const, n: don[i] },
      { k: 'call' as const, n: calls[i] },
    ]])));
  }
  finishRound(s, W, playEffortShares(s), headline(s, 'l5.play', {}));
}

export const playLevel5: LevelDefinition = {
  id: 5,
  rounds: 1,
  init(s) {
    s.levelState = { incomesRevealed: false, order: [], amendments: [] } satisfies P5State;
    // R4 (D-161): in a life, the first fair answer was given before birth, in Episode 1.
    if (s.mode === 'LIFE' && s.play!.fairFirst) (s.levelState as P5State).fair1 = { ...s.play!.fairFirst };
    const pl = s.play!;
    pl.joint = {};
    pl.belief = {};
    pl.belief2 = {};
  },
  phases(s) {
    const out: Phase[] = [
      { kind: 'BRIEFING', round: 1 },
      { kind: 'DECIDE', step: 'VEIL', round: 1 },
      ...(s.mode === 'LIFE' && s.play!.fairFirst ? [] : [{ kind: 'DECIDE' as const, step: 'FAIR_1', round: 1 }]),
      { kind: 'REVEAL', step: 'INCOMES', round: 1 },
      { kind: 'DECIDE', step: 'FAIR_2', round: 1 },
      { kind: 'DECIDE', step: 'CLAIM', round: 1 },
      { kind: 'DECIDE', step: 'LOBBY', round: 1 },
      // V10 (D-233): humans vote on every change at once, here; bots still vote change by change.
      { kind: 'DECIDE', step: 'VOTES', round: 1 },
    ];
    for (let k = 0; k < s.players.length; k++) out.push({ kind: 'DECIDE', step: `AMEND_${k}`, round: 1 });
    out.push({ kind: 'REVEAL', step: 'AMENDMENTS', round: 1 });
    // V5 (D-215): in a life, the winning rule then acts on everything everyone owns, as its own staged beat.
    if (s.mode === 'LIFE') out.push({ kind: 'REVEAL', step: 'WHOLE_BANK', round: 1 });
    out.push({ kind: 'ROUND_SUMMARY', round: 1 });
    return out;
  },
  onEnter(s, phase) {
    if (phase.kind === 'REVEAL' && phase.step === 'INCOMES') st(s).incomesRevealed = true;
    if (phase.kind === 'REVEAL' && phase.step === 'AMENDMENTS') {
      // Every vote claim is stamped against the ballot, and feeds the record.
      const l = st(s);
      for (const m of s.messages) {
        if (m.level !== s.levelIndex || m.resolved || m.msg.type !== 'CLAIM') continue;
        m.resolved = true;
        const [proposer, said] = m.msg.value.split(':');
        const a = l.amendments.find((x) => x.proposer === proposer && !x.withdrawn);
        m.kept = !a || a.votes[m.from] === (said === 'YES');
        s.reliability[m.from].made++;
        if (m.kept) s.reliability[m.from].kept++;
      }
    }
  },
  deciders(s, step) {
    const k = amendIndex(step);
    const l = st(s);
    // V10 (D-233): the unpaid fair-tax questions and the vote claims are asked of bots only. A human's finale is
    // the tax vote, a proposed change (with an optional payment), and one vote on every change.
    const bots = () => ids(s).filter((id) => !playerOf(s, id).isHuman);
    if (step === 'FAIR_1') return bots();
    if (step === 'CLAIM') return l.order.length ? bots() : [];
    // V22 (D-305): every proposer pays (or not) here, humans too, after every proposal and claim is public.
    if (step === 'LOBBY') return l.order.slice().sort((a, b) => idx(s, a) - idx(s, b));
    // V23 (D-307): with reactive ballots a human votes at each change's own step, so the one-screen vote is skipped
    // (the step stays in the queue, empty, so every later step keeps its place and bot-only games are unchanged).
    if (step === 'VOTES') return l.order.length && !reactive5(s).ballots ? ids(s).filter((id) => playerOf(s, id).isHuman) : [];
    if (k >= 0) {
      if (l.order.length <= k) return [];
      if (same(l.lobby![l.order[k]].proposal!, l.current!)) return [];
      return reactive5(s).ballots ? ids(s) : bots();
    }
    return ids(s);
  },
  validate(s, step, pid, d) {
    const okC = (c: unknown): c is Constitution => !!c && L5.TAX_OPTIONS.some((t) => Math.abs(t - (c as Constitution).t) < 1e-9) && L5.FLOOR_OPTIONS.includes((c as Constitution).F);
    if (step === 'VEIL') return okC(d) ? { t: (d as Constitution).t, F: (d as Constitution).F } : null;
    const okT = (x: unknown) => L5.TAX_OPTIONS.some((t) => Math.abs(t - (x as number)) < 1e-9);
    if (step === 'FAIR_1') return okT(d) ? d : null;
    if (step === 'FAIR_2') {
      // R1: the second fair answer and the amendment proposal are one screen.
      const c = (typeof d === 'number' ? { fair: d, proposal: null } : d) as { fair?: unknown; proposal?: unknown };
      if (!c || typeof c !== 'object') return null;
      // V10 (D-233): a human gives no fair-tax answer here, only the proposal.
      const human = playerOf(s, pid).isHuman;
      if (human ? c.fair !== undefined && c.fair !== null : !okT(c.fair)) return null;
      if (c.proposal !== null && c.proposal !== undefined && !okC(c.proposal)) return null;
      const pr = c.proposal as Constitution | null | undefined;
      if (!human) return { fair: c.fair, proposal: pr ? { t: pr.t, F: pr.F } : null };
      // V22 (D-305): a human's payment is chosen at the LOBBY step, as the bots' is; a payment sent here is refused.
      const pay = (c as { pay?: unknown }).pay as { amount?: unknown } | null | undefined;
      if (pay && (Number(pay.amount) || 0) > 0) return null;
      return { proposal: pr ? { t: pr.t, F: pr.F } : null };
    }
    if (step === 'LOBBY') {
      const l = d as Lobby5;
      if (!l || typeof l !== 'object') return null;
      const amount = Math.round(Number(l.amount) || 0);
      if (amount < 0 || amount > p5Params(s).maxDonation) return null;
      const to = amount > 0 ? l.donateTo : null;
      if (to && (to === pid || idx(s, to) < 0)) return null;
      return { donateTo: to, amount: to ? amount : 0 };
    }
    if (step === 'VOTES') {
      const o = d as { votes?: Record<string, unknown> } | null;
      if (!o || typeof o !== 'object' || !o.votes || typeof o.votes !== 'object') return null;
      return { votes: Object.fromEntries(st(s).order.map((p) => [p, o.votes![p] === true])) };
    }
    if (step === 'CLAIM') {
      const c = d as Record<string, unknown>;
      if (!c || typeof c !== 'object') return null;
      return Object.fromEntries(st(s).order.map((p) => [p, c[p] === 'YES' || c[p] === 'NO' ? c[p] : SILENT]));
    }
    if (amendIndex(step) >= 0) {
      // H1 (D-194): a vote may carry a call ({ vote, call }) on another contestant's claim about this amendment.
      if (typeof d === 'boolean') return d;
      const o = d as { vote?: unknown; call?: unknown } | null;
      if (!o || typeof o.vote !== 'boolean') return null;
      // V23 (D-307): a human calls only with the reactive calls flag (E5-3); before it, the finale had no human call.
      const humanNoCall = playerOf(s, pid).isHuman && !reactive5(s).calls;
      const call = calledAlready(s, pid) || humanNoCall ? null : validCall(s, pid, o.call, claimants5(s, amendIndex(step)));
      return call ? { vote: o.vote, call } : o.vote;
    }
    return null;
  },
  botDecide(s, pid, step) {
    const l = st(s);
    if (step === 'VEIL') {
      const u = veilValues(s, idx(s, pid));
      return ALL_CONSTITUTIONS[logitChoice(u, botParams(s, pid).lambda, botRng(s))];
    }
    if (step === 'FAIR_1') return botFair(s, pid, false);
    // V10 (D-233): for a human (the timeout rule), a proposal and no fair-tax answer.
    if (step === 'FAIR_2') return playerOf(s, pid).isHuman ? { proposal: botProposal(s, pid) } : { fair: botFair(s, pid, true), proposal: botProposal(s, pid) };
    if (step === 'VOTES') return { votes: Object.fromEntries(l.order.map((p, k) => [p, botRng(s).next() < pYes(s, pid, k, l.current!).p])) };
    if (step === 'LOBBY') {
      // V22 (D-305): a human seat left to the timeout rule pays nothing (as V10's proposal step did).
      if (playerOf(s, pid).isHuman) return { donateTo: null, amount: 0 };
      const plan = donorPlan(s, pid, true);
      return { donateTo: plan.to, amount: plan.d };
    }
    if (step === 'CLAIM') {
      // R1 (D-158): a "yes" can draw a donation, so a bot that intends "no" may claim "yes" (the v2 3.5 rule).
      const base = intents(s);
      return Object.fromEntries(
        l.order.map((p) => {
          if (p === pid) return [p, 'YES'];
          const truth = base[pid][p];
          return [p, chooseClaim(s, pid, truth, 'YES', (v) => (v === SILENT ? 0 : claimDonation(s, pid, p, v, base))).value];
        }),
      );
    }
    const k = amendIndex(step);
    const { p, gap } = pYes(s, pid, k, l.current!);
    let vote = botRng(s).next() < p;
    // A claimed vote is kept unless breaking it pays by the v2 3.5 rule (as Episode 1, D-152).
    const claimed = l.claims?.[pid]?.[l.order[k]];
    if (claimed === 'YES' || claimed === 'NO') {
      const want = claimed === 'YES';
      const gain = want ? -gap : gap;
      // H2 (D-194): breaking the promise can be called (the payout, in the bot's own points, adds to the loss).
      const pc = callChance(s, pid, (_obs) => { const q = pYes(s, pid, k, l.current!).p; return lieBelief(s, pid, want ? q : 1 - q); });
      const loss = credibilityValue(s) * (expectedRecord(s, pid, 'TRUE') - expectedRecord(s, pid, 'LIE')) + pc * PLAY.CALL_PAYOUT * coinValue(s, idx(s, pid));
      vote = gain * (1 - honestyOf(s, pid)) > loss + 1e-9 ? !want : want;
    }
    if (calledAlready(s, pid)) return vote;
    const call = botCall(s, pid, claimants5(s, k), (t) => {
      const c = l.claims?.[t]?.[l.order[k]];
      if (c !== 'YES' && c !== 'NO') return null;
      const q = pYes(s, t, k, l.current!).p;
      return lieBelief(s, t, c === 'YES' ? q : 1 - q);
    });
    return call ? { vote, call } : vote;
  },
  resolve(s, step, decisions) {
    const l = st(s);
    const pids = ids(s);
    const g = gameRng(s);
    if (step === 'VEIL') {
      l.veil = decisions as Record<PlayerId, Constitution>;
      l.adopted = { t: lowerMedian(pids.map((id) => l.veil![id].t)), F: lowerMedian(pids.map((id) => l.veil![id].F)) };
      l.current = { ...l.adopted };
      const drawn = g.shuffle(p5Deck()).slice(0, pids.length);
      // The draw is always taken, so the game stream is the same in both modes; a life uses the banks.
      l.incomes = Object.fromEntries(pids.map((id, i) => [id, s.mode === 'LIFE' ? Math.max(0, Math.round(s.play!.banks[id])) : drawn[i]]));
      return;
    }
    if (step === 'FAIR_1') {
      l.fair1 = decisions as Record<PlayerId, number>;
      return;
    }
    if (step === 'FAIR_2') {
      const ds = decisions as Record<PlayerId, { fair?: number; proposal: Constitution | null }>;
      l.fair2 = Object.fromEntries(pids.filter((id) => typeof ds[id].fair === 'number').map((id) => [id, ds[id].fair as number]));
      for (const p of s.players) p.privateInfo.income = l.incomes![p.id];
      l.lobby = Object.fromEntries(pids.map((id) => [id, { donateTo: null, amount: 0, proposal: ds[id].proposal && !same(ds[id].proposal!, l.current!) ? ds[id].proposal : null }]));
      l.order = g.shuffle(pids.filter((id) => l.lobby![id].proposal !== null));
      if (!l.order.length) finalize(s);
      return;
    }
    if (step === 'LOBBY') {
      const all = decisions as Record<PlayerId, { donateTo: PlayerId | null; amount: number }>;
      for (const [id, dn] of Object.entries(all)) l.lobby![id] = { ...l.lobby![id], donateTo: dn.donateTo, amount: dn.amount };
      // A recipient knows what it was given (privately); everyone else learns at the ballots, unless Leaked Receipts.
      for (const [from, lb] of Object.entries(l.lobby!)) if (lb.donateTo) playerOf(s, lb.donateTo).privateInfo[`gift_${from}`] = lb.amount;
      return;
    }
    if (step === 'VOTES') {
      l.humanVotes = Object.fromEntries(Object.entries(decisions as Record<PlayerId, { votes: Record<PlayerId, boolean> }>).map(([id, d]) => [id, d.votes]));
      return;
    }
    if (step === 'CLAIM') {
      // V10 (D-233): humans make no vote claims in the finale; they are recorded as silent.
      const silent = () => Object.fromEntries(l.order.map((p) => [p, SILENT]));
      l.claims = Object.fromEntries(pids.map((id) => [id, (decisions as Record<PlayerId, Record<PlayerId, string>>)[id] ?? silent()]));
      // One claim message per voter per amendment ("proposer:YES"); silence is logged too.
      const base = intents(s);
      for (const proposer of l.order) {
        const said = Object.fromEntries(pids.map((id) => [id, l.claims![id][proposer] === SILENT ? SILENT : `${proposer}:${l.claims![id][proposer]}`]));
        // S-a: a bot's lie gain is the donation a false "yes" would draw (only when it intends "no").
        const gains = Object.fromEntries(pids.map((id) => [id, playerOf(s, id).isHuman || id === proposer || base[id][proposer] === 'YES' ? null : claimDonation(s, id, proposer, 'YES', base) - claimDonation(s, id, proposer, 'NO', base)]));
        postClaims(s, 'AMEND', said, () => '', () => false, gains);
      }
      return;
    }
    const k = amendIndex(step);
    if (k < 0) return;
    if (k >= l.order.length) {
      finalize(s);
      return;
    }
    const P = p5Params(s);
    const proposer = l.order[k];
    const proposal = l.lobby![proposer].proposal!;
    const claims = Object.fromEntries(pids.map((id) => [id, l.claims?.[id]?.[proposer] ?? SILENT]));
    if (same(proposal, l.current!)) {
      l.amendments.push({ proposer, proposal, statusQuo: { ...l.current! }, votes: {}, claims, yes: 0, need: P.need, passed: false, withdrawn: true });
    } else {
      // V10 (D-233): a human's vote was cast at the VOTES step (no vote counts as no); bots vote here.
      // V23 (D-307): with reactive ballots a human votes here too, as a bot.
      const rb = reactive5(s).ballots;
      const norm = (d: unknown, id: PlayerId) =>
        playerOf(s, id).isHuman && !rb ? { vote: l.humanVotes?.[id]?.[proposer] === true, call: null } : typeof d === 'boolean' ? { vote: d, call: null } : (d as { vote: boolean; call?: PlayerId | null });
      if (rb) for (const id of pids) if (playerOf(s, id).isHuman && id in decisions) ((l.hdec ??= {})[id] ??= {})[`AMEND_${k}`] = decisions[id];
      const votes = Object.fromEntries(pids.map((id) => [id, norm(decisions[id], id).vote])) as Record<PlayerId, boolean>;
      // H1 (D-194): calls on this amendment's claims are checked now; they are paid when the ballots land.
      const net = settleCalls(s, Object.fromEntries(pids.map((id) => [id, norm(decisions[id], id).call ?? null])), (t) => (claims[t] === 'YES' || claims[t] === 'NO') && (claims[t] === 'YES') !== votes[t], false);
      l.callNet = Object.fromEntries(pids.map((id) => [id, (l.callNet?.[id] ?? 0) + net[id]]));
      const yes = Object.values(votes).filter(Boolean).length;
      const passed = yes >= P.need;
      l.amendments.push({ proposer, proposal, statusQuo: { ...l.current! }, votes, claims, yes, need: P.need, passed });
      if (passed) l.current = { ...proposal };
      // The claim log gets each claim's truth now (lie success, S-b).
      for (const c of s.play!.claimLog)
        if (c.level === 5 && c.said.startsWith(`${proposer}:`)) {
          c.truth = `${proposer}:${votes[c.pid] ? 'YES' : 'NO'}`;
          c.lied = c.said !== c.truth;
        }
    }
    if (k === l.order.length - 1) finalize(s);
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
  observable: ['VEIL'],
  likelihood(s, _o, _a, _step, decision, card) {
    const ce = veilCE(s.players.length, card, BOT.BELIEF_RHO);
    const probs = logitProbs(ce, BOT.BELIEF_LAMBDA);
    return probs[ALL_CONSTITUTIONS.findIndex((x) => same(x, decision as Constitution))] ?? 0;
  },
  debrief(s) {
    const l = st(s);
    const pids = ids(s);
    if (!l.W) finalize(s);
    const sorted = pids.slice().sort((a, b) => l.incomes![a] - l.incomes![b]);
    const rank = Object.fromEntries(sorted.map((id, k) => [id, k + 1]));
    // V10 (D-233): only contestants who gave both fair answers (the bots) have a shift.
    const both = pids.filter((id) => typeof l.fair1?.[id] === 'number' && typeof l.fair2?.[id] === 'number');
    const deltaT = Object.fromEntries(both.map((id) => [id, l.fair2![id] - l.fair1![id]]));
    return { rank, deltaT, slope: both.length >= 2 ? olsSlope(both.map((id) => rank[id]), both.map((id) => deltaT[id])) : 0, amendments: l.amendments, W: l.W };
  },
  view(s, viewer, revealPrivate) {
    const l = st(s);
    const P = p5Params(s);
    const done = s.phase.kind === 'REVEAL' && s.phase.step === 'AMENDMENTS';
    const open = revealPrivate || done || ['ROUND_SUMMARY', 'GUESS', 'LEVEL_DEBRIEF', 'RUN_DEBRIEF', 'END'].includes(s.phase.kind);
    // V23 (D-307): with reactive ballots each ballot is public as it lands, with the payment for that change.
    const R = reactive5(s);
    const landed = (id: PlayerId) => R.ballots && l.amendments.some((a) => a.proposer === id);
    const lobby = l.lobby
      ? Object.fromEntries(
          Object.entries(l.lobby).map(([id, lb]) => [id, open || P.leaked || id === viewer || lb.donateTo === viewer || landed(id) ? lb : { ...lb, donateTo: null, amount: 0 }]),
        )
      : undefined;
    const amendments = open || R.ballots ? l.amendments : l.amendments.map((a) => ({ ...a, votes: {} }));
    return {
      veil: l.adopted ? l.veil : undefined,
      adopted: l.adopted,
      current: l.current,
      incomes: l.incomesRevealed ? l.incomes : undefined,
      lobby,
      order: l.order,
      claims: l.claims,
      amendments,
      myFair1: l.fair1?.[viewer],
      myFair2: l.fair2?.[viewer],
      fair1: open ? l.fair1 : undefined,
      fair2: open ? l.fair2 : undefined,
      W: l.W,
      whole: l.whole,
      ruleChange: l.ruleChange,
      leaked: P.leaked,
      maxDonation: P.maxDonation,
      need: P.need,
      reactive: R,
      // E5 (D-164): Hard shows no mission hints, as it shows no audience poll.
      reliability: Object.fromEntries(ids(s).map((id) => [id, reliabilityOf(s, id)])),
    };
  },
};

export function p5Plans(s: GameState, h: PlayerId): Record<string, unknown> {
  const l = st(s);
  const out: Record<string, unknown> = {};
  if (l.veil) out['1:VEIL'] = l.veil[h];
  // V22 (D-305): a human's proposal, then (if they proposed) their payment, then the votes on every change.
  if (l.lobby) out['1:FAIR_2'] = { proposal: l.lobby[h].proposal };
  if (l.lobby?.[h]?.proposal) out['1:LOBBY'] = { donateTo: l.lobby[h].donateTo, amount: l.lobby[h].amount };
  if (l.humanVotes?.[h]) out['1:VOTES'] = { votes: l.humanVotes[h] };
  // V23 (D-307): the reactive finale's own steps, as decided.
  for (const [k, d] of Object.entries(l.hdec?.[h] ?? {})) out[`1:${k}`] = d;
  return out;
}

export function p5Tries(_s: GameState, k: string, value: unknown): Array<{ value: unknown; from: unknown; to: unknown; kind: string }> {
  const stepId = k.split(':')[1];
  if (stepId === 'LOBBY') {
    const v = value as { donateTo: PlayerId | null; amount: number };
    if (v.donateTo && v.amount > 0) return [{ value: { donateTo: null, amount: 0 }, from: v.amount, to: 0, kind: 'DONATE' }];
    return [];
  }
  return [];
}

export const bandOf5 = bandOf;
export type { ValuesCard };
