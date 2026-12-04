// H4 (D-194): "Call it", on the move screen of every episode, and the round's call results with stamps.
import type { CallRecord } from '../../engine/play/types';
import type { Message, ViewState } from '../../engine/types';
import { PLAY } from '../../engine/play/params';
import { parseCall, stakeOf as stakeSize } from '../../engine/play/calls';
import { t } from '../i18n';
import { shortName } from '../game';
import { verbOn } from './logic';
import { useCallRegistration, useStageCue, type CastCue } from './Cast';
import { useFirstTime } from './Coach';
import { useEffect } from 'react';
import { sfx } from './sound';

/** Other contestants with a claim this round (optionally only claims matching `filter`), callable now. */
export function claimantsNow(v: ViewState, filter?: (value: string) => boolean): string[] {
  // V15 (D-264): Call it is on from Episode 1 in a life too (UI V4 unlocked it in Episode 3).
  if (!PLAY.CALL_ENABLED || !verbOn(v, 'call')) return [];
  const out = new Set<string>();
  for (const m of v.messages as Message[]) {
    if (m.level !== v.levelIndex || m.round !== v.round || m.msg.type !== 'CLAIM' || m.from === v.viewer) continue;
    const value = (m.msg as { value: string }).value;
    if (value === 'SILENT' || (filter && !filter(value))) continue;
    out.add(m.from);
  }
  return [...out];
}

/**
 * Gameplay audit (D-228): while bots never call (PLAY.CALL_BOTS off), only the human can call. Said
 * plainly wherever calling is explained, so the one-sided rule is not hidden.
 */
export function soloCalls(v: ViewState): boolean {
  return !PLAY.CALL_BOTS && v.players.some((p) => p.id !== v.viewer && !p.isHuman);
}

/**
 * UI V3 (U1): "Call it" is a tap on a claimant's speech bubble on the stage (then "Call it for 10?").
 * This registers the move screen's call with the stage and shows one line saying how, or who you call.
 */
export function CallChips({ v, claimants, value, onPick, short = false }: { v: ViewState; claimants: string[]; value: string | null; onPick: (x: string | null) => void; short?: boolean }) {
  useCallRegistration({ claimants, value, onPick });
  // UI V4 (V1): the first time, the line under the bubbles is the coach hint for calling.
  // V6 (D-218): `short` (Episode 4's HireBot screen): no hint, and a three-word line while calling.
  const first = useFirstTime('call', claimants.length > 0 && !short);
  if (short) {
    if (!value) return null;
    return (
      <p className="mt-1 text-small font-bold text-stamp" data-call aria-live="polite">
        {t('play.cast.callingShort', { name: shortName(v, parseCall(value).target), n: stakeSize(parseCall(value).size).stake })}
      </p>
    );
  }
  // After the first time, the bubbles' own "Call it?" tags are the hint; the line shows only while calling.
  if (!claimants.length || (!value && !first)) return null;
  return (
    <p className={`mt-1 text-small ${value ? 'font-bold text-stamp' : first ? 'font-semibold text-spot' : 'text-soft'}`} data-call data-coach={first && !value ? 'call' : undefined} aria-live="polite">
      {value ? t('play.cast.callingLine', { name: shortName(v, parseCall(value).target), n: stakeSize(parseCall(value).size).stake }) : first ? t(soloCalls(v) ? 'play.coach.callSolo' : 'play.coach.call', { win: PLAY.CALL_PAYOUT, n: PLAY.CALL_STAKE }) : t('play.cast.callHint', { n: PLAY.CALL_STAKE })}
    </p>
  );
}

/** A call record's stake and payout (records carry a stake only when confidence stakes are on). */
function stakeOf(stake?: number): { stake: number; payout: number } {
  if (stake === undefined) return stakeSize('N');
  return { stake, payout: (stake * PLAY.CALL_PAYOUT) / PLAY.CALL_STAKE };
}

/** One call as a line: "Ugo called Chet. Chet was lying. +20." */
export function callLine(v: ViewState, c: CallRecord): string {
  const you = c.caller === v.viewer;
  // V12 (D-247): bots call too, so the viewer can be the one called.
  const onYou = c.target === v.viewer;
  const { stake, payout } = stakeOf(c.stake);
  return t(c.lie ? (you ? 'play.call.caughtYou' : onYou ? 'play.call.caughtOnYou' : 'play.call.caught') : you ? 'play.call.wrongYou' : onYou ? 'play.call.wrongOnYou' : 'play.call.wrong', {
    caller: shortName(v, c.caller),
    target: shortName(v, c.target),
    n: c.lie ? payout : stake,
  });
}

/** This round's call results with CAUGHT / CALLED WRONG stamps and one line from Dash. */
export function CallResults({ v, quiet = false }: { v: ViewState; quiet?: boolean }) {
  const calls = (v.play?.calls ?? []).filter((c) => c.level === v.levelIndex && c.round === v.round);
  // UI V3 (U1): CAUGHT lands on the liar, CALLED WRONG on the caller.
  const cue: CastCue = { stamps: {}, expr: {} };
  for (const c of calls) {
    if (c.lie) {
      cue.stamps![c.target] = { text: t('play.call.stampCaught'), tone: 'stamp' };
      cue.expr![c.target] = 'caught';
      cue.expr![c.caller] = 'smug';
    } else {
      cue.stamps![c.caller] = { text: t('play.call.stampWrong'), tone: 'ink' };
      cue.expr![c.caller] = 'sad';
      cue.expr![c.target] = 'pleased';
    }
  }
  useStageCue('calls', calls.length ? cue : null);
  // UI V4 (V4): being caught and catching someone each have their own sound.
  const mine = calls.find((c) => c.caller === v.viewer && c.lie) ? 'catch' : calls.find((c) => c.target === v.viewer && c.lie) ? 'caught' : null;
  useEffect(() => {
    if (mine) sfx(mine, 0.2);
  }, [mine]);
  if (!calls.length) return null;
  return (
    <div className="mt-2" data-calls>
      {/* UI V4 (V3): with "What your choices did" on the screen, the calls are rows there (quiet). */}
      {!quiet &&
        calls.map((c, k) => (
          <p key={k} className="text-small">
            {callLine(v, c)}
          </p>
        ))}
    </div>
  );
}
