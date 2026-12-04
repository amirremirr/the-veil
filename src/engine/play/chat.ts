// V15 (D-265): chat in Play rooms. A short free-text line, public to the whole table, sent during any decision
// screen. Only in a Play game with at least PLAY.CHAT.MIN_HUMANS humans (a room; solo has no chat), only from a
// human (bots never chat), at most PLAY.CHAT.MAX_CHARS characters, and at most PLAY.CHAT.PER_ROUND lines per
// player per round. The engine enforces every limit; the page only mirrors them. Chat changes nothing in the
// game: no bot reads it, no score counts it. It is kept in the state (and the log) so every seat sees the same lines.
import type { GameState, PlayerId } from '../types';
import { PLAY } from './params';
import type { ChatLine } from './types';

/** The text as it is kept: control characters out, runs of white space made one space, trimmed. */
export function cleanChat(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const t = text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || [...t].length > PLAY.CHAT.MAX_CHARS) return null;
  return t;
}

/** True when this game has chat at all: Play, with at least two humans at the table. */
export function chatOn(s: Pick<GameState, 'play' | 'players'>): boolean {
  return !!s.play && s.players.filter((p) => p.isHuman).length >= PLAY.CHAT.MIN_HUMANS;
}

/** Lines this player has sent in the current round of the current episode. */
export function chatSent(s: GameState, pid: PlayerId): number {
  return (s.play?.chat ?? []).filter((c) => c.from === pid && c.level === s.levelIndex && c.round === s.round).length;
}

/** Lines this player may still send now (0 when chat is closed for them). */
export function chatLeft(s: GameState, pid: PlayerId): number {
  if (!chatOn(s) || s.phase.kind !== 'DECIDE' || !s.players.find((p) => p.id === pid)?.isHuman) return 0;
  return Math.max(0, PLAY.CHAT.PER_ROUND - chatSent(s, pid));
}

/** Send one line. False (and nothing changes) when any limit says no. */
export function sendChat(s: GameState, from: PlayerId, text: unknown): boolean {
  const t = cleanChat(text);
  if (t === null || chatLeft(s, from) <= 0) return false;
  const pl = s.play!;
  const chat: ChatLine[] = (pl.chat ??= []);
  chat.push({ id: chat.length ? chat[chat.length - 1].id + 1 : 1, from, text: t, level: s.levelIndex, round: s.round });
  return true;
}
