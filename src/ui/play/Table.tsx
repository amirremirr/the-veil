// V11 "Read the table": the records under the podiums, the episode's free guess, and the summary's grid (what
// each player knew, said and did, what happened), its hidden reason and the turning point. Presentation only:
// everything comes from the viewer's view (the engine computes the facts once the episode's cards are public).
import { useState } from 'react';
import type { LevelId, ViewState } from '../../engine/types';
import { PREDICTION, predictionOptions, type Cell } from '../../engine/play/table';
import type { NearMiss, TurningPoint } from '../../engine/play/types';
import { t } from '../i18n';
import { pct } from '../labels';
import { shortName } from '../game';
import { timesWord } from './logic';
import { regimeName } from './Episode3';
import { Face } from './OnAir';

// ---------------------------------------------------------------------------------------------------------
// Records under the podiums (D-246).

/** A player's record this life (or episode): claims kept of claims checked, and calls right of calls made. */
export function recordOf(v: ViewState, id: string): { k: number; m: number; r: number; c: number } {
  const rec = v.play?.record?.[id] ?? { made: 0, kept: 0 };
  const calls = (v.play?.calls ?? []).filter((c) => c.caller === id);
  return { k: rec.kept, m: rec.made, r: calls.filter((c) => c.lie).length, c: calls.length };
}

const Bubble = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="inline-block align-[-1px]" fill="currentColor">
    <path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
  </svg>
);
const Target = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="inline-block align-[-1px]" fill="none" stroke="currentColor" strokeWidth="3">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
  </svg>
);

/** V14 (D-258): a small crystal ball for a player's predictions this room session. */
const Ball = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="inline-block align-[-1px]" fill="none" stroke="currentColor" strokeWidth="3">
    <circle cx="12" cy="10" r="7" />
    <path d="M6 21h12" strokeLinecap="round" />
  </svg>
);

/** V14 (D-258): in a room, a player's predictions this room session (marked so far), or null. */
export function guessRecordOf(v: ViewState, id: string): { right: number; guessed: number } | null {
  const g = v.play?.guesses?.[id];
  return g && g.guessed > 0 ? g : null;
}

/** The record in words, for screen readers (the podium's own label carries it). */
export function recordLabel(v: ViewState, id: string): string {
  const x = recordOf(v, id);
  const prev = v.play?.remembered?.[id];
  const room = !!v.play?.guesses;
  const g = guessRecordOf(v, id);
  const now = t(x.c ? 'play.rec.a11y' : 'play.rec.a11yNoCalls', { name: shortName(v, id), k: x.k, m: x.m, r: x.r, c: x.c });
  return [
    now,
    prev ? t(room ? 'play.rec.prevRoomA11y' : 'play.rec.prevA11y', { k: prev.kept, m: prev.made }) : '',
    g ? t('play.rec.guessA11y', { r: g.right, g: g.guessed }) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** V13 (D-254): a looping arrow for the record bots remember from your previous game on this device. */
const Again = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="inline-block align-[-1px]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
    <path d="M20 12a8 8 0 1 1-3-6.2" />
    <path d="M18 2v5h-5" />
  </svg>
);

/** One short line under a podium: a speech bubble with claims kept, a target with calls right (only once there is one). */
export function RecordLine({ v, id }: { v: ViewState; id: string }) {
  const x = recordOf(v, id);
  const prev = v.play?.remembered?.[id];
  const g = guessRecordOf(v, id);
  if (!x.m && !x.c && !prev && !g) return null;
  const label = recordLabel(v, id);
  return (
    <span className="relative block whitespace-nowrap text-[13px] font-semibold leading-tight text-soft" title={label} data-record={id} data-record-k={x.k} data-record-m={x.m} data-record-r={x.r} data-record-c={x.c}>
      <span aria-hidden>
        {(x.m > 0 || (!prev && !g)) && (
          <>
            <Bubble /> {t('play.rec.claims', { k: x.k, m: x.m })}{' '}
          </>
        )}
        {prev && (
          <span data-record-prev={`${prev.kept}/${prev.made}`}>
            <Again /> {t('play.rec.prev', { k: prev.kept, m: prev.made })}{' '}
          </span>
        )}
        {x.c > 0 && (
          <>
            <Target /> {t('play.rec.calls', { r: x.r, c: x.c })}{' '}
          </>
        )}
        {g && (
          <span data-record-guess={`${g.right}/${g.guessed}`}>
            <Ball /> {t('play.rec.guess', { r: g.right, g: g.guessed })}
          </span>
        )}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------
// The free guess (D-242): one optional tap on an existing decision screen. The pick rides on the screen's
// decision as { __guess, d }; the engine records it and it pays nothing.

let pending: { key: string; pick: string } | null = null;
const keyOf = (v: { levelIndex: number; phaseIdx: number }) => `${v.levelIndex}:${v.phaseIdx}`;

/** Wrap a decision with the guess picked on this screen (the store calls this when a decision is sent). */
export function withGuess(g: { levelIndex: number; phaseIdx: number } | null | undefined, decision: unknown): unknown {
  if (decision === undefined || !pending) return decision;
  const p = pending;
  pending = null;
  // In a room (no local game) the engine checks the screen.
  return !g || p.key === keyOf(g) ? { __guess: p.pick, d: decision } : decision;
}

/** Whether the viewer may still guess on this screen (the engine checks again). */
export function guessOpen(v: ViewState): boolean {
  // V21 (D-301): the free guess pays nothing; it stays where others see it ("Only Ana guessed right."), in a
  // game with two or more people, and is gone from solo games, where it was one more thing on a decision screen.
  if (v.players.filter((p) => p.isHuman).length < 2) return false;
  const d = PREDICTION[v.levelIndex];
  if (!d || !v.play || (v.phase.step !== d.step && v.phase.step !== d.alt)) return false;
  if (d.firstRoundOnly && v.round !== 1) return false;
  return !(v.play.predictions ?? []).some((x) => x.pid === v.viewer && x.level === v.levelIndex);
}

function optionLabel(v: ViewState, o: string): string {
  if (/^P[1-4]$/.test(o)) return t(`play.l1.rule.${o}.name`);
  if (o === 'NOBODY' || o === 'YES' || o === 'NO') return t(`play.guess.${o}`);
  return shortName(v, o);
}

export function GuessRow({ v }: { v: ViewState }) {
  const [pick, setPick] = useState<string | null>(null);
  if (!guessOpen(v)) return null;
  const q = PREDICTION[v.levelIndex].q;
  const opts = predictionOptions(v.levelIndex, v.players.map((p) => p.id), v.viewer);
  const choose = (o: string | null) => {
    setPick(o);
    pending = o ? { key: keyOf(v), pick: o } : null;
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1 rounded-2xl border-2 border-dashed border-line px-2 py-1" role="group" aria-label={t('play.guess.a11y', { q: t(`play.guess.q.${q}`) })} data-guess={q} onClick={(e) => e.stopPropagation()}>
      <p className="me-auto text-small font-semibold leading-snug">
        <span className="font-bold text-spot">{t('play.guess.label')}:</span> {t(`play.guess.q.${q}`)}
      </p>
      {opts.map((o) => (
        <button key={o} type="button" aria-pressed={pick === o} onClick={() => choose(pick === o ? null : o)} className={`min-h-[44px] rounded-full px-2.5 text-small font-bold ${pick === o ? 'bg-spot text-onspot' : 'bg-card'}`} data-guess-pick={o}>
          {optionLabel(v, o)}
        </button>
      ))}
    </div>
  );
}

/** The summary's line on the viewer's guess this episode, or null when they made none. */
export function guessResult(v: ViewState): string | null {
  if (v.play?.guesses) return roomGuesses(v);
  const x = (v.play?.predictions ?? []).find((p) => p.pid === v.viewer && p.level === v.levelIndex);
  if (!x || x.right === undefined) return null;
  return t('play.guess.result', { pick: optionLabel(v, x.pick), res: t(x.right ? 'play.guess.right' : 'play.guess.wrong') });
}

/**
 * V14 (D-258): in a room, after the episode: what happened, then every player's guess with right or wrong, and
 * "Only X guessed right." when exactly one of two or more guessers was. Null when nobody guessed.
 */
export function roomGuesses(v: ViewState): string | null {
  const xs = (v.play?.predictions ?? []).filter((p) => p.level === v.levelIndex && p.right !== undefined);
  if (!xs.length) return null;
  const order = v.players.map((p) => p.id);
  xs.sort((a, b) => order.indexOf(a.pid) - order.indexOf(b.pid));
  const truth = xs[0].truth;
  const answer = truth === undefined ? '' : truth === 'NOBODY' ? t('play.guess.NOBODY') : truth.split(',').map((id) => shortName(v, id)).join(', ');
  const parts = [
    answer ? t(`play.guess.answer.${xs[0].q}`, { x: answer }) : '',
    ...xs.map((x) => t('play.guess.each', { name: shortName(v, x.pid), pick: optionLabel(v, x.pick), res: t(x.right ? 'play.guess.right' : 'play.guess.wrong') })),
  ];
  const right = xs.filter((x) => x.right);
  if (xs.length > 1 && right.length === 1) parts.push(t('play.guess.onlyOne', { name: shortName(v, right[0].pid) }));
  return parts.filter(Boolean).join(' ');
}

// ---------------------------------------------------------------------------------------------------------
// The summary's facts (D-243 to D-245).

type Result = {
  table?: { rows: Record<string, { knew: Cell; said: Cell; did: Cell }>; happened: Cell; unchecked?: boolean };
  hidden?: Cell | null;
  turningPoint?: TurningPoint | null;
};
const resultOf = (v: ViewState) => (v.levelResults[v.levelIndex] ?? {}) as Result;

/** A cell's text: copy key under play.table (or play.hidden), its values turned into words. */
function cellText(v: ViewState, base: string, c: Cell): string {
  const x: Record<string, string | number> = { ...(c.x ?? {}) };
  for (const k of ['name', 'other', 'donor', 'to']) if (typeof x[k] === 'string') x[k] = shortName(v, x[k] as string);
  for (const k of ['rule', 'a', 'b']) if (typeof x[k] === 'string' && /^P[1-4]$/.test(x[k] as string)) x[k] = t(`play.l1.rule.${x[k]}.name`);
  if (typeof x.b === 'string' && ['LITTLE', 'SOME', 'LOT'].includes(x.b)) x.b = t(`play.l2.band.${x.b}`);
  for (const k of ['risk', 'worry', 'v']) if (typeof x[k] === 'string') x[k] = t(`play.table.word.${x[k]}`);
  if (typeof x.regime === 'string') x.regime = regimeName(x.regime as 'VOL');
  if (base === 'play.hidden' && typeof x.n === 'number' && /lied|highLied|worrier|trainedNoJob|untrainedJob/.test(c.k)) x.n = timesWord(x.n);
  const text = t(`${base}.${c.k}`, x);
  return c.lie ? t('play.table.lie', { x: text }) : text;
}

/** The grid: a column per player, rows Knew / Said / Did. Cells are a word or two. */
export function SummaryTable({ v }: { v: ViewState }) {
  const r = resultOf(v).table;
  if (!r) return null;
  const rows: Array<['knew' | 'said' | 'did', string]> = [
    ['knew', t('play.table.knew')],
    ['said', t('play.table.said')],
    ['did', t('play.table.did')],
  ];
  return (
    <table className="mt-2 w-full table-fixed border-separate border-spacing-x-1 text-left text-small leading-tight" data-table>
      <thead>
        <tr>
          <th className="w-12" aria-hidden />
          {/* The players as their characters (names for screen readers), so the grid's words are its answers. */}
          {v.players.map((p) => (
            <th key={p.id} scope="col" className="pb-0.5 font-bold" aria-label={shortName(v, p.id)} data-col={p.id}>
              <span aria-hidden title={shortName(v, p.id)}>
                <Face v={v} p={p} size={32} />
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([k, label]) => (
          <tr key={k} data-row={k}>
            <th scope="row" className="py-0.5 text-[13px] font-bold uppercase tracking-wider text-soft">
              {label}
            </th>
            {v.players.map((p) => {
              const c = r.rows[p.id]?.[k];
              return (
                <td key={p.id} className={`break-words py-0.5 font-semibold ${c?.lie ? 'text-stamp' : ''}`}>
                  {c ? cellText(v, 'play.table', c) : ''}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The grid's words as a player reads them (names, row labels and every cell), for the summary's word budget. */
export function gridWords(v: ViewState): number {
  const r = resultOf(v).table;
  if (!r) return 0;
  const w = (x: string) => x.trim().split(/\s+/).filter(Boolean).length;
  let n = 3;
  for (const p of v.players) for (const k of ['knew', 'said', 'did'] as const) if (r.rows[p.id]?.[k]) n += w(cellText(v, 'play.table', r.rows[p.id][k]));
  return n;
}

export function happenedText(v: ViewState): string | null {
  const r = resultOf(v).table;
  return r ? cellText(v, 'play.table', r.happened) : null;
}

export function hiddenText(v: ViewState): string | null {
  const h = resultOf(v).hidden;
  return h ? cellText(v, 'play.hidden', h) : null;
}

/** The turning point as one line, or null (shown only when the engine found one). */
export function turnText(v: ViewState, change: (nm: NearMiss) => string): string | null {
  const tp = resultOf(v).turningPoint;
  if (!tp) return null;
  const ch = change({ kind: tp.kind, round: tp.round, from: tp.from, to: tp.to, gain: tp.gain });
  const same = tp.first.length === tp.firstBefore.length && tp.first.every((x) => tp.firstBefore.includes(x));
  if (!same) {
    const who = tp.first.map((id) => (id === v.viewer ? t('play.turn.you') : shortName(v, id))).join(t('play.barBeat.and'));
    return t(tp.first.length > 1 ? 'play.turn.firstTie' : 'play.turn.first', { change: ch, r: tp.round, who });
  }
  if (tp.policy === null) return null;
  const lvl = v.levelIndex;
  const policy =
    lvl === 1 ? t(`play.l1.rule.${tp.policy}.name`) : lvl === 2 ? t('play.turn.tax', { t: pct(Number(tp.policy)) }) : lvl === 3 ? regimeName(tp.policy as 'VOL') : lvl === 4 ? t(`levels.4.policies.${tp.policy}.name`) : t('play.turn.rules');
  return t('play.turn.policy', { change: ch, r: tp.round, policy });
}

/** V12.1 (D-251): why an unchecked claim went uncalled, when a lie nobody could check got through this episode. */
export function uncheckedText(v: ViewState): string | null {
  return resultOf(v).table?.unchecked ? t(v.levelIndex === 3 ? 'play.summary.uncheckedRisk' : 'play.summary.unchecked') : null;
}

/**
 * V21 (D-302): the viewer's life, episode by episode, for the end of a life: what they knew, said and did, what
 * happened at the table, and their bank change. From each episode's stored summary facts (levelResults[e].table,
 * public once that episode's reveal flipped the cards) and the public bank history.
 */
export function lifeRows(v: ViewState, change: Record<number, number>): Array<{ ep: number; knew: string; said: string; did: string; happened: string; change: number }> {
  const out: Array<{ ep: number; knew: string; said: string; did: string; happened: string; change: number }> = [];
  for (const ep of [1, 2, 3, 4, 5]) {
    const r = (v.levelResults[ep as LevelId] as Result | undefined)?.table;
    const row = r?.rows[v.viewer];
    if (!r || !row) continue;
    out.push({ ep, knew: cellText(v, 'play.table', row.knew), said: cellText(v, 'play.table', row.said), did: cellText(v, 'play.table', row.did), happened: cellText(v, 'play.table', r.happened), change: change[ep] ?? 0 });
  }
  return out;
}
