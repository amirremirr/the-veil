// Room protocol, version 1 (JSON over a WebSocket). Every client message is checked here for shape
// and size before the room looks at it; anything else is rejected. No DOM, no Worker APIs, so the
// root test suite can import it.
import type { Difficulty, LevelId, Mode, PlayerId, RulesVersion, StructuredMessage, ValuesCard, ViewState } from '../../src/engine/types';
import { compareRules } from '../../src/engine/version';
import { visibleState } from '../../src/engine/engine';
import { lockedIn, type Table } from '../../src/shared/flow';
import type { ChatRefusal } from '../../src/engine/play/chat';

export const PROTOCOL_VERSION = 1;

export const LIMITS = {
  /** Largest client message, in bytes. */
  MESSAGE_BYTES: 4096,
  /** Client messages per second per connection. */
  MESSAGES_PER_SECOND: 5,
  /** V15 (D-265): the longest chat text the protocol passes on (the engine's own limit is shorter, PLAY.CHAT.MAX_CHARS). */
  CHAT_RAW_MAX: 400,
  /** V16 (D-268): a chat line's client id (the page's own name for the line, so a retry is not sent twice). */
  CHAT_CID_MAX: 24,
  NAME_MIN: 1,
  NAME_MAX: 20,
  MAX_HUMANS: 4,
  /** A room's storage is deleted this long after its last activity. */
  ROOM_TTL_MS: 24 * 60 * 60 * 1000,
} as const;

/** Room codes: four letters, without the easily confused I, L and O (and no digits at all). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{4}$`);
export const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
/** V16 (D-268): a chat line's client id. */
export const CID_RE = new RegExp(`^[A-Za-z0-9_-]{1,${LIMITS.CHAT_CID_MAX}}$`);

export interface RoomSettings {
  mode: Mode;
  level?: LevelId;
  difficulty: Difficulty;
  /** Seats at the table, humans plus bots (2 to 4). Default 4. */
  nPlayers: 2 | 3 | 4;
  /**
   * V14 (D-257): 'PLAY' for a Play room (modes LIFE and EPISODE); absent for the economics mode (Study: FULL_RUN
   * and SINGLE_LEVEL), as every room before V14.
   */
  ruleset?: 'PLAY';
}

export type ClientMessage =
  /** `rules`: the page's engine rules (D-83). The server refuses a JOIN whose rules differ from its own. */
  /** `playRules` (V14, D-257): the page's Play rules, so a Play room also refuses a page with other Play numbers. */
  | { v: 1; type: 'JOIN'; name: string; token?: string; rules?: RulesVersion; playRules?: RulesVersion }
  | { v: 1; type: 'START'; mode: Mode; level?: LevelId; difficulty: Difficulty; nPlayers?: 2 | 3 | 4; ruleset?: 'PLAY' }
  /** V14 (D-259): host only, once the game is over: a new game at the same table (same people and bots, new seed). */
  | { v: 1; type: 'AGAIN' }
  | { v: 1; type: 'SEND_MESSAGE'; msg: StructuredMessage }
  /** V15 (D-265): a chat line in a Play room. Its limits (length, lines per round, who, when) are the engine's. */
  /** V16 (D-268): `cid`, the page's own id for the line: the server answers CHAT_OK with it, and a resend is not counted twice. */
  | { v: 1; type: 'CHAT'; text: string; cid?: string }
  /** V16 (D-269): host only: turn the room's chat off (or back on) for everyone. */
  | { v: 1; type: 'SET_CHAT'; on: boolean }
  | { v: 1; type: 'SUBMIT_DECISION'; decision: unknown }
  | { v: 1; type: 'SUBMIT_GUESSES'; guesses: Record<string, ValuesCard> }
  | { v: 1; type: 'READY' }
  | { v: 1; type: 'LEAVE' };

export interface LobbySeat {
  seat: string;
  name: string;
  connected: boolean;
}

export type ServerMessage =
  /** `rules`: the server's engine rules (D-75), so a client built from other rules can refuse to play. */
  | { v: 1; type: 'WELCOME'; code: string; yourSeat: string; token: string; rules?: RulesVersion; playRules?: RulesVersion }
  /** V16 (D-269): `chatOff`, true when the host turned the room's chat off. */
  | { v: 1; type: 'LOBBY'; code: string; seats: LobbySeat[]; host: string | null; settings: RoomSettings; started: boolean; chatOff?: boolean }
  /** V16 (D-268): the chat line with this client id is in the game (sent now, or already there from an earlier try). */
  | { v: 1; type: 'CHAT_OK'; cid: string }
  | {
      v: 1;
      type: 'STATE';
      view: ViewState;
      yourSeat: string;
      /** When the current screen's timer runs out (ms since epoch), or null when there is no timer. */
      deadline: number | null;
      /** Seats that have locked in on this screen (never what they chose). */
      lockedIn: string[];
      /** How many humans pressed Ready on this screen. */
      readyCount: number;
      /** The server's clock when this was sent, so clients can correct the countdown for clock skew. */
      serverNow: number;
    }
  /**
   * V16 (D-268): for a refused chat line, `ref` is its client id and `reason` says why (the engine's reason, or
   * OFF when the host turned chat off), so the chat sheet can show it.
   */
  | { v: 1; type: 'ERROR'; code: ErrorCode; message: string; ref?: string; reason?: ChatRefusal | 'OFF' | 'RATE' };

export type ErrorCode =
  | 'BAD_MESSAGE'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'NOT_JOINED'
  | 'BAD_TOKEN'
  | 'ROOM_FULL'
  | 'GAME_STARTED'
  | 'NOT_HOST'
  | 'NOT_STARTED'
  | 'INVALID_ACTION'
  | 'ROOM_CLOSED'
  /** The page and the server run different game rules (D-83). */
  | 'VERSION_MISMATCH'
  /** The room was closed because a deploy changed the rules it started under (D-83). */
  | 'CLOSED_BY_UPDATE';

const MODES: Mode[] = ['FULL_RUN', 'SINGLE_LEVEL'];
/** V14 (D-257): a Play room's modes: a whole life, or one episode. */
const PLAY_MODES: Mode[] = ['LIFE', 'EPISODE'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'NORMAL', 'HARD'];
const CARDS: ValuesCard[] = ['EGOIST', 'RAWLSIAN', 'UTILITARIAN', 'MERITOCRAT'];
const SHORT = /^[A-Za-z0-9_]{1,20}$/;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const HASH = /^[A-Za-z0-9._-]{1,64}$/;

/** A rules version as sent by a client: three short strings, nothing else (D-83). */
function rulesVersion(x: unknown): RulesVersion | null {
  if (!isObj(x) || !Object.keys(x).every((k) => ['rules', 'params', 'commit'].includes(k))) return null;
  const { rules, params, commit } = x;
  return typeof rules === 'string' && HASH.test(rules) && typeof params === 'string' && HASH.test(params) && typeof commit === 'string' && HASH.test(commit)
    ? { rules, params, commit }
    : null;
}

/**
 * The server's answer to a JOIN's rules (D-83): null to let it in, or VERSION_MISMATCH when the page runs
 * other rules or parameters, or sent none (a page built before D-83). A different commit alone is fine.
 */
export function joinRulesError(client: RulesVersion | undefined, server: RulesVersion): 'VERSION_MISMATCH' | null {
  return compareRules(client, server) === 'different' ? 'VERSION_MISMATCH' : null;
}

/** What players see for the version errors (the client shows its own copy of the same text). */
export const VERSION_MESSAGES = {
  VERSION_MISMATCH: 'The game was updated. Reload the page to play.',
  CLOSED_BY_UPDATE: 'This room closed because the game was updated.',
} as const;
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));

/** Strip control characters (C0, DEL, C1, and bidi/format controls), collapse spaces, trim. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  // eslint-disable-next-line no-control-regex
  const s = raw.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g, '').replace(/\s+/g, ' ').trim();
  const len = [...s].length;
  return len >= LIMITS.NAME_MIN && len <= LIMITS.NAME_MAX ? s : null;
}

function structuredMessage(m: unknown): StructuredMessage | null {
  if (!isObj(m) || typeof m.type !== 'string') return null;
  switch (m.type) {
    case 'SUPPORT':
    case 'OPPOSE':
      return onlyKeys(m, ['type', 'option']) && typeof m.option === 'string' && SHORT.test(m.option) ? { type: m.type, option: m.option } : null;
    case 'PROMISE':
      return onlyKeys(m, ['type', 'action']) && typeof m.action === 'string' && SHORT.test(m.action) ? { type: 'PROMISE', action: m.action } : null;
    case 'CLAIM_VALUES':
      return onlyKeys(m, ['type', 'card']) && CARDS.includes(m.card as ValuesCard) ? { type: 'CLAIM_VALUES', card: m.card as ValuesCard } : null;
    case 'ACCUSE':
      return onlyKeys(m, ['type', 'target', 'card']) && typeof m.target === 'string' && SHORT.test(m.target) && CARDS.includes(m.card as ValuesCard)
        ? { type: 'ACCUSE', target: m.target, card: m.card as ValuesCard }
        : null;
    case 'FLAVOR':
      return onlyKeys(m, ['type']) ? { type: 'FLAVOR' } : null;
    default:
      return null;
  }
}

/** Plain JSON data of bounded depth (decisions are checked by the engine after this). */
function plainData(x: unknown, depth = 0): boolean {
  if (depth > 4) return false;
  if (x === null || typeof x === 'boolean' || typeof x === 'string') return typeof x !== 'string' || x.length <= 40;
  if (typeof x === 'number') return Number.isFinite(x);
  if (Array.isArray(x)) return x.length <= 8 && x.every((y) => plainData(y, depth + 1));
  if (isObj(x)) return Object.keys(x).length <= 8 && Object.entries(x).every(([k, v]) => k.length <= 20 && plainData(v, depth + 1));
  return false;
}

/** Parse and check one client message. Returns the message, or an error code. */
export function parseClientMessage(raw: string | ArrayBuffer): ClientMessage | { error: ErrorCode } {
  if (typeof raw !== 'string') return { error: 'BAD_MESSAGE' };
  if (raw.length > LIMITS.MESSAGE_BYTES || new TextEncoder().encode(raw).length > LIMITS.MESSAGE_BYTES) return { error: 'TOO_LARGE' };
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return { error: 'BAD_MESSAGE' };
  }
  if (!isObj(m) || m.v !== PROTOCOL_VERSION || typeof m.type !== 'string') return { error: 'BAD_MESSAGE' };
  const bad = { error: 'BAD_MESSAGE' as const };
  switch (m.type) {
    case 'JOIN': {
      if (!onlyKeys(m, ['v', 'type', 'name', 'token', 'rules', 'playRules'])) return bad;
      const name = cleanName(m.name);
      if (!name) return bad;
      if (m.token !== undefined && (typeof m.token !== 'string' || !TOKEN_RE.test(m.token))) return bad;
      const rules = m.rules === undefined ? undefined : rulesVersion(m.rules);
      if (rules === null) return bad;
      const playRules = m.playRules === undefined ? undefined : rulesVersion(m.playRules);
      if (playRules === null) return bad;
      return { v: 1, type: 'JOIN', name, ...(m.token ? { token: m.token as string } : {}), ...(rules ? { rules } : {}), ...(playRules ? { playRules } : {}) };
    }
    case 'START': {
      if (!onlyKeys(m, ['v', 'type', 'mode', 'level', 'difficulty', 'nPlayers', 'ruleset'])) return bad;
      if (m.ruleset !== undefined && m.ruleset !== 'PLAY') return bad;
      const play = m.ruleset === 'PLAY';
      if (!(play ? PLAY_MODES : MODES).includes(m.mode as Mode) || !DIFFICULTIES.includes(m.difficulty as Difficulty)) return bad;
      const one = m.mode === 'SINGLE_LEVEL' || m.mode === 'EPISODE';
      if (one && ![1, 2, 3, 4, 5].includes(m.level as number)) return bad;
      if (!one && m.level !== undefined) return bad;
      if (m.nPlayers !== undefined && ![2, 3, 4].includes(m.nPlayers as number)) return bad;
      return {
        v: 1,
        type: 'START',
        mode: m.mode as Mode,
        difficulty: m.difficulty as Difficulty,
        ...(one ? { level: m.level as LevelId } : {}),
        ...(m.nPlayers !== undefined ? { nPlayers: m.nPlayers as 2 | 3 | 4 } : {}),
        ...(play ? { ruleset: 'PLAY' as const } : {}),
      };
    }
    case 'SEND_MESSAGE': {
      if (!onlyKeys(m, ['v', 'type', 'msg'])) return bad;
      const msg = structuredMessage(m.msg);
      return msg ? { v: 1, type: 'SEND_MESSAGE', msg } : bad;
    }
    case 'CHAT': {
      // Shape only: a string of reasonable size. The engine trims it and refuses anything over PLAY.CHAT.MAX_CHARS.
      if (!onlyKeys(m, ['v', 'type', 'text', 'cid']) || typeof m.text !== 'string' || m.text.length > LIMITS.CHAT_RAW_MAX) return bad;
      if (m.cid !== undefined && (typeof m.cid !== 'string' || !CID_RE.test(m.cid))) return bad;
      return { v: 1, type: 'CHAT', text: m.text, ...(m.cid ? { cid: m.cid as string } : {}) };
    }
    case 'SET_CHAT': {
      if (!onlyKeys(m, ['v', 'type', 'on']) || typeof m.on !== 'boolean') return bad;
      return { v: 1, type: 'SET_CHAT', on: m.on };
    }
    case 'SUBMIT_DECISION': {
      if (!onlyKeys(m, ['v', 'type', 'decision']) || !('decision' in m) || !plainData(m.decision)) return bad;
      return { v: 1, type: 'SUBMIT_DECISION', decision: m.decision };
    }
    case 'SUBMIT_GUESSES': {
      if (!onlyKeys(m, ['v', 'type', 'guesses']) || !isObj(m.guesses)) return bad;
      const entries = Object.entries(m.guesses);
      if (entries.length > 3 || !entries.every(([k, c]) => SHORT.test(k) && CARDS.includes(c as ValuesCard))) return bad;
      return { v: 1, type: 'SUBMIT_GUESSES', guesses: Object.fromEntries(entries) as Record<string, ValuesCard> };
    }
    case 'READY':
    case 'LEAVE':
    case 'AGAIN':
      return onlyKeys(m, ['v', 'type']) ? { v: 1, type: m.type } : bad;
    default:
      return bad;
  }
}

/** Allowed browser origins: the production site, this project's Vercel previews, and localhost. */
export function originAllowed(origin: string | null, patterns: string): boolean {
  if (!origin) return false;
  return patterns
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .some((p) => {
      const re = new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+')}$`);
      return re.test(origin);
    });
}

/** A random room code. `rand` returns a uniform integer in [0, n). */
export function makeCode(rand: (n: number) => number): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[rand(CODE_ALPHABET.length)];
  return s;
}

/**
 * V14 (D-260): the STATE message one seat receives. The room sends exactly this, and the privacy test builds the
 * same message for every seat to check that no seat receives another's private information. The view is the
 * seat's own (visibleState): never another seat's pending choice, only who has locked in.
 */
export function stateMessage(t: Table, seat: PlayerId, deadline: number | null, now: number): Extract<ServerMessage, { type: 'STATE' }> {
  return {
    v: 1,
    type: 'STATE',
    view: visibleState(t.game, seat, { hideSeed: true }),
    yourSeat: seat,
    deadline,
    lockedIn: lockedIn(t),
    readyCount: t.ready.length,
    serverNow: now,
  };
}
