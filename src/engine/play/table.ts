// V11 "Read the table": the episode's one optional prediction, and the facts the episode summary is built from
// (what each player knew, said and did, what happened, and one hidden reason). Play only; Study never reaches
// this file. Nothing here changes a bank, a bot decision or a random draw: predictions pay nothing (V11), and the
// summary facts are read from the finished episode.
import type { GameState, LevelId, PlayerId } from '../types';
import { SILENT } from './claims';
import { playScore } from './rules';
import type { P1State } from './ep1';
import type { P2State } from './ep2';
import type { P4State } from './ep4';
import type { P5State } from './ep5';
import type { L3State } from '../levels/level3';

/** The five predictions, one per episode (D-242). Outcome questions: RICHEST, WINNER. People: PEEK, LIAR, TRAIN_LIE. */
export type PredictionQ = 'PEEK' | 'RICHEST' | 'LIAR' | 'TRAIN_LIE' | 'WINNER';

export interface PredictionRecord {
  pid: PlayerId;
  level: LevelId;
  round: number;
  q: PredictionQ;
  pick: string;
  /** Set when the episode ends: was the guess right? */
  right?: boolean;
  /**
   * V14 (D-258): set when the episode ends, the same for every guesser: the ids it was about, joined by ',', or
   * 'NOBODY'. PEEK: who peeked. RICHEST, WINNER: who came top. LIAR: who lied. TRAIN_LIE: who lied about training
   * from that round on. (`right` is still about everyone but the guesser, as the question says.)
   */
  truth?: string;
}

/** Where each episode's prediction is offered: the decision screen (step) and the rounds it may be made in. */
export const PREDICTION: Record<number, { q: PredictionQ; step: string; alt?: string; firstRoundOnly: boolean }> = {
  // Episode 1: the round-1 claim screen; in a life (no claims in Episode 1) the fair-tax question before birth.
  1: { q: 'PEEK', step: 'CLAIM', alt: 'FAIR_1', firstRoundOnly: true },
  2: { q: 'RICHEST', step: 'EFFORT', firstRoundOnly: true },
  3: { q: 'LIAR', step: 'CLAIM', firstRoundOnly: true },
  // Episode 4: a worker's claim screen; a human who judges round 1 gets the offer on their first claim screen.
  4: { q: 'TRAIN_LIE', step: 'CLAIM', firstRoundOnly: false },
  5: { q: 'WINNER', step: 'FAIR_2', firstRoundOnly: true },
};

/** The answers a prediction allows, for the viewer `pid` (public facts only: the seats and the rules). */
export function predictionOptions(level: number, players: readonly PlayerId[], pid: PlayerId): string[] {
  const d = PREDICTION[level];
  if (!d) return [];
  if (d.q === 'PEEK' || d.q === 'TRAIN_LIE') return ['YES', 'NO'];
  if (d.q === 'LIAR') return [...players.filter((x) => x !== pid), 'NOBODY'];
  return [...players];
}

/** Whether `pid` may make the episode's prediction on this decision screen now. */
export function predictionOpen(s: GameState, pid: PlayerId, stepId: string | undefined = s.phase.step): boolean {
  const d = PREDICTION[s.levelIndex];
  if (!s.play || !d || s.phase.kind !== 'DECIDE' || (stepId !== d.step && stepId !== d.alt)) return false;
  if (!s.players.find((p) => p.id === pid)?.isHuman) return false;
  if (d.firstRoundOnly && s.round !== 1) return false;
  return !(s.play.predictions ?? []).some((x) => x.pid === pid && x.level === s.levelIndex);
}

/**
 * A decision may carry the prediction as `{ __guess, d }` (one optional tap on the decision screen, so rooms and
 * replays need no new action). Returns the plain decision and a record function, to be called once the decision
 * is accepted; an invalid guess is ignored.
 */
export function takeGuess(s: GameState, pid: PlayerId, decision: unknown): { d: unknown; record: () => void } {
  if (!decision || typeof decision !== 'object' || !('__guess' in decision)) return { d: decision, record: () => undefined };
  const { __guess: g, d } = decision as { __guess: unknown; d: unknown };
  const ok = typeof g === 'string' && predictionOpen(s, pid) && predictionOptions(s.levelIndex, s.players.map((p) => p.id), pid).includes(g);
  const rec: PredictionRecord | null = ok ? { pid, level: s.levelIndex, round: s.round, q: PREDICTION[s.levelIndex].q, pick: g as string } : null;
  return { d, record: () => void (rec && (s.play!.predictions ??= []).push(rec)) };
}

/** A decision without its prediction (for checks made before the decision reaches the engine). */
export const plainDecision = (x: unknown): unknown => (x && typeof x === 'object' && '__guess' in x ? (x as unknown as { d: unknown }).d : x);

/** The bank change of every player over the current episode. */
function episodeGain(s: GameState): Record<PlayerId, number> {
  const pl = s.play!;
  const start = pl.episodeStart[s.levelIndex] ?? {};
  return Object.fromEntries(s.players.map((p) => [p.id, pl.banks[p.id] - (start[p.id] ?? pl.banks[p.id])]));
}

/** The ids with the highest value (ties all count). */
function tops(xs: Record<PlayerId, number>): PlayerId[] {
  const m = Math.max(...Object.values(xs));
  return Object.keys(xs).filter((k) => xs[k] >= m - 1e-9);
}

const liesBy = (s: GameState, pid: PlayerId, fromRound = 1) => s.play!.claimLog.filter((c) => c.level === s.levelIndex && c.pid === pid && c.lied && c.round >= fromRound).length;

const idsOr = (ids: PlayerId[]) => (ids.length ? ids.join(',') : 'NOBODY');

/** At the episode's end: mark every prediction of this episode right or wrong. */
export function resolvePredictions(s: GameState): void {
  const pl = s.play!;
  for (const x of pl.predictions ?? []) {
    if (x.level !== s.levelIndex || x.right !== undefined) continue;
    if (x.q === 'PEEK') {
      const rounds = (s.levelState as P1State).rounds;
      const any = rounds.some((r) => r.peeked.some((id) => id !== x.pid));
      x.right = (x.pick === 'YES') === any;
      x.truth = idsOr(s.players.filter((p) => rounds.some((r) => r.peeked.includes(p.id))).map((p) => p.id));
    } else if (x.q === 'RICHEST') {
      const top = tops(episodeGain(s));
      x.right = top.includes(x.pick);
      x.truth = top.join(',');
    } else if (x.q === 'WINNER') {
      const top = tops(Object.fromEntries(s.players.map((p) => [p.id, playScore(s, p.id)])));
      x.right = top.includes(x.pick);
      x.truth = top.join(',');
    } else if (x.q === 'LIAR') {
      const liars = s.players.filter((p) => p.id !== x.pid && liesBy(s, p.id) > 0).map((p) => p.id);
      x.right = x.pick === 'NOBODY' ? liars.length === 0 : liars.includes(x.pick);
      x.truth = idsOr(s.players.filter((p) => liesBy(s, p.id) > 0).map((p) => p.id));
    } else if (x.q === 'TRAIN_LIE') {
      const any = s.players.some((p) => p.id !== x.pid && liesBy(s, p.id, x.round) > 0);
      x.right = (x.pick === 'YES') === any;
      x.truth = idsOr(s.players.filter((p) => liesBy(s, p.id, x.round) > 0).map((p) => p.id));
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// The summary's facts. Each cell is a copy key under play.table.* plus its values; ids stay ids (the screen
// shows names). Everything here is public by the time the summary shows (the episode's reveal flipped it).

export interface Cell {
  k: string;
  x?: Record<string, string | number>;
  /** "Said" cells: at least one of these claims was false. */
  lie?: boolean;
}
export interface TableFacts {
  rows: Record<PlayerId, { knew: Cell; said: Cell; did: Cell }>;
  happened: Cell;
  /** The most important fact the viewer could not see, or null when no candidate is supported. */
  hidden: Record<PlayerId, Cell | null>;
  /** V12.1 (D-251): a lie nobody could check (an Episode 1 or 5 vote promise, an Episode 3 risk card) got through uncalled. */
  unchecked: boolean;
}

/** Episodes whose claims no caller can check against evidence (D-250): vote promises and risk cards. */
export const UNCHECKABLE = new Set<number>([1, 3, 5]);

/** A player's last claim this episode (and whether any of their claims was false). */
function saidCell(s: GameState, pid: PlayerId, word: (value: string) => Cell): Cell {
  const mine = s.play!.claimLog.filter((c) => c.level === s.levelIndex && c.pid === pid && c.said !== SILENT);
  if (!mine.length) return { k: 'none' };
  const last = mine[mine.length - 1];
  const c = word(last.said);
  return { ...c, x: { ...(c.x ?? {}), n: mine.length }, lie: mine.some((m) => m.lied) };
}

export function tableFacts(s: GameState): TableFacts | null {
  if (!s.play) return null;
  const level = s.levelIndex;
  const ids = s.players.map((p) => p.id);
  const gain = episodeGain(s);
  const rows: TableFacts['rows'] = {};
  let happened: Cell = { k: 'none' };
  /** Candidate hidden facts, most important first; `about` is whose private fact it is (the viewer knew their own). */
  const cands: Array<{ about: PlayerId[]; c: Cell }> = [];
  if (level === 1) {
    const st = s.levelState as P1State;
    const rs = st.rounds;
    const last = rs[rs.length - 1];
    for (const id of ids) {
      const pr = rs.find((r) => r.peeked.includes(id));
      rows[id] = {
        knew: pr ? { k: 'l1.saw', x: { y: Math.round(pr.incomes[id]) } } : { k: 'l1.veil' },
        said: saidCell(s, id, (v) => ({ k: 'rule', x: { rule: v } })),
        did: last ? { k: 'rule', x: { rule: last.votes[id] } } : { k: 'none' },
      };
    }
    if (last) happened = { k: 'l1.happened', x: { rule: last.winner } };
    for (const r of rs) for (const id of r.peeked) cands.push({ about: [id], c: { k: 'l1.peek', x: { name: id, y: Math.round(r.incomes[id]), rule: r.votes[id] } } });
    for (const r of rs)
      for (const id of ids) {
        const c = r.claims[id];
        if (c && c !== SILENT && c !== r.votes[id]) cands.push({ about: [id], c: { k: 'l1.broke', x: { name: id, a: c, b: r.votes[id] } } });
      }
    cands.push({ about: [], c: { k: 'l1.blind' } });
  } else if (level === 2) {
    const st = s.levelState as P2State;
    const hours = Object.fromEntries(ids.map((id) => [id, st.rounds.reduce((a, r) => a + (r.effort[id] ?? 0), 0)]));
    const luck = Object.fromEntries(ids.map((id) => [id, Math.round(st.rounds.reduce((a, r) => a + (r.luck[id] ?? 0), 0))]));
    const avg = (id: PlayerId) => Math.round(hours[id] / Math.max(1, st.rounds.length));
    for (const id of ids) {
      rows[id] = {
        knew: { k: 'l2.talent', x: { a: st.talents[id] ?? 0 } },
        said: saidCell(s, id, (v) => ({ k: 'l2.band', x: { b: v } })),
        did: { k: 'l2.worked', x: { e: avg(id) } },
      };
    }
    happened = { k: 'l2.happened', x: { t: Math.round((st.t ?? 0) * 100) } };
    const rich = tops(gain);
    const minH = Math.min(...Object.values(hours));
    if (rich.length === 1 && hours[rich[0]] <= minH + 1e-9 && ids.filter((id) => hours[id] <= minH + 1e-9).length === 1)
      cands.push({ about: rich, c: { k: 'l2.richLazy' } });
    for (const r of st.rounds) {
      const maxE = Math.max(...ids.map((id) => r.effort[id] ?? 0));
      for (const w of r.winners) {
        const harder = ids.find((id) => id !== w && (r.effort[id] ?? 0) >= maxE && (r.effort[w] ?? 0) < maxE);
        if (harder) cands.push({ about: [w, harder], c: { k: 'l2.prizeLazy', x: { name: w, other: harder } } });
      }
    }
    const lucky = ids.slice().sort((a, b) => Math.abs(luck[b]) - Math.abs(luck[a]))[0];
    if (lucky && luck[lucky] !== 0) cands.push({ about: [], c: { k: luck[lucky] > 0 ? 'l2.luckUp' : 'l2.luckDown', x: { name: lucky, n: Math.abs(luck[lucky]) } } });
  } else if (level === 3) {
    const st = s.levelState as L3State;
    for (const id of ids) {
      const bought = st.rounds.filter((r) => r.choices[id]?.buy && r.premium !== null && !r.launch && !r.bar?.barred.includes(id)).length;
      const barredBy = st.rounds.some((r) => r.choices[id]?.bar);
      rows[id] = {
        knew: { k: 'l3.card', x: { risk: st.types[id], worry: st.worry?.[id] ?? 'CALM' } },
        said: saidCell(s, id, (v) => ({ k: 'l3.risk', x: { risk: v } })),
        did: barredBy ? { k: 'l3.barred', x: { n: bought } } : { k: 'l3.cover', x: { n: bought } },
      };
    }
    const last = st.rounds[st.rounds.length - 1];
    happened = { k: last?.regime === 'VOL' ? (last.premium === null ? 'l3.closed' : 'l3.open') : 'l3.forced', x: { regime: st.regime } };
    for (const id of ids) {
      const lies = liesBy(s, id);
      if (st.types[id] === 'HIGH' && lies) cands.push({ about: [id], c: { k: 'l3.highLied', x: { name: id, n: lies } } });
    }
    for (const id of ids) {
      const n = st.rounds.filter((r) => r.choices[id]?.buy && r.premium !== null && !r.launch).length;
      if (st.types[id] === 'LOW' && st.worry?.[id] === 'WORRIER' && n) cands.push({ about: [id], c: { k: 'l3.worrier', x: { name: id, n } } });
    }
    for (const id of ids) {
      const n = st.rounds.filter((r) => r.regime === 'VOL' && r.premium !== null && !r.launch && !r.choices[id]?.buy).length;
      if (st.types[id] === 'HIGH' && n && n === st.rounds.filter((r) => r.regime === 'VOL' && r.premium !== null && !r.launch).length) cands.push({ about: [id], c: { k: 'l3.highOut', x: { name: id } } });
    }
    cands.push({ about: [], c: { k: 'l3.count', x: { n: ids.filter((id) => st.types[id] === 'HIGH').length, m: ids.length } } });
  } else if (level === 4) {
    const st = s.levelState as P4State;
    for (const id of ids) {
      const worked = st.rounds.filter((r) => r.workers.includes(id));
      const tr = worked.filter((r) => r.train[id]).length;
      const cx = worked.filter((r) => r.job[id] === 'COMPLEX').length;
      const judged = st.rounds.filter((r) => r.judge === id);
      rows[id] = {
        knew: { k: 'l4.trained', x: { n: tr, m: worked.length } },
        said: saidCell(s, id, () => ({ k: 'l4.said' })),
        did: { k: 'l4.jobs', x: { n: cx, m: worked.length, j: judged.length } },
      };
    }
    const groups = st.groups;
    const good = (g: string) => st.rounds.reduce((a, r) => a + r.workers.filter((w) => groups[w] === g && r.job[w] === 'COMPLEX').length, 0);
    happened = { k: 'l4.happened', x: { c: good('CIRCLE'), q: good('SQUARE'), policy: st.policy } };
    for (const id of ids) {
      const worked = st.rounds.filter((r) => r.workers.includes(id));
      const tr = worked.filter((r) => r.train[id]).length;
      const cx = worked.filter((r) => r.job[id] === 'COMPLEX').length;
      if (tr >= 2 && cx === 0) cands.push({ about: [id], c: { k: 'l4.trainedNoJob', x: { name: id, n: tr } } });
    }
    for (const id of ids) {
      const worked = st.rounds.filter((r) => r.workers.includes(id));
      const un = worked.filter((r) => !r.train[id] && r.job[id] === 'COMPLEX').length;
      if (un) cands.push({ about: [id], c: { k: 'l4.untrainedJob', x: { name: id, n: un } } });
    }
    for (const id of ids) {
      const lies = liesBy(s, id);
      if (lies) cands.push({ about: [id], c: { k: 'l4.lied', x: { name: id, n: lies } } });
    }
    const trained = st.rounds.reduce((a, r) => a + r.workers.filter((w) => r.train[w]).length, 0);
    const trainedCx = st.rounds.reduce((a, r) => a + r.workers.filter((w) => r.train[w] && r.job[w] === 'COMPLEX').length, 0);
    cands.push({ about: [], c: { k: 'l4.count', x: { n: trainedCx, m: trained } } });
  } else if (level === 5) {
    const st = s.levelState as P5State;
    const live = st.amendments.filter((a) => !a.withdrawn);
    for (const id of ids) {
      const lb = st.lobby?.[id];
      const yes = live.filter((a) => a.votes[id]).length;
      rows[id] = {
        knew: { k: 'l5.bank', x: { b: Math.round(st.incomes?.[id] ?? s.play.banks[id]) } },
        said: saidCell(s, id, (v) => ({ k: 'l5.said', x: { v: v.includes(':') ? v.split(':')[1] : v } })),
        did: lb?.donateTo && lb.amount > 0 ? { k: 'l5.paid', x: { name: lb.donateTo, n: lb.amount } } : { k: 'l5.yes', x: { n: yes, m: live.length } },
      };
    }
    happened = { k: 'l5.happened', x: { n: live.filter((a) => a.passed).length, m: live.length } };
    for (const [from, lb] of Object.entries(st.lobby ?? {})) {
      if (!lb.donateTo || lb.amount <= 0) continue;
      const a = live.find((x) => x.proposer === from);
      if (a && !a.votes[lb.donateTo]) cands.push({ about: [from, lb.donateTo], c: { k: 'l5.took', x: { name: lb.donateTo, donor: from, n: lb.amount } } });
    }
    for (const [from, lb] of Object.entries(st.lobby ?? {})) if (lb.donateTo && lb.amount > 0) cands.push({ about: [from, lb.donateTo], c: { k: 'l5.paidSecret', x: { name: from, to: lb.donateTo, n: lb.amount } } });
    const rich = tops(Object.fromEntries(ids.map((id) => [id, st.incomes?.[id] ?? 0])));
    if (rich.length === 1 && live.length && live.every((a) => !a.votes[rich[0]] || a.proposer === rich[0])) cands.push({ about: rich, c: { k: 'l5.richNo' } });
  }
  // The viewer's hidden reason: the first candidate about someone else (they knew their own cards).
  const hidden: TableFacts['hidden'] = {};
  for (const id of ids) hidden[id] = cands.find((c) => !c.about.includes(id))?.c ?? null;
  const calls = (s.play.calls ?? []).filter((c) => c.level === level);
  const unchecked = UNCHECKABLE.has(level) && s.play.claimLog.some((c) => c.level === level && c.lied && !calls.some((x) => x.round === c.round && x.target === c.pid));
  return { rows, happened, hidden, unchecked };
}
