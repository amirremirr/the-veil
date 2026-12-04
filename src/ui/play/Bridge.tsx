// V17 (D-276): "Your life so far", the screen before Episodes 2 to 5 of a life. Presentation only: no engine step,
// no logged action. Every line is a fact that carries over in the engine (bank, score, place, claim record).
import type { ViewState } from '../../engine/types';
import { t } from '../i18n';
import { coins } from '../labels';
import { BigButton, Stage } from './OnAir';
import { recordOf } from './Table';
import { placeAfter } from './Goal';

/** The viewer's bank at the start and end of episode `level` (rounded), or null. */
function bankAcross(v: ViewState, level: number): { a: number; b: number } | null {
  const hist = v.play!.bankHistory;
  const recs = hist.filter((h) => h.level === level);
  if (!recs.length) return null;
  const before = hist.filter((h) => h.level < level).slice(-1)[0];
  const a = before ? before.banks[v.viewer] : v.play!.startingBank;
  return { a: Math.round(a), b: Math.round(recs[recs.length - 1].banks[v.viewer]) };
}

/** True when a life's episode opens with "Your life so far" (Episodes 2 to 5). */
export const hasBridge = (v: ViewState): boolean => v.mode === 'LIFE' && v.levelIndex >= 2 && v.levelIndex <= 5;

/**
 * V17 (D-276): before Episodes 2 to 5 of a life: why this episode follows, your bank, your score and place, how the
 * last episode moved your bank, and your claim record. Only facts that carry over in the engine.
 */
export function Bridge({ v, onDone }: { v: ViewState; onDone: () => void }) {
  const n = v.levelIndex;
  const pl = v.play!;
  const sc = pl.score;
  const last = bankAcross(v, n - 1);
  const place = placeAfter(v, n - 1);
  const rec = recordOf(v, v.viewer);
  const bots = v.players.some((p) => p.id !== v.viewer && !p.isHuman);
  const lines: Array<[string, string]> = [];
  lines.push(['bank', t('play.bridge.bank', { b: coins(pl.banks[v.viewer]) })]);
  if (n === 2) lines.push(['score', t('play.bridge.scoreZero')]);
  else if (sc && place !== null) lines.push(['score', t('play.bridge.score', { s: coins(sc.total), r: place, n: v.players.length })]);
  if (last) lines.push(['last', t('play.bridge.last', { k: n - 1, a: coins(last.a), b: coins(last.b) })]);
  if (rec.m > 0) lines.push(['record', t(bots ? 'play.bridge.record' : 'play.bridge.recordRoom', { k: rec.k, m: rec.m })]);
  return (
    <Stage v={v} footer={<BigButton beatNext onClick={onDone}>{t('play.bridge.go')}</BigButton>}>
      <section className="my-auto" data-bridge={n} aria-labelledby="bridge-title">
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.bridge.label', { n })}</p>
        <h1 id="bridge-title" className="h-show mt-1 text-title leading-tight text-spot">
          {t(`play.bridge.title.${n}`)}
        </h1>
        <p className="mt-2 text-body leading-snug">{t(`play.bridge.why.${n}`)}</p>
        <ul className="mt-3 space-y-1 rounded-2xl bg-card px-3 py-2 text-small font-semibold leading-snug">
          {lines.map(([k, x]) => (
            <li key={k} data-bridge-line={k}>
              {x}
            </li>
          ))}
        </ul>
      </section>
    </Stage>
  );
}
