// V13 (D-254): "the table remembers". Solo Play only: the human's own claim record from the last finished game
// on this device (claims checked, claims true). Nothing about anyone else is stored, and rooms never use this.
import type { GameState } from '../../engine/types';
import { HUMAN_ID } from '../../engine/engine';

export const RECORD_KEY = 'veil.play.lastRecord.v1';

export type Rec = { made: number; kept: number };

/** The record of the previous solo game on this device, or null (none, unreadable, or storage blocked). */
export function loadRecord(): Rec | null {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(RECORD_KEY);
    if (!raw) return null;
    const x = JSON.parse(raw) as Partial<Rec>;
    const made = Math.floor(Number(x.made));
    const kept = Math.floor(Number(x.kept));
    if (!(made > 0) || !(kept >= 0) || kept > made) return null;
    return { made: Math.min(100, made), kept: Math.min(100, kept) };
  } catch {
    return null;
  }
}

/** Keeps the human's record of a finished solo Play game (a game with no checked claims clears it). */
export function saveRecord(g: GameState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const r = g.reliability[HUMAN_ID] ?? { made: 0, kept: 0 };
    if (r.made > 0) localStorage.setItem(RECORD_KEY, JSON.stringify({ made: r.made, kept: r.kept }));
    else localStorage.removeItem(RECORD_KEY);
  } catch {
    // Storage blocked or full: bots simply do not remember.
  }
}

/** Whether `next` is the moment a solo game ended (the last summary). */
export function justFinished(prev: GameState, next: GameState): boolean {
  if (next.ruleset !== 'PLAY') return false;
  const done = (g: GameState) => g.phase.kind === 'END' || (g.phase.kind === 'LEVEL_DEBRIEF' && (g.mode !== 'LIFE' || g.levelIndex >= 5));
  return done(next) && !done(prev);
}
