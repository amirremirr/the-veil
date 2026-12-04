// The pure reducer: (state, action) => state. Bots act inside the reducer.
import { BOT_ORDER, BOT_PROFILES, VALUES_DECK, BOT, TALK } from './params';
import {
  botRng,
  gameRng,
  ids,
  initBeliefs,
  isRevealPrivate,
  makeBotProfile,
  messageAllowed,
  playerOf,
  studyNoMissions,
} from './core';
import { initRng, flavorIndex } from './rng';
import { updateFromDecisions, updateFromMessage } from './bots/beliefs';
import { botMessages } from './bots/messaging';
import { LEVELS } from './levels';
import { level4Counterfactual } from './counterfactual';
import { assertSameRules, currentRules } from './version';
import { initPlay, playDrawEvent, playStartEpisode, PLAYABLE_EPISODES } from './play/rules';
import { PLAY } from './play/params';
import { playView } from './play/view';
import { drawHonesty } from './play/claims';
import { nearMisses } from './play/nearMiss';
import { resolvePredictions, tableFacts, takeGuess } from './play/table';
import { sendChat } from './play/chat';
import type { TurningPoint } from './play/types';
import type {
  Action,
  GameState,
  LevelId,
  Phase,
  Player,
  PlayerId,
  SetupConfig,
  StructuredMessage,
  ViewState,
} from './types';

export const HUMAN_ID = 'you';

/** The human seats a config asks for, in seat order. Solo: one human with HUMAN_ID. */
export function humanSeats(config: SetupConfig): Array<{ id: PlayerId; name: string }> {
  if (config.allBots) return [];
  if (config.humans?.length) return config.humans;
  return [{ id: HUMAN_ID, name: config.humanName || 'You' }];
}

export const humanIds = (s: GameState): PlayerId[] => s.players.filter((p) => p.isHuman).map((p) => p.id);

/** One level only: Study's SINGLE_LEVEL or Play's EPISODE. */
export const isSingle = (mode: SetupConfig['mode']): boolean => mode === 'SINGLE_LEVEL' || mode === 'EPISODE';

/** Study runs FULL_RUN and SINGLE_LEVEL; Play runs LIFE and EPISODE (Play spec 3.2). */
function checkMode(config: SetupConfig): void {
  const play = config.ruleset === 'PLAY';
  if (play !== (config.mode === 'LIFE' || config.mode === 'EPISODE')) throw new Error(`mode ${config.mode} does not belong to ruleset ${config.ruleset ?? 'STUDY'}`);
  if (config.mode === 'EPISODE' && !PLAYABLE_EPISODES.includes(config.level ?? 1)) throw new Error(`episode ${config.level ?? 1} is not built yet`);
}

export function createInitialState(config: SetupConfig): GameState {
  checkMode(config);
  const seed = config.seed || 'meritopia';
  const s: GameState = {
    version: 1,
    rules: currentRules(config.ruleset),
    seed,
    rng: initRng(seed),
    mode: config.mode,
    difficulty: config.difficulty,
    config,
    players: [],
    levelIndex: isSingle(config.mode) ? config.level ?? 1 : 1,
    round: 0,
    phase: { kind: 'VALUES_REVEAL', round: 0 },
    phaseQueue: [],
    phaseIdx: 0,
    pending: {},
    talkSent: {},
    levelState: null,
    levelsPlayed: [],
    history: [],
    messages: [],
    nextMessageId: 1,
    reliability: {},
    botBeliefs: {},
    scores: {},
    botSamples: config.botSamples ?? BOT.MC_SAMPLES,
    levelResults: {},
    log: [],
  };
  const g = gameRng(s);
  const n = config.nPlayers;
  const humans = humanSeats(config);
  if (humans.length > n) throw new Error('more humans than seats');
  if (new Set(humans.map((h) => h.id)).size !== humans.length) throw new Error('duplicate human seat id');
  if (humans.some((h) => (BOT_ORDER as string[]).includes(h.id))) throw new Error('human seat id clashes with a bot');
  const nBots = n - humans.length;
  // Same draws as solo play: one bot shuffle, one deck shuffle; humans take the first cards in seat order.
  const drawn = g.shuffle(BOT_ORDER).slice(0, nBots);
  // V13 (D-253): "Same table again" seats the same bots; the shuffle above is still drawn.
  const want = config.botKeys;
  const botKeys =
    want && want.length === nBots && new Set(want).size === nBots && want.every((k) => (BOT_ORDER as string[]).includes(k)) ? ([...want] as typeof drawn) : drawn;
  const cards = g.shuffle(VALUES_DECK);
  const players: Player[] = [];
  for (const h of humans) {
    players.push({
      id: h.id,
      name: h.name,
      isHuman: true,
      values: cards[players.length],
      privateInfo: {},
      publicInfo: {},
    });
  }
  botKeys.forEach((key) => {
    players.push({
      id: key,
      name: BOT_PROFILES[key].name,
      isHuman: false,
      botProfile: makeBotProfile(key, config.difficulty),
      values: cards[players.length],
      privateInfo: {},
      publicInfo: {},
    });
  });
  // V5 N1 (D-210): in Play there are no missions. The deck is still shuffled above (the same draws as before),
  // but each bot keeps its own fixed values trait and a human's values are their own bank.
  if (config.ruleset === 'PLAY') for (const p of players) p.values = p.isHuman ? 'EGOIST' : PLAY.BOT_TRAITS[p.id as keyof typeof PLAY.BOT_TRAITS];
  // V10 (D-231): Study without missions. Bots keep their dealt card as a hidden personality; a human's values are
  // their own money (used only by the timeout rule and the "best for your money" debrief lines).
  else for (const p of players) if (p.isHuman) p.values = 'EGOIST';
  s.players = players;
  for (const p of players) {
    s.scores[p.id] = { byLevel: [0, 0, 0, 0, 0], points: [0, 0, 0, 0, 0], guessBonus: 0 };
    s.reliability[p.id] = { made: 0, kept: 0 };
  }
  initBeliefs(s);
  // Play state exists only in Play games, so a Study state has exactly the fields it had before (D-93).
  if (config.ruleset === 'PLAY') {
    s.ruleset = 'PLAY';
    s.play = initPlay(s);
    // v2 Section 3.5: honesty traits, once per life, from the bot stream.
    s.play.honesty = drawHonesty(s, botRng(s));
  }
  // V5 N1, V10 (D-231): there is no mission card to reveal, so a game starts at its first level or episode.
  startLevel(s, s.levelIndex);
  return s;
}

function def(s: GameState) {
  return LEVELS[s.levelIndex];
}

export function _startLevel(s: GameState, level: LevelId): void {
  startLevel(s, level);
}

function startLevel(s: GameState, level: LevelId): void {
  s.levelIndex = level;
  s.round = 1;
  s.levelsPlayed.push(level);
  // Messages and private info are per level.
  for (const p of s.players) p.privateInfo = {};
  for (const p of s.players) p.publicInfo = {};
  const d = LEVELS[level];
  if (s.play) playStartEpisode(s, level);
  d.init(s);
  if (s.play) {
    // Play: the episode's own round count, and the card guess before the summary when humans play (Play spec 7.4).
    const phases = d.phases(s);
    const last = phases[phases.length - 1]?.round ?? d.rounds;
    // V5 N1: no mission guess before the summary.
    s.phaseQueue = [{ kind: 'INTRO', round: 1 }, ...phases, { kind: 'LEVEL_DEBRIEF', round: last }];
  } else s.phaseQueue = [{ kind: 'INTRO', round: 1 }, ...d.phases(s), { kind: 'LEVEL_DEBRIEF', round: d.rounds }];
  s.phaseIdx = 0;
  enterPhase(s);
  // D-155: in a life, keep the state at each episode's start so the near miss can replay only that episode.
  if (s.play && s.mode === 'LIFE' && !s.cf && !s.config.skipCounterfactual && s.players.some((p) => p.isHuman)) {
    const { play, ...rest } = s;
    const { episodeSnap: _drop, ...pl } = play!;
    s.play!.episodeSnap = JSON.stringify({ ...rest, log: [], play: pl });
  }
}

function enterPhase(s: GameState): void {
  const phase = s.phaseQueue[s.phaseIdx];
  s.phase = phase;
  if (phase.round > 0) s.round = phase.round;
  s.pending = {};
  if (s.phase.kind === 'VALUES_REVEAL' || s.phase.kind === 'GUESS' || s.phase.kind === 'RUN_DEBRIEF' || s.phase.kind === 'END') return;
  const d = def(s);
  // Play: an event card (or a quiet week) is drawn before every round (Play spec 6.1).
  if (s.play && phase.kind === 'BRIEFING') playDrawEvent(s, gameRng(s));
  d.onEnter?.(s, phase);
  switch (phase.kind) {
    case 'TALK': {
      s.talkSent = {};
      if (s.cf?.fast) break;
      for (const p of s.players) {
        if (p.isHuman) continue;
        for (const msg of botMessages(s, d, phase, p.id)) sendMessage(s, p.id, msg);
      }
      break;
    }
    case 'DECIDE': {
      const deciders = d.deciders(s, phase.step!);
      for (const pid of deciders) {
        if (playerOf(s, pid).isHuman) continue;
        s.pending[pid] = d.botDecide(s, pid, phase.step!);
      }
      if (deciders.every((pid) => pid in s.pending)) resolveDecide(s);
      break;
    }
    case 'LEVEL_DEBRIEF': {
      // Drop unchecked claims that never met their decision.
      for (const m of s.messages) if (m.level === s.levelIndex && !m.resolved) m.resolved = true;
      // Play scores on banks (Play spec 4.3), not level points; bots make their card guess now (D-99).
      if (!s.play) awardLevelPoints(s);
      // Counterfactual sandboxes only read the rounds, so they skip the debrief (and its card's-best lines).
      if (s.cf) break;
      const result = d.debrief(s) as Record<string, unknown>;
      if (s.levelIndex === 4 && !s.play && !s.cf && !s.config.skipCounterfactual) result.counterfactual = level4Counterfactual(s);
      // V11 (D-242 to D-245): predictions are marked, and the summary's facts are read from the finished episode.
      if (s.play) {
        resolvePredictions(s);
        const tf = tableFacts(s);
        if (tf) {
          result.table = { rows: tf.rows, happened: tf.happened, ...(tf.unchecked ? { unchecked: true } : {}) };
          const byHuman = (result.byHuman ?? {}) as Record<PlayerId, Record<string, unknown>>;
          for (const h of humanIds(s)) byHuman[h] = { ...(byHuman[h] ?? {}), hidden: tf.hidden[h] ?? null };
          result.byHuman = byHuman;
        }
      }
      // Play v2 Section 6.1: each human's near miss, by replaying the episode with one decision changed.
      // V11 (D-245): the same replays give the turning point.
      if (s.play && !s.config.skipCounterfactual) {
        const tp: Record<PlayerId, TurningPoint | null> = {};
        const nm = nearMisses(s, tp);
        const byHuman = (result.byHuman ?? {}) as Record<PlayerId, Record<string, unknown>>;
        for (const [h, x] of Object.entries(nm)) byHuman[h] = { ...(byHuman[h] ?? {}), nearMiss: x, turningPoint: tp[h] ?? null };
        result.byHuman = byHuman;
      }
      s.levelResults[s.levelIndex] = result;
      break;
    }
    default:
      break;
  }
}

function awardLevelPoints(s: GameState): void {
  const L = s.levelIndex - 1;
  // V10 (D-231): without missions a level's points are the money earned in it (as in Play, the score is money).
  const pts = s.players.map((p) => s.scores[p.id].byLevel[L]);
  s.players.forEach((p, i) => (s.scores[p.id].points[L] = pts[i]));
}

function resolveDecide(s: GameState): void {
  const d = def(s);
  const step = s.phase.step!;
  const decisions = { ...s.pending };
  d.resolve(s, step, decisions);
  // Reliability (Section 6.3).
  for (const m of s.messages) {
    if (m.level !== s.levelIndex || m.resolved || m.checkStep !== step) continue;
    if (!(m.from in decisions)) continue;
    if (m.msg.type !== 'SUPPORT' && m.msg.type !== 'PROMISE') {
      m.resolved = true;
      continue;
    }
    m.resolved = true;
    m.kept = d.messageKept(s, step, m.msg, decisions[m.from]);
    s.reliability[m.from].made++;
    if (m.kept) s.reliability[m.from].kept++;
  }
  if (d.observable.includes(step) && !s.cf?.fast) updateFromDecisions(s, d, step, decisions);
  advance(s);
}

function advance(s: GameState): void {
  const cur = s.phase.kind;
  if (cur === 'VALUES_REVEAL') {
    startLevel(s, s.levelIndex);
    return;
  }
  if (cur === 'LEVEL_DEBRIEF') {
    // Play LIFE (v1 Section 3.2, D-155): the five episodes in order, banks carried over, then the Receipts.
    if (s.mode === 'LIFE') {
      if (s.levelIndex < 5) startLevel(s, (s.levelIndex + 1) as LevelId);
      else {
        s.phaseQueue = [{ kind: 'RUN_DEBRIEF', round: 0 }, { kind: 'END', round: 0 }];
        s.phaseIdx = 0;
        enterPhase(s);
      }
      return;
    }
    if (s.mode === 'FULL_RUN' && s.levelIndex < 5) {
      startLevel(s, (s.levelIndex + 1) as LevelId);
      return;
    }
    if (s.mode === 'FULL_RUN') {
      // V10 (D-231): no card guesses; the run ends with its summary.
      s.phaseQueue = [{ kind: 'RUN_DEBRIEF', round: 0 }, { kind: 'END', round: 0 }];
      s.phaseIdx = 0;
      enterPhase(s);
      return;
    }
    s.phaseQueue = [{ kind: 'END', round: 0 }];
    s.phaseIdx = 0;
    enterPhase(s);
    return;
  }
  if (s.phaseIdx + 1 < s.phaseQueue.length) {
    s.phaseIdx++;
    enterPhase(s);
  }
}

function sendMessage(s: GameState, from: PlayerId, msg: StructuredMessage): boolean {
  if (s.phase.kind !== 'TALK') return false;
  const sent = s.talkSent[from] ?? 0;
  if (sent >= TALK.MAX_MESSAGES) return false;
  const d = def(s);
  if (!messageAllowed(d.talkMenu(s, s.phase), msg, s, from)) return false;
  s.talkSent[from] = sent + 1;
  const m = {
    id: s.nextMessageId++,
    from,
    msg,
    level: s.levelIndex,
    round: s.round,
    variant: flavorIndex(s.seed, `msg-${s.nextMessageId}`, 997),
    checkStep: d.checkStep(s, s.phase, msg),
  };
  s.messages.push(m);
  updateFromMessage(s, m);
  return true;
}

/** Mutating step. Returns false if the action was invalid in the current state. */
export function step(s: GameState, action: Action): boolean {
  switch (action.type) {
    case 'START_RUN':
      return false;
    case 'ADVANCE': {
      const k = s.phase.kind;
      if (k === 'DECIDE' || k === 'GUESS' || k === 'END') return false;
      if (k === 'RUN_DEBRIEF') {
        s.phaseIdx++;
        enterPhase(s);
        return true;
      }
      advance(s);
      return true;
    }
    case 'SEND_MESSAGE': {
      if (!playerOf(s, action.from)?.isHuman) return false;
      return sendMessage(s, action.from, action.msg);
    }
    case 'CHAT':
      // V15 (D-265): Play rooms only; every limit is checked in sendChat.
      return sendChat(s, action.from, action.text, action.cid);
    case 'SUBMIT_DECISION': {
      if (s.phase.kind !== 'DECIDE') return false;
      const d = def(s);
      const stepId = s.phase.step!;
      if (!d.deciders(s, stepId).includes(action.from)) return false;
      if (action.from in s.pending) return false;
      // V11 (D-242): a Play human's optional prediction rides on the decision; it never reaches the episode's rules.
      const guess = s.play && playerOf(s, action.from)?.isHuman ? takeGuess(s, action.from, action.decision) : { d: action.decision, record: () => undefined };
      const v = d.validate(s, stepId, action.from, guess.d);
      if (v === null) return false;
      guess.record();
      s.pending[action.from] = v;
      // V5 N1: a Play human's choices, in order, for the end-of-life "You played like..." (their own only).
      if (s.play && playerOf(s, action.from).isHuman) ((s.play.trail ??= {})[action.from] ??= []).push({ level: s.levelIndex, round: s.round, step: stepId, d: structuredClone(v) });
      if (d.deciders(s, stepId).every((pid) => pid in s.pending)) resolveDecide(s);
      return true;
    }
    case 'SUBMIT_GUESSES':
      // V10 (D-231): no game has a GUESS phase any more (Play since V5, Study since V10), so guesses are never valid.
      return false;
  }
}

/** Pure reducer. Invalid actions return the same state object. */
export function reduce(state: GameState, action: Action): GameState {
  if (action.type === 'START_RUN') {
    const s = createInitialState(action.config);
    s.log.push({ action });
    return s;
  }
  const s = structuredClone(state);
  if (!step(s, action)) return state;
  s.log.push({ action });
  return s;
}

/**
 * Replay a log from scratch. Exact only under the rules the log was made with (D-75): pass the recorded
 * rules to refuse a log from other rules (throws RulesMismatchError) instead of silently replaying it.
 */
export function replay(log: GameState['log'], recorded?: { rules?: GameState['rules'] }): GameState {
  if (recorded) assertSameRules(recorded);
  let s: GameState | null = null;
  for (const { action } of log) {
    if (action.type === 'START_RUN') s = reduce(null as unknown as GameState, action);
    else if (s) s = reduce(s, action);
  }
  if (!s) throw new Error('empty log');
  return s;
}

export function waitingOn(s: GameState): PlayerId[] {
  if (s.phase.kind === 'DECIDE') return def(s).deciders(s, s.phase.step!).filter((p) => !(p in s.pending));
  if (s.phase.kind === 'GUESS') return humanIds(s).filter((p) => !(p in s.pending));
  return [];
}

export function totalScore(s: GameState, pid: PlayerId): number {
  const sc = s.scores[pid];
  return sc.points.reduce((a, b) => a + b, 0) + sc.guessBonus;
}

/**
 * Debrief data that differs per human (the card's best choice, Level 2 luck answers, the Level 5
 * card's-best line) is stored under `byHuman`. A viewer gets only their own entry, merged into the result,
 * so the UI reads the same fields as in solo play and never sees another human's entry.
 */
export function personalize<T>(result: T, viewer: PlayerId): T {
  if (!result || typeof result !== 'object' || !('byHuman' in (result as object))) return result;
  const { byHuman, ...rest } = result as T & { byHuman?: Record<PlayerId, object> };
  return { ...rest, ...(byHuman?.[viewer] ?? {}) } as T;
}

export interface ViewOptions {
  /**
   * Multiplayer: the seed would let a client recompute every hidden draw, so it is blank until every
   * card is public (the run summary, a single level's summary, and the end).
   */
  hideSeed?: boolean;
}

/** The only thing the UI renders. Hides private information (Section 9.3). */
export function visibleState(s: GameState, viewer: PlayerId, opts: ViewOptions = {}): ViewState {
  const revealPrivate = isRevealPrivate(s.phase);
  const revealValues =
    s.phase.kind === 'RUN_DEBRIEF' ||
    s.phase.kind === 'END' && s.mode === 'FULL_RUN' ||
    (isSingle(s.mode) && (s.phase.kind === 'LEVEL_DEBRIEF' || s.phase.kind === 'END'));
  const level = s.phase.kind === 'VALUES_REVEAL' ? null : LEVELS[s.levelIndex];
  const scoresVisible = revealPrivate;
  const history = s.history.map((r) => {
    if (revealValues) return r;
    const M: Record<string, number> = {};
    const S: Record<string, number> = {};
    if (viewer in r.M) {
      M[viewer] = r.M[viewer];
      S[viewer] = r.S[viewer];
    }
    if (scoresVisible) Object.assign(S, r.S);
    return { ...r, M, S };
  });
  const scores: GameState['scores'] = {};
  for (const p of s.players) {
    if (p.id === viewer || scoresVisible || revealValues) scores[p.id] = structuredClone(s.scores[p.id]);
  }
  const human = s.players.find((p) => p.id === viewer);
  const results = revealPrivate ? s.levelResults : pickPublicResults(s);
  const levelResults: ViewState['levelResults'] = {};
  for (const [k, r] of Object.entries(results)) levelResults[Number(k) as LevelId] = personalize(structuredClone(r), viewer);
  let guesses: ViewState['guesses'];
  // V10 (D-231): without missions nobody's values card is shown, and the bots' beliefs about cards stay inside.
  const noMissions = studyNoMissions(s);
  if ((s.phase.kind === 'RUN_DEBRIEF' || s.phase.kind === 'END') && s.guesses) {
    guesses = { human: structuredClone(s.guesses.byHuman?.[viewer] ?? (human?.isHuman ? s.guesses.human : {})), bots: structuredClone(s.guesses.bots) };
  }
  return {
    viewer,
    seed: opts.hideSeed && !revealValues ? '' : s.seed,
    mode: s.mode,
    difficulty: s.difficulty,
    players: s.players.map((p) => {
      const mine = p.id === viewer;
      return {
        id: p.id,
        name: p.name,
        isHuman: p.isHuman,
        publicInfo: structuredClone(p.publicInfo),
        botKey: p.botProfile?.key,
        // V10 (D-231): nobody's values card or trait is ever in a view (Play's bots show theirs only by what they do).
        values: undefined,
        privateInfo: mine || revealPrivate ? structuredClone(p.privateInfo) : undefined,
      };
    }),
    levelIndex: s.levelIndex,
    round: s.round,
    phase: s.phase,
    phaseIdx: s.phaseIdx,
    queue: structuredClone(s.phaseQueue),
    waitingOn: waitingOn(s),
    hasSubmitted: viewer in s.pending,
    talkSent: s.talkSent[viewer] ?? 0,
    levelView: level ? personalizeView(structuredClone(level.view(s, viewer, revealPrivate)), viewer) : null,
    levelResults,
    history,
    messages: structuredClone(s.messages),
    scores,
    reliability: revealPrivate ? structuredClone(s.reliability) : undefined,
    botBeliefs:
      !noMissions && (s.phase.kind === 'RUN_DEBRIEF' || s.phase.kind === 'END') && human
        ? Object.fromEntries(Object.entries(s.botBeliefs).map(([b, m]) => [b, structuredClone(m[viewer])]))
        : undefined,
    guesses,
    revealAll: revealValues,
    ...(s.play ? { play: playView(s, viewer, revealValues) } : {}),
  };
}

function pickPublicResults(s: GameState): ViewState['levelResults'] {
  // Debriefs of finished levels contain only information that the debrief already revealed.
  const out: ViewState['levelResults'] = {};
  for (const [k, v] of Object.entries(s.levelResults)) if (Number(k) !== s.levelIndex) out[Number(k) as LevelId] = v;
  return out;
}

/** A level view may carry its debrief; personalize that too. */
function personalizeView(view: unknown, viewer: PlayerId): unknown {
  if (view && typeof view === 'object' && 'debrief' in view) {
    const v = view as { debrief?: unknown };
    if (v.debrief) v.debrief = personalize(v.debrief, viewer);
  }
  return view;
}

export function phaseLabel(p: Phase): string {
  return p.step ? `${p.kind}:${p.step}` : p.kind;
}

export { ids, botRng };
