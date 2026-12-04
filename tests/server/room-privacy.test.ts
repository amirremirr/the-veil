// V14 (D-260): Play in a room. The room sends each seat stateMessage(table, seat); these tests build that exact
// message for every seat after every change of the table, with three people and a computer player, in every
// episode and in a whole life, and fail if one seat receives another's private information: income, effort,
// talent, risk card and worry, training and its cost, a peek's result, a lobby payment, a fair-tax answer, an
// unmarked prediction, or a choice that is locked in but not yet revealed. They also play every Play decision
// screen by the timeout rule and by a dropped seat (the Study rooms' rules), and check that every decision a
// person can send passes the room protocol's size checks.
import { describe, expect, it } from 'vitest';
import { reduce } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { isRevealPrivate } from '../../src/engine/core';
import { PREDICTION, predictionOptions } from '../../src/engine/play/table';
import { newTable, pendingHumans, screenKey, screenKind, tableStep, type Table } from '../../src/shared/flow';
import { parseClientMessage, stateMessage } from '../../server/src/protocol';
import { againConfig, gameOver } from '../../server/src/room-rules';
import type { GameState, LevelId, PlayerId, SetupConfig, ViewState } from '../../src/engine/types';

const HUMANS = ['p1', 'p2', 'p3'];

function start(cfg: Partial<SetupConfig>): Table {
  const config: SetupConfig = {
    mode: 'EPISODE',
    level: 1,
    ruleset: 'PLAY',
    nPlayers: 4,
    difficulty: 'NORMAL',
    seed: 'v14-privacy',
    botSamples: 30,
    skipCounterfactual: true,
    humans: HUMANS.map((id, i) => ({ id, name: `Person ${i + 1}` })),
    ...cfg,
  } as SetupConfig;
  return newTable(reduce(null as unknown as GameState, { type: 'START_RUN', config }));
}

/** A person's decision: the timeout rule's, with a bold claim from p1, a call from p2, and a guess when offered. */
function decide(g: GameState, pid: PlayerId): unknown {
  let d = autoDecision(g, pid);
  const step = g.phase.step ?? '';
  if (g.levelIndex === 2 && step === 'EFFORT' && pid === 'p1') d = { ...(d as object), claim: 'LOT' };
  if (g.levelIndex === 3 && step === 'CLAIM' && pid === 'p1') d = 'LOW';
  if (g.levelIndex === 4 && step === 'CLAIM' && pid === 'p1') d = 'TRAINED';
  if (pid === 'p2' && d && typeof d === 'object' && 'call' in d) d = { ...(d as object), call: 'p1#L' };
  const pr = PREDICTION[g.levelIndex];
  if (pr && (step === pr.step || step === pr.alt) && (!pr.firstRoundOnly || g.round === 1)) {
    const opts = predictionOptions(g.levelIndex, g.players.map((p) => p.id), pid);
    if (opts.length) d = { __guess: opts[(HUMANS.indexOf(pid) + g.levelIndex) % opts.length], d };
  }
  return d;
}

const keysOf = (x: unknown) => (x && typeof x === 'object' ? Object.keys(x) : []);
const onlyMe = (x: unknown, me: PlayerId, why: string) => expect(keysOf(x).filter((k) => k !== me), why).toEqual([]);

type LV = Record<string, unknown> & { rounds?: Array<Record<string, unknown>>; current?: Record<string, unknown> };

/** Everything `me` must not see of anyone else, checked on the message the room sends to `me`. */
function checkSeat(t: Table, me: PlayerId): void {
  const g = t.game;
  const msg = JSON.parse(JSON.stringify(stateMessage(t, me, null, 0))) as { view: ViewState; yourSeat: string };
  expect(msg.yourSeat).toBe(me);
  const v = msg.view;
  const at = `${g.levelIndex}:${g.phase.kind}:${g.phase.step ?? ''} seat ${me}`;
  const reveal = isRevealPrivate(g.phase);
  expect(v.seed, at).toBe(v.revealAll ? g.seed : '');
  // Nobody's held or submitted choice is in a view, only who has locked in.
  expect(JSON.stringify(v), at).not.toContain('"pending"');
  expect(JSON.stringify(v), at).not.toContain('"held"');
  for (const p of v.players) if (p.id !== me && !reveal) expect(p.privateInfo, `${at} privateInfo of ${p.id}`).toBeUndefined();
  if (!reveal && !v.revealAll) onlyMe(v.scores, me, `${at} scores`);
  if (!v.revealAll) for (const h of v.history) onlyMe(h.M, me, `${at} history`);
  const pl = v.play!;
  // Predictions: your own; someone else's only once the episode has marked it.
  for (const x of pl.predictions ?? []) if (x.pid !== me) expect(x.right, `${at} unmarked prediction of ${x.pid}`).not.toBeUndefined();
  for (const x of g.play!.predictions ?? []) if (x.pid !== me && x.right === undefined) expect(pl.predictions ?? []).not.toContainEqual(expect.objectContaining({ pid: x.pid, level: x.level }));
  if (!v.revealAll)
    for (const h of pl.bankHistory) {
      onlyMe(h.ledger, me, `${at} ledger`);
      onlyMe(h.parts, me, `${at} parts`);
      onlyMe(h.partsStart, me, `${at} partsStart`);
    }
  expect(pl.trail ?? [], at).toEqual(g.play!.trail?.[me] ?? []);
  const lv = (v.levelView ?? {}) as LV;
  const ls = g.levelState as Record<string, unknown>;
  if (g.phase.kind === 'VALUES_REVEAL' || !v.levelView) return;
  if (g.levelIndex === 1) {
    // Income: your own, and only after your own peek or the reveal. Nobody's dealt income in the view.
    const dealt = ls.dealt as Record<PlayerId, number>;
    if (lv.myIncome !== undefined) expect(lv.myIncome, at).toBe(dealt[me]);
    expect(Object.keys(lv), at).not.toContain('dealt');
  }
  if (g.levelIndex === 2) {
    expect(lv.myTalent, at).toBe((ls.talents as Record<PlayerId, number>)[me]);
    if (!lv.cardsOpen) {
      expect(lv.talents, at).toBeUndefined();
      for (const r of [...(lv.rounds ?? []), ...(lv.current ? [lv.current] : [])]) {
        // The cameras event (D-153) shows that round's effort, and so its luck, to everyone.
        if (!r.cameras) {
          onlyMe(r.effort, me, `${at} effort`);
          onlyMe(r.luck, me, `${at} luck`);
        }
        expect(r.beliefs, at).toBeUndefined();
      }
    }
  }
  if (g.levelIndex === 3) {
    expect(lv.myType, at).toBe((ls.types as Record<PlayerId, string>)[me]);
    if (!reveal && !ls.leaked && !ls.cardsRevealed) expect(lv.types, `${at} risk cards`).toBeUndefined();
    if (!reveal && !ls.cardsRevealed) expect(lv.worry, `${at} worry`).toBeUndefined();
    if (!reveal) for (const r of lv.rounds ?? []) onlyMe(r.pEff, me, `${at} pEff`);
  }
  if (g.levelIndex === 4) {
    expect(lv.myCostBase, at).toBe((ls.costs as Record<PlayerId, number>)[me]);
    expect(Object.keys(lv), at).not.toContain('costs');
    if (!lv.cardsOpen)
      for (const r of [...(lv.rounds ?? []), ...(lv.current ? [lv.current] : [])]) {
        onlyMe(r.costs, me, `${at} training cost`);
        const job = (r.job ?? {}) as Record<PlayerId, string>;
        expect(keysOf(r.train).filter((id) => id !== me && job[id] !== 'COMPLEX'), `${at} training`).toEqual([]);
        expect(r.reads, at).toBeUndefined();
      }
  }
  if (g.levelIndex === 5) {
    const open = reveal || (g.phase.kind === 'REVEAL' && g.phase.step === 'AMENDMENTS') || ['ROUND_SUMMARY', 'GUESS', 'LEVEL_DEBRIEF', 'RUN_DEBRIEF', 'END'].includes(g.phase.kind);
    expect(lv.myFair1, at).toBe((ls.fair1 as Record<PlayerId, number> | undefined)?.[me]);
    if (!open) {
      expect(lv.fair1, `${at} fair1`).toBeUndefined();
      expect(lv.fair2, `${at} fair2`).toBeUndefined();
      for (const a of (lv.amendments ?? []) as Array<{ votes: object }>) expect(a.votes, `${at} amendment votes`).toEqual({});
      const real = (ls.lobby ?? {}) as Record<PlayerId, { donateTo: PlayerId | null; amount: number }>;
      const leaked = (lv as { leaked?: boolean }).leaked;
      for (const [id, lb] of Object.entries((lv.lobby ?? {}) as Record<PlayerId, { donateTo: PlayerId | null; amount: number }>))
        if (id !== me && real[id]?.donateTo !== me && !leaked) expect(lb, `${at} lobby of ${id}`).toMatchObject({ donateTo: null, amount: 0 });
    }
  }
}

/** A choice locked in but not yet revealed changes nothing in anyone else's message (beyond "locked in"). */
function sameExceptLocks(a: Table, b: Table, me: PlayerId): void {
  const strip = (t: Table) => {
    const m = JSON.parse(JSON.stringify(stateMessage(t, me, null, 0))) as { view: Record<string, unknown>; lockedIn?: unknown };
    delete m.lockedIn;
    delete m.view.waitingOn;
    return m;
  };
  expect(strip(b)).toEqual(strip(a));
}

interface Run {
  /** Decision steps (level:step) that took a choice from a person, by the timeout rule, by a dropped seat. */
  chosen: Set<string>;
  timedOut: Set<string>;
  dropped: Set<string>;
  final: Table;
  claims: number;
  calls: number;
  marked: number;
}

/**
 * Play to the end. `idle` never acts (the timer runs out for it); `gone` is disconnected (played by the timeout
 * rule at once, as a room does after two missed decisions); everyone else decides with `decide`.
 */
function play(t: Table, opts: { idle?: PlayerId; gone?: PlayerId } = {}): Run {
  const run: Run = { chosen: new Set(), timedOut: new Set(), dropped: new Set(), final: t, claims: 0, calls: 0, marked: 0 };
  const connected = HUMANS.filter((id) => id !== opts.gone);
  for (let guard = 0; guard < 6000 && !gameOver(t.game); guard++) {
    for (const me of HUMANS) checkSeat(t, me);
    const g = t.game;
    const k = screenKind(g);
    let next: Table | null = null;
    const pend = pendingHumans(t);
    const step = `${g.levelIndex}:${k === 'predecision' ? 'pre' : g.phase.step ?? g.phase.kind}`;
    if (k === 'info') {
      const who = connected.find((id) => !t.ready.includes(id));
      next = who ? tableStep(t, { type: 'READY', from: who }, connected) : tableStep(t, { type: 'TIMEOUT' }, connected);
    } else if (opts.gone && pend.includes(opts.gone)) {
      next = tableStep(t, { type: 'AUTO', from: opts.gone }, connected);
      run.dropped.add(step);
    } else {
      const who = pend.find((id) => id !== opts.idle);
      if (who && k === 'decision') {
        const d = decide(g, who);
        // Every decision a person sends must pass the room protocol (size and depth limits).
        const parsed = parseClientMessage(JSON.stringify({ v: 1, type: 'SUBMIT_DECISION', decision: d }));
        expect(parsed, `${step} ${JSON.stringify(d)}`).not.toHaveProperty('error');
        next = tableStep(t, { type: 'DECIDE', from: who, decision: d }, connected) ?? tableStep(t, { type: 'DECIDE', from: who, decision: autoDecision(g, who) }, connected);
        expect(next, `${step} refused ${JSON.stringify(d)}`).not.toBeNull();
        run.chosen.add(step);
        if (next && screenKey(next.game) === screenKey(g)) for (const me of HUMANS.filter((id) => id !== who)) sameExceptLocks(t, next, me);
      } else if (who && k === 'predecision') {
        next = tableStep(t, { type: 'AUTO', from: who }, connected);
        run.chosen.add(step);
        if (next && screenKey(next.game) === screenKey(g)) for (const me of HUMANS.filter((id) => id !== who)) sameExceptLocks(t, next, me);
      } else if (who && k === 'guess') {
        next = tableStep(t, { type: 'GUESSES', from: who, guesses: {} }, connected);
      } else {
        if (pend.includes(opts.idle!) && (k === 'decision' || k === 'predecision')) run.timedOut.add(step);
        next = tableStep(t, { type: 'TIMEOUT' }, connected);
      }
    }
    expect(next, `stuck at ${step}`).not.toBeNull();
    t = next!;
  }
  for (const me of HUMANS) checkSeat(t, me);
  expect(gameOver(t.game), 'the game ends').toBe(true);
  const pl = t.game.play!;
  run.claims = pl.claimLog.filter((c) => HUMANS.includes(c.pid) && c.said !== 'SILENT').length;
  run.calls = (pl.calls ?? []).filter((c) => HUMANS.includes(c.caller)).length;
  run.marked = (pl.predictions ?? []).filter((x) => x.right !== undefined).length;
  run.final = t;
  return run;
}

const EPISODES: LevelId[] = [1, 2, 3, 4, 5];

describe('a Play room sends each seat only what that seat may see (D-260)', () => {
  for (const level of EPISODES) {
    it(`Episode ${level}: three people and a bot, every message to every seat`, () => {
      const r = play(start({ level, seed: `v14-privacy-${level}` }));
      expect(r.chosen.size).toBeGreaterThan(0);
      // Each person's guess is marked at the end and then shown to everyone, with the outcome.
      const preds = r.final.game.play!.predictions ?? [];
      expect(preds.length).toBe(3);
      for (const x of preds) expect(x.truth, JSON.stringify(x)).toMatch(/^(NOBODY|[a-z0-9]+(,[a-z0-9]+)*)$/);
      const seen = stateMessage(r.final, 'p1', null, 0).view.play!;
      expect(seen.predictions!.map((x) => x.pid).sort()).toEqual(HUMANS);
      expect(seen.guesses).toEqual(Object.fromEntries(HUMANS.map((id) => [id, { guessed: 1, right: preds.find((x) => x.pid === id)!.right ? 1 : 0 }])));
    }, 120_000);
  }
  it('a whole life, 2 people and 2 bots on Hard', () => {
    const t = newTable(
      reduce(null as unknown as GameState, {
        type: 'START_RUN',
        config: { mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'HARD', seed: 'v14-life', botSamples: 30, skipCounterfactual: true, humans: [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }] } as SetupConfig,
      }),
    );
    // HUMANS has a p3 the table does not seat: it is never pending, and its "view" is a spectator's.
    const r = play(t);
    expect(r.final.game.levelsPlayed.length + 1).toBeGreaterThanOrEqual(5);
  }, 300_000);
  it('the people claim and call each other in a room (Episode 2)', () => {
    const r = play(start({ level: 2, seed: 'v14-calls' }));
    expect(r.claims).toBeGreaterThan(0);
    expect(r.calls).toBeGreaterThan(0);
  }, 120_000);
});

describe('timeouts and dropped seats on every Play decision screen (D-261)', () => {
  for (const level of EPISODES) {
    it(`Episode ${level}: the timer decides for an idle seat, and a dropped seat is played at once`, () => {
      const a = play(start({ level, seed: `v14-idle-${level}` }), { idle: 'p3' });
      const b = play(start({ level, seed: `v14-idle-${level}` }), { gone: 'p3' });
      // Every decision screen p3 had was decided by the timeout rule (idle) or straight away (dropped).
      const p3Steps = (r: Run) => [...r.timedOut, ...r.dropped];
      expect(p3Steps(a).length).toBeGreaterThan(0);
      expect(p3Steps(b).length).toBeGreaterThan(0);
      expect(new Set(p3Steps(b))).toEqual(new Set(p3Steps(a)));
    }, 180_000);
  }
});

describe('the room protocol takes Play rooms (D-257)', () => {
  const start = (x: object) => parseClientMessage(JSON.stringify({ v: 1, type: 'START', difficulty: 'NORMAL', ...x }));
  it('Play: a whole life or one episode, 2 to 4 seats', () => {
    expect(start({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 3 })).toEqual({ v: 1, type: 'START', mode: 'LIFE', difficulty: 'NORMAL', nPlayers: 3, ruleset: 'PLAY' });
    expect(start({ mode: 'EPISODE', level: 4, ruleset: 'PLAY' })).toEqual({ v: 1, type: 'START', mode: 'EPISODE', level: 4, difficulty: 'NORMAL', ruleset: 'PLAY' });
    expect(start({ mode: 'EPISODE', ruleset: 'PLAY' })).toHaveProperty('error');
    expect(start({ mode: 'LIFE', level: 2, ruleset: 'PLAY' })).toHaveProperty('error');
    expect(start({ mode: 'FULL_RUN', ruleset: 'PLAY' })).toHaveProperty('error');
    expect(start({ mode: 'LIFE' })).toHaveProperty('error');
    expect(start({ mode: 'LIFE', ruleset: 'STUDY' })).toHaveProperty('error');
    expect(start({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 5 })).toHaveProperty('error');
  });
  it('the economics mode as before', () => {
    expect(start({ mode: 'FULL_RUN' })).toEqual({ v: 1, type: 'START', mode: 'FULL_RUN', difficulty: 'NORMAL' });
    expect(start({ mode: 'SINGLE_LEVEL', level: 2 })).toEqual({ v: 1, type: 'START', mode: 'SINGLE_LEVEL', level: 2, difficulty: 'NORMAL' });
  });
  it('AGAIN, and the Play rules in JOIN', () => {
    expect(parseClientMessage('{"v":1,"type":"AGAIN"}')).toEqual({ v: 1, type: 'AGAIN' });
    expect(parseClientMessage('{"v":1,"type":"AGAIN","seed":"x"}')).toHaveProperty('error');
    const rv = { rules: 'a', params: 'b', commit: 'c' };
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'JOIN', name: 'Ana', rules: rv, playRules: rv }))).toMatchObject({ playRules: rv });
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'JOIN', name: 'Ana', rules: rv, playRules: { rules: 'a' } }))).toHaveProperty('error');
  });
});


describe('"Same table again" in a room (D-259)', () => {
  it('same people and bots, a new seed; the bots remember each person\'s record, and the guess records carry on', () => {
    const r = play(start({ level: 2, seed: 'v14-again' }));
    const old = r.final.game;
    const c = againConfig(old, 'room-ABCD-next');
    expect(c.seed).toBe('room-ABCD-next');
    expect(c.humans).toEqual(old.config.humans);
    expect(c.botKeys).toEqual(old.players.filter((p) => !p.isHuman).map((p) => p.id));
    for (const id of HUMANS) if (old.reliability[id]?.made) expect(c.remembered?.[id]).toEqual({ made: old.reliability[id].made, kept: old.reliability[id].kept });
    const next = newTable(reduce(null as unknown as GameState, { type: 'START_RUN', config: c }));
    expect(next.game.players.map((p) => p.id)).toEqual(old.players.map((p) => p.id));
    const v = stateMessage(next, 'p2', null, 0).view.play!;
    // The new game shows last game's guesses as this session's record, and each person's remembered record.
    expect(v.guesses).toEqual(stateMessage(r.final, 'p2', null, 0).view.play!.guesses);
    expect(v.remembered).toEqual(c.remembered);
    // A second round of "again" adds this game's guesses to the session.
    const r2 = play(next);
    const c2 = againConfig(r2.final.game, 'room-ABCD-third');
    for (const id of HUMANS) expect(c2.session![id].guessed).toBe(2);
  }, 240_000);
});
