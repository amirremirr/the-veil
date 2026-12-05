// V19 (D-291 to D-293): Episode 4's explainer screens, in the flow. Every number comes from the view or a
// setting (src/engine/play/ep4.ts, PLAY.L4, L4). Presentation only: nothing here changes a rule.
import type { ViewState } from '../../engine/types';
import type { P4Round } from '../../engine/play/ep4';
import { L4 } from '../../engine/params';
import { PLAY } from '../../engine/play/params';
import { t } from '../i18n';
import { coins, pct } from '../labels';
import { shortName } from '../game';
import { BigButton, Stage } from './OnAir';
import type { L4View } from './Episode4';

const lv4 = (v: ViewState) => v.levelView as L4View;

function Lines({ v, data, title, lines, next, go }: { v: ViewState; data: string; title: string; lines: string[]; next: () => void; go: string }) {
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

/** V19 (D-291): before the first time you judge, how HireBot decides and what your choice costs. */
export function HireBotBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv4(v);
  const lines = [
    t('play.l4x.bot.start'),
    t('play.l4x.bot.reads'),
    lv.meterShown ? t('play.l4x.bot.meter', { line: pct(lv.threshold) }) : t('play.l4.why.noMeter'),
    t('play.l4x.bot.you'),
    t('play.l4x.bot.wrong', { failT: pct(1 - L4.PASS_IF_SKILLED) }),
    t('play.l4x.bot.cost'),
  ];
  return <Lines v={v} data="hirebot-how" title={t('play.l4x.bot.title')} lines={lines} next={next} go={t('play.l4x.go')} />;
}

/** V19 (D-293): before your first training decision, what a worker's choices and cards do. */
export function WorkerBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv4(v);
  const me = v.viewer;
  const lines = [
    t('play.l4x.worker.train', { c: coins(lv.myCost ?? 0) }),
    t('play.l4x.worker.pass'),
    t('play.l4x.worker.pay'),
    ...(lv.care[me] ? [t('play.l4x.worker.care')] : []),
    t('play.l4x.worker.group'),
    t('play.l4x.worker.rule', { r: lv.policyAfter ?? PLAY.L4.BASELINE_ROUNDS }),
  ];
  return <Lines v={v} data="worker-how" title={t('play.l4x.worker.title')} lines={lines} next={next} go={t('play.l4x.go')} />;
}

export type HireRow = { id: string; pass: boolean; suggest: 'COMPLEX' | 'SIMPLE' | null; job: 'COMPLEX' | 'SIMPLE'; quota: boolean; followed: boolean | null; result: 'GOOD' | 'BAD' | null };

/** V19 (D-292): each worker's hire in a finished round, from the round record (no hidden training). */
export function hireRows(r: Partial<P4Round>, threshold: number, meterShown: boolean): HireRow[] {
  return (r.workers ?? []).map((w) => {
    const suggest = meterShown && r.meter?.[w] !== undefined ? (r.meter[w] >= threshold - 1e-9 ? 'COMPLEX' : 'SIMPLE') : null;
    const job = (r.job?.[w] ?? 'SIMPLE') as 'COMPLEX' | 'SIMPLE';
    const chosen = (r.chosen?.[w] ?? job) as 'COMPLEX' | 'SIMPLE';
    const quota = !!r.quotaPicks?.includes(w);
    return {
      id: w,
      pass: !!r.pass?.[w],
      suggest,
      job,
      quota,
      followed: suggest === null ? null : chosen === suggest,
      result: job === 'COMPLEX' ? (r.good?.includes(w) ? 'GOOD' : 'BAD') : null,
    };
  });
}

/** V19 (D-292): after each round's hires, why each hire happened and how it turned out. */
export function WhyHiresBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv4(v);
  const r = lv.rounds[lv.rounds.length - 1];
  const rows = hireRows(r, lv.threshold, lv.meterShown);
  const pr = r.priorsBefore;
  const job = (j: string) => t(j === 'COMPLEX' ? 'play.l4x.why.complex' : 'play.l4x.why.simple');
  return (
    <Stage v={v} footer={<BigButton onClick={next}>{t('play.l4x.go')}</BigButton>}>
      <div className="my-auto" data-why-hires>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l4x.why.label', { r: lv.rounds.length })}</p>
        <h1 className="h-show mt-1 text-title leading-tight">{t('play.l4x.why.title', { name: shortName(v, r.judge ?? '') })}</h1>
        <ul className="mt-2 space-y-1">
          {rows.map((x) => (
            <li key={x.id} className="rounded-xl bg-card px-2 py-1.5 text-small" data-why-row={x.id}>
              <span className="font-bold">{shortName(v, x.id)}</span>{' '}
              {t(x.pass ? 'play.l4x.why.passed' : 'play.l4x.why.failed')}{' '}
              {x.suggest ? t('play.l4x.why.bot', { job: job(x.suggest) }) : ''}{' '}
              {t(x.quota ? 'play.l4x.why.gotQuota' : 'play.l4x.why.got', { job: job(x.job) })}
              {x.followed === false ? ` ${t('play.l4x.why.over')}` : ''}
              {x.result ? ` ${t(x.result === 'GOOD' ? 'play.l4x.why.good' : 'play.l4x.why.bad')}` : ''}
            </li>
          ))}
        </ul>
        {pr && <p className="mt-2 text-small" data-why-groups>{pr.POOL !== null && r.policy === 'B' ? t('play.l4x.why.pool', { p: pct(pr.POOL) }) : t('play.l4x.why.groups', { c: pct(pr.CIRCLE), s: pct(pr.SQUARE) })}</p>}
      </div>
    </Stage>
  );
}
