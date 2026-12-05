// V19 (D-286 to D-289): Episode 3's explainer screens, in the flow before a decision. Every number comes from the
// view (src/engine/play/view.ts l3Numbers, src/engine/levels/level3.ts view) and the engine's formulas
// (premiumFor, mandatoryContribution). Presentation only: nothing here changes a rule.
import type { ViewState } from '../../engine/types';
import { REGIMES, type Regime } from '../../engine/levels/level3';
import { t } from '../i18n';
import { coins, pct } from '../labels';
import { BigButton, Stage } from './OnAir';

type L3Lite = { premium: number | null; insurerActive: boolean; members?: string[] };
const lv3 = (v: ViewState) => v.levelView as L3Lite;

/** The numbers a regime preview needs (the view's Episode 3 numbers). */
export type RegimeNums = { loss: number; loading: number; pBar: number; mandateExtra: number; pLow: number; pHigh: number };

/**
 * V19 (D-289): the average cost of one round for a player of each risk type, with no gym, under each rule.
 * Market: the cheaper of the price and risk x loss (no cover if SafeHands has left). Cover for all: the plan's
 * share (LOADING x coverage x LOSS x the table's average risk, plus any extra, as `mandatoryContribution`) plus
 * the part of the expected loss the plan does not cover. An estimate: the plan's share uses the table's average
 * risk, not the real mix, and people may use the gym.
 */
export function regimePreview(n: RegimeNums, premium: number | null): Array<{ regime: Regime; low: number; high: number }> {
  const cover = (r: Regime) => (r === 'M50' ? 0.5 : 1);
  const plan = (c: number) => n.loading * c * n.loss * n.pBar + n.mandateExtra;
  const cost = (r: Regime, p: number) => (r === 'VOL' ? (premium === null ? p * n.loss : Math.min(premium, p * n.loss)) : plan(cover(r)) + (1 - cover(r)) * p * n.loss);
  return REGIMES.map((regime) => ({ regime, low: cost(regime, n.pLow), high: cost(regime, n.pHigh) }));
}

function Explainer({ v, data, title, lines, next, go }: { v: ViewState; data: string; title: string; lines: string[]; next: () => void; go: string }) {
  return (
    <Stage v={v} footer={<BigButton beatNext onClick={next}>{go}</BigButton>}>
      <div className="my-auto space-y-2" {...{ [`data-${data}`]: true }}>
        <h1 className="h-show text-title leading-tight">{title}</h1>
        {lines.map((x) => (
          <p key={x} className="text-small leading-snug">{x}</p>
        ))}
      </div>
    </Stage>
  );
}

/** V19 (D-287): before round 1's claim, the launch round said out loud. */
export function LaunchBeat({ v, next }: { v: ViewState; next: () => void }) {
  const p = lv3(v).premium;
  return <Explainer v={v} data="launch3" title={t('play.l3x.launch.title')} lines={[t('play.l3x.launch.all', { p: coins(p ?? 0) }), t('play.l3x.launch.why'), t('play.l3x.launch.then')]} next={next} go={t('play.l3x.go')} />;
}

/** V19 (D-286): before round 2's first decision, how SafeHands sets its price, with the pool as it is. */
export function PoolBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv3(v);
  const n = v.play!.l3!;
  const k = (lv.members ?? []).length;
  return (
    <Explainer
      v={v}
      data="pool3"
      title={t('play.l3x.pool.title')}
      lines={[
        t('play.l3x.pool.who', { k, n: v.players.length }),
        t('play.l3x.pool.price', { loss: coins(n.priceLoss), cut: pct(n.loading - 1) }),
        t('play.l3x.pool.now', { p: coins(lv.premium ?? 0) }),
        t('play.l3x.pool.leave'),
        t('play.l3x.pool.empty'),
        t('play.l3x.pool.bar'),
      ]}
      next={next}
      go={t('play.l3x.go')}
    />
  );
}

/** V19 (D-289): before the market-or-mandatory vote, the trade-off and the estimated cost for each risk type. */
export function RegimeBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv3(v);
  const n = v.play!.l3!;
  const premium = lv.insurerActive ? lv.premium : null;
  const rows = regimePreview(n, premium);
  return (
    <Stage v={v} footer={<BigButton beatNext onClick={next}>{t('play.l3x.regime.go')}</BigButton>}>
      <div className="my-auto" data-regime-preview>
        <h1 className="h-show text-title leading-tight">{t('play.l3x.regime.title')}</h1>
        <p className="mt-1 text-small leading-snug">{t(premium === null ? 'play.l3x.regime.marketGone' : 'play.l3x.regime.market')}</p>
        <p className="mt-1 text-small leading-snug">{t('play.l3x.regime.all')}</p>
        <p className="mt-2 text-small font-semibold">{t('play.l3x.regime.head')}</p>
        <table className="mt-1 w-full text-small">
          <thead>
            <tr className="text-soft">
              <th className="py-1 text-start font-semibold">{t('play.l3x.regime.colRule')}</th>
              <th className="py-1 text-end font-semibold">{t('play.l3x.regime.colLow', { p: pct(n.pLow) })}</th>
              <th className="py-1 text-end font-semibold">{t('play.l3x.regime.colHigh', { p: pct(n.pHigh) })}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.regime} className="border-t border-card" data-regime-row={r.regime}>
                <td className="py-1 font-bold">{t(`play.l3.regimes.${r.regime}.name`)}</td>
                <td className="py-1 text-end font-semibold">{coins(r.low)}</td>
                <td className="py-1 text-end font-semibold">{coins(r.high)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Stage>
  );
}
