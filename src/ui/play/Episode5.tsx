// Play Episode 5, "Grand Finale" (v2 Section 4, D-154): rules behind the veil, the bank ceremony, secret
// donations, vote claims, and the ballots landing one at a time. Every string comes from play.l5.*.
import { GuessRow } from './Table';
import { useState } from 'react';
import type { ViewState } from '../../engine/types';
import type { Amend5, Lobby5 } from '../../engine/play/ep5';
import { ALL_CONSTITUTIONS, type Constitution } from '../../engine/levels/level5';
import { L5 } from '../../engine/params';
import { PLAY } from '../../engine/play/params';
import { useStore } from '../store';
import { t } from '../i18n';
import { coins, pct } from '../labels';
import { nameOf, shortName } from '../game';
import type { CastCue } from './Cast';
import type { RevealStep } from './Peak';
import { AutoButton, BigButton, Face, Stage } from './OnAir';
import { eventText, ledgerRows, timesWord } from './logic';
import { ruleEffect } from './preview5';

export type L5View = {
  veil?: Record<string, Constitution>;
  adopted?: Constitution;
  current?: Constitution;
  incomes?: Record<string, number>;
  lobby?: Record<string, Lobby5>;
  order: string[];
  claims?: Record<string, Record<string, string>>;
  amendments: Amend5[];
  fair1?: Record<string, number>;
  fair2?: Record<string, number>;
  myFair1?: number;
  myFair2?: number;
  W?: Record<string, number>;
  /** V22 (D-306): money with the final rules minus money with the starting rules, same payments and calls. */
  ruleChange?: Record<string, number>;
  whole?: { before: Record<string, number>; after: Record<string, number>; base: Record<string, number>; rule: Constitution };
  leaked: boolean;
  maxDonation: number;
  need: number;
  /** V23 (D-307): the reactive finale's switches for this game. */
  reactive?: { ballots: boolean; offers: boolean; calls: boolean };
};

const lv5 = (v: ViewState) => v.levelView as L5View;
export const rules = (c: Constitution) => t('play.l5.rules', { t: pct(c.t), F: coins(c.F) });
const sameC = (a: Constitution, b: Constitution) => Math.abs(a.t - b.t) < 1e-9 && a.F === b.F;

function Chips<X extends string | number>({ opts, value, onPick, label, fmt }: { opts: X[]; value: X | null; onPick: (x: X) => void; label: string; fmt: (x: X) => string }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {opts.map((o) => (
        <button key={String(o)} type="button" aria-pressed={value === o} onClick={() => onPick(o)} className={`min-h-[44px] min-w-[44px] rounded-xl px-2 text-small font-bold ${value === o ? 'bg-spot text-onspot' : 'bg-card'}`}>
          {fmt(o)}
        </button>
      ))}
    </div>
  );
}

/**
 * The one unpaid question left (V10, D-233): "What tax is fair?", asked before you are born in Episode 1, at the start
 * of a life. It never changes a score.
 */
export function FairScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const [x, setX] = useState<number | null>(null);
  return (
    <Stage v={v} footer={<BigButton disabled={x === null} onClick={() => act(x)}>{t('play.l5.fair.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.fair.title')}</h1>
      <p className="mt-1 text-small">{t('play.l5.fair.born')}</p>
      <Chips opts={L5.TAX_OPTIONS} value={x} onPick={setX} label={t('play.l5.fair.title')} fmt={pct} />
      {/* V11 (D-242): in a life, Episode 1's free guess sits here (Episode 1 has no claim screen in a life). */}
      <GuessRow v={v} />
    </Stage>
  );
}

/**
 * V10 (D-233): a number picked with two buttons, starting from today's rules (the proposal screen keeps its words
 * for the question: "Tax - 20% +" is four).
 */
function Stepper<X extends number>({ opts, value, onPick, label, fmt }: { opts: readonly X[]; value: X; onPick: (x: X) => void; label: string; fmt: (x: X) => string }) {
  const i = Math.max(0, opts.findIndex((o) => Math.abs(o - value) < 1e-9));
  const btn = (d: -1 | 1) => (
    <button
      type="button"
      aria-label={t(d < 0 ? 'play.l5.prop.lower' : 'play.l5.prop.higher', { what: label })}
      disabled={d < 0 ? i === 0 : i === opts.length - 1}
      onClick={() => onPick(opts[i + d])}
      className="grid h-11 w-11 place-items-center rounded-xl bg-card text-lead font-bold disabled:opacity-40"
    >
      {d < 0 ? '−' : '+'}
    </button>
  );
  return (
    <div className="mt-2 flex items-center gap-2" role="group" aria-label={label}>
      <span className="flex-1 text-small font-bold">{label}</span>
      {btn(-1)}
      <span className="h-show w-16 text-center text-lead" aria-live="polite">
        {fmt(opts[i])}
      </span>
      {btn(1)}
    </div>
  );
}

/** V10 (D-233): the finale's first decision, the tax and the minimum everyone gets (one vote, one button). */
export function VeilScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const [tx, setT] = useState<number | null>(null);
  const [F, setF] = useState<number | null>(null);
  const k = tx !== null && F !== null ? ALL_CONSTITUTIONS.findIndex((c) => Math.abs(c.t - tx) < 1e-9 && c.F === F) : -1;
  return (
    <Stage v={v} footer={<BigButton disabled={k < 0} onClick={() => act({ t: tx, F })}>{t('play.l5.veil.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.veil.title')}</h1>
      <p className="mt-1 text-small">{t(v.mode === 'LIFE' ? 'play.l5.veil.howLife' : 'play.l5.veil.how')}</p>
      {/* V20 (D-295): the tax and the minimum are counted apart (ep5.ts resolve VEIL, lowerMedian of each). */}
      <p className="mt-1 text-small" data-veil-middle>{t('play.l5.veil.middle')}</p>
      <p className="mt-3 text-small font-bold">{t('play.l5.tax')}</p>
      <Chips opts={L5.TAX_OPTIONS} value={tx} onPick={setT} label={t('play.l5.tax')} fmt={pct} />
      <p className="mt-3 text-small font-bold">{t('play.l5.floor')}</p>
      <Chips opts={L5.FLOOR_OPTIONS} value={F} onPick={setF} label={t('play.l5.floor')} fmt={coins} />
    </Stage>
  );
}

/** This finale's event and what it does, as one line on the banks screen (V10: no event screen of its own). */
function EventLine({ v }: { v: ViewState }) {
  const ev = v.play!.event;
  if (!ev || ev.level !== 5 || ev.id === 'QUIET') return null;
  const txt = eventText(5, ev.id, v.mode === 'LIFE');
  return (
    <p className="mt-2 rounded-2xl bg-card px-3 py-2 text-small font-semibold" data-event-line={ev.id}>
      {t('play.l5.event', { name: txt.name })} {txt.effect}
    </p>
  );
}

/** V22 (D-305): the payment amounts on offer: the bots' options up to this finale's cap, and the cap itself. */
function payAmounts(max: number): number[] {
  const amounts = PLAY.L5.DONATION_OPTIONS_BOT.filter((a) => a > 0 && a <= max);
  if (max > Math.max(...amounts)) amounts.push(max);
  return amounts;
}

/**
 * V10 (D-233): propose a change to the rules (or keep them), with a preview against the starting rules.
 * V22 (D-305): the payment is no longer chosen here. It is its own step (PayScreen), after every proposal is shown,
 * as for bots.
 */
export function ProposeScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const cur = lv.current ?? { t: 0, F: 0 };
  const [tx, setT] = useState<number>(cur.t);
  const [F, setF] = useState<number>(cur.F);
  const prop = { t: tx, F };
  const proposing = !sameC(prop, cur);
  return (
    <Stage v={v} footer={<BigButton onClick={() => act({ proposal: proposing ? prop : null })}>{t(proposing ? 'play.l5.prop.submit' : 'play.l5.prop.keep')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.prop.title')}</h1>
      <p className="mt-1 text-small">{t('play.l5.prop.now', { rules: rules(cur) })}</p>
      <GuessRow v={v} />
      <Stepper opts={L5.TAX_OPTIONS} value={tx} onPick={setT} label={t('play.l5.tax')} fmt={pct} />
      <Stepper opts={L5.FLOOR_OPTIONS} value={F} onPick={setF} label={t('play.l5.floorShort')} fmt={coins} />
      {proposing && <ProposalPreview v={v} from={cur} to={prop} />}
      {proposing && <p className="mt-2 text-small text-soft" data-pay-next>{t('play.l5.prop.payNext')}</p>}
    </Stage>
  );
}

/**
 * V22 (D-305): the second step of a proposal, after every proposal and every bot's vote promise is public (the
 * engine's LOBBY step, where bots pay too). Pay one other player to vote yes on your change, or pay nobody.
 */
export function PayScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const mine = lv.lobby?.[v.viewer]?.proposal;
  const amounts = payAmounts(lv.maxDonation);
  const [to, setTo] = useState<string | null>(null);
  const [amount, setAmount] = useState<number>(amounts[0]);
  const others = v.players.filter((p) => p.id !== v.viewer).map((p) => p.id);
  const ballot = lv.order.filter((p) => p !== v.viewer && lv.lobby?.[p]?.proposal);
  const said = (w: string) => others.filter((p) => lv.claims?.[p]?.[v.viewer] === w).map((p) => shortName(v, p));
  const yes = said('YES');
  const no = said('NO');
  if (!mine) return null;
  return (
    <Stage
      v={v}
      footer={<BigButton onClick={() => act(to ? { donateTo: to, amount } : { donateTo: null, amount: 0 })}>{to ? t('play.l5.prop.submitPay', { n: coins(amount), name: shortName(v, to) }) : t('play.l5.prop.submitFree')}</BigButton>}
    >
      <h1 className="h-show text-title leading-tight">{t('play.l5.prop.payTitle')}</h1>
      <p className="mt-1 text-small">{t('play.l5.prop.yours', { rules: rules(mine) })}</p>
      <p className="mt-1 text-small" data-pay-ballot>
        {ballot.length ? t('play.l5.prop.ballot', { list: ballot.map((p) => `${shortName(v, p)} ${pct(lv.lobby![p].proposal!.t)}, ${coins(lv.lobby![p].proposal!.F)}`).join('; ') }) : t('play.l5.prop.alone')}
      </p>
      {(yes.length > 0 || no.length > 0) && (
        <p className="mt-1 text-small" data-pay-said>
          {[yes.length ? t('play.l5.prop.saidYes', { names: yes.join(', ') }) : '', no.length ? t('play.l5.prop.saidNo', { names: no.join(', ') }) : ''].filter(Boolean).join(' ')}
        </p>
      )}
      <section className="mt-2" aria-label={t('play.l5.prop.pay')} data-pay>
        <p className="text-small font-bold">{t(lv.leaked ? 'play.l5.prop.payPublic' : 'play.l5.prop.pay')}</p>
        <Chips opts={others} value={to} onPick={(x) => setTo(to === x ? null : x)} label={t('play.l5.prop.pay')} fmt={(x) => shortName(v, x)} />
        {to && <Chips opts={amounts} value={amount} onPick={setAmount} label={t('play.l5.prop.amount')} fmt={coins} />}
        {/* V17 (D-279): before paying, say what a payment buys: no promise, no refund (ep5.ts withDonations, finalize). */}
        <p className="mt-2 text-small" data-pay-rule>{t('play.l5.prop.payRule')}</p>
        {v.mode === 'LIFE' && <p className="mt-1 text-small" data-pay-life>{t('play.l5.prop.payLife')}</p>}
      </section>
    </Stage>
  );
}

const signedC = (x: number) => (Math.round(x) > 0 ? `+${coins(x)}` : Math.round(x) < 0 ? `−${coins(-x)}` : '0');

/**
 * V20 (D-296): what a proposal would do if it passed: your money, each other player's, the total and the coins
 * moved between players. Engine functions on public numbers (preview5.ts). V22 (D-306): measured against the
 * starting rules (the first vote's), the one baseline of every Episode 5 money number; payments and calls are not
 * in it, and the screen says so.
 */
export function ProposalPreview({ v, from, to }: { v: ViewState; from: Constitution; to: Constitution }) {
  const e = ruleEffect(v, from, to);
  if (!e) return null;
  return (
    <div className="mt-2 rounded-2xl bg-card px-3 py-2 text-small" data-preview>
      <p className="font-bold">{t('play.l5.preview.you', { d: signedC(e.me) })}</p>
      <p>{t('play.l5.preview.others', { list: e.others.map((x) => `${shortName(v, x.id)} ${signedC(x.d)}`).join(', ') })}</p>
      <p>{t(Math.round(e.total) < 0 ? 'play.l5.preview.lost' : 'play.l5.preview.total', { n: coins(Math.abs(e.total)), m: coins(e.moved) })}</p>
      <p className="text-soft">{t('play.l5.preview.exact')}</p>
    </div>
  );
}

/** The bank ceremony: everyone's coins under the rules the table voted for. */
export function IncomesScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const inc = lv.incomes ?? {};
  const order = v.players.slice().sort((a, b) => (inc[a.id] ?? 0) - (inc[b.id] ?? 0));
  return (
    <Stage v={v} footer={<AutoButton animMs={1500} onClick={() => act()}>{t('play.l5.inc.next')}</AutoButton>}>
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t(v.mode === 'LIFE' ? 'play.l5.inc.labelLife' : 'play.l5.inc.label')}</p>
      <ul className="mt-2 space-y-1.5" data-outcome>
        {order.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1.5">
            <Face v={v} p={p} size={24} />
            <span className="flex-1 truncate text-small font-bold">{shortName(v, p.id)}</span>
            <span className="h-show text-lead">{coins(inc[p.id] ?? 0)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-small">{lv.adopted ? t('play.l5.inc.won', { rules: rules(lv.adopted) }) : ''}</p>
      {lv.adopted && lv.veil && !Object.values(lv.veil).some((c) => sameC(c, lv.adopted!)) && <p className="mt-1 text-small font-semibold" data-veil-nobody>{t('play.l5.inc.nobody')}</p>}
      <p className="mt-1 text-small">{t('play.l5.inc.now')}</p>
      <EventLine v={v} />
    </Stage>
  );
}

/**
 * V10 (D-233): one screen to vote on every change. Tick the changes you vote yes on; an unticked change is a no.
 * Your own change starts ticked.
 */
export function VotesScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const [yes, setYes] = useState<Record<string, boolean>>(() => Object.fromEntries(lv.order.map((p) => [p, p === v.viewer])));
  const got = (p: string) => (lv.lobby?.[p]?.donateTo === v.viewer ? lv.lobby[p].amount : 0);
  const cur = lv.current ?? { t: 0, F: 0 };
  const cell = 'w-14 text-center';
  return (
    <Stage v={v} footer={<BigButton onClick={() => act({ votes: yes })}>{t('play.l5.votes.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.votes.title')}</h1>
      <p className="mt-1 text-small">{t('play.l5.votes.need', { n: lv.need })} {t('play.l5.votes.youHow')}</p>
      <div className="mt-2 flex items-center gap-2 px-2 text-small font-bold text-soft" aria-hidden>
        <span className="flex-1" />
        <span className={cell}>{t('play.l5.tax')}</span>
        <span className={cell}>{t('play.l5.floorShort')}</span>
        <span className={cell}>{t('play.l5.votes.youCol')}</span>
        <span className="w-11" />
      </div>
      <ul className="space-y-1.5" data-votes>
        <li className="flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-small text-soft">
          <span className="flex-1 font-bold">{t('play.l5.votes.now')}</span>
          <span className={cell}>{pct(cur.t)}</span>
          <span className={cell}>{coins(cur.F)}</span>
          <span className={cell}>0</span>
          <span className="w-11" />
        </li>
        {lv.order.map((p) => {
          const pr = lv.lobby![p].proposal!;
          const name = p === v.viewer ? t('play.l5.votes.you') : shortName(v, p);
          return (
            <li key={p} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1 text-small">
              <span className="flex-1 truncate font-bold">
                {name}
                {got(p) > 0 && <span className="ms-1 font-semibold text-good">{t('play.l5.votes.paid', { n: got(p) })}</span>}
              </span>
              <span className={cell}>{pct(pr.t)}</span>
              <span className={cell}>{coins(pr.F)}</span>
              <span className={`${cell} font-semibold`} data-vote-you>{(() => { const e = ruleEffect(v, cur, pr); return e ? signedC(e.me) : ''; })()}</span>
              <button
                type="button"
                role="checkbox"
                aria-checked={!!yes[p]}
                aria-label={t('play.l5.votes.yesAria', { name })}
                onClick={() => setYes({ ...yes, [p]: !yes[p] })}
                className={`grid h-11 w-11 place-items-center rounded-xl border-2 text-lead font-bold ${yes[p] ? 'border-spot bg-spot text-onspot' : 'border-line bg-paper'}`}
              >
                <span aria-hidden>{yes[p] ? '✓' : ''}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Stage>
  );
}

/** V23 (D-307): the ballots that landed since your last ballot: the last live one and any dropped after it. */
export function landedSince(v: ViewState, k: number): Amend5[] {
  const am = lv5(v).amendments.slice(0, k);
  let j = -1;
  am.forEach((a, i) => {
    if (!a.withdrawn) j = i;
  });
  return am.slice(Math.max(0, j));
}

/** V23 (D-307): one ballot's stamps on the stage: YES, NO, or a broken promise. */
export function ballotCue(v: ViewState, a: Amend5): CastCue {
  const cue: CastCue = { stamps: {}, expr: {} };
  for (const p of v.players) {
    const c = a.claims[p.id];
    const yes = !!a.votes[p.id];
    const broke = (c === 'YES' || c === 'NO') && (c === 'YES') !== yes;
    cue.stamps![p.id] = broke ? { text: t('play.cast.broke'), tone: 'stamp' } : { text: t(yes ? 'play.cast.yes' : 'play.cast.no'), tone: yes ? 'good' : 'ink' };
    cue.expr![p.id] = broke ? 'smug' : p.id === a.proposer ? (a.passed ? 'pleased' : 'sad') : 'neutral';
  }
  return cue;
}

/** V23 (D-307): who broke a promise on a landed ballot. */
const brokeOn = (v: ViewState, a: Amend5) =>
  v.players.filter((p) => { const c = a.claims[p.id]; return (c === 'YES' || c === 'NO') && (c === 'YES') !== !!a.votes[p.id]; }).map((p) => p.id);

/**
 * V23 (D-307, E5-1): one ballot per change, against the rules as they stand now. The last ballot's result opens the
 * screen (its stamps on the stage), then this change, what it does to you against the rules now (the preview's
 * engine functions), who promised what on it, a payment you got for it, and Yes or No.
 */
export function BallotScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const k = Number((v.phase.step ?? '').slice(6));
  const proposer = lv.order[k];
  const pr = lv.lobby?.[proposer]?.proposal;
  const cur = lv.current ?? { t: 0, F: 0 };
  if (!pr) return null;
  const landed = landedSince(v, k);
  const lastLive = landed.find((a) => !a.withdrawn);
  const e = ruleEffect(v, cur, pr);
  const said = (w: string) => v.players.filter((p) => p.id !== proposer && lv.claims?.[p.id]?.[proposer] === w).map((p) => (p.id === v.viewer ? t('play.l5.votes.you') : shortName(v, p.id)));
  const yes = said('YES');
  const no = said('NO');
  const got = lv.lobby?.[proposer]?.donateTo === v.viewer ? lv.lobby![proposer].amount : 0;
  const n = v.players.length;
  const live = lv.order.length - lv.amendments.filter((a) => a.withdrawn).length;
  const name = (id: string) => (id === v.viewer ? t('play.l5.votes.you') : shortName(v, id));
  return (
    <Stage
      v={v}
      cast={lastLive ? ballotCue(v, lastLive) : undefined}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <BigButton onClick={() => act({ vote: true })}>{t('play.l5.ballot.yes')}</BigButton>
          <BigButton dark onClick={() => act({ vote: false })}>{t('play.l5.ballot.no')}</BigButton>
        </div>
      }
    >
      <div data-ballot={proposer}>
        {landed.map((a) => (
          <div key={a.proposer} className="rounded-2xl bg-card px-3 py-2 text-small" data-last-ballot={a.proposer}>
            <p className="font-bold">
              {a.withdrawn
                ? t('play.l5.peak.dropped', { name: name(a.proposer) })
                : t(a.proposer === v.viewer ? 'play.l5.ballot.lastYou' : 'play.l5.ballot.last', { name: shortName(v, a.proposer), res: t(a.passed ? 'play.l5.ballot.passed' : 'play.l5.ballot.failed'), y: a.yes, n })}
            </p>
            {!a.withdrawn && brokeOn(v, a).length > 0 && <p className="font-semibold text-stamp">{t('play.l5.ballot.broke', { names: brokeOn(v, a).map(name).join(', ') })}</p>}
          </div>
        ))}
        <p className="mt-2 text-small font-bold uppercase tracking-wider text-soft">{t('play.l5.ballot.label', { k: lv.amendments.filter((a) => !a.withdrawn).length + 1, n: live })}</p>
        <h1 className="h-show text-title leading-tight">{t(proposer === v.viewer ? 'play.l5.ballot.titleYou' : 'play.l5.ballot.title', { name: shortName(v, proposer), rules: rules(pr) })}</h1>
        <p className="mt-1 text-small">{t('play.l5.ballot.now', { rules: rules(cur), need: lv.need })}</p>
        {e && (
          <div className="mt-2 rounded-2xl bg-card px-3 py-2 text-small" data-preview data-ballot-you>
            <p className="font-bold">{t('play.l5.preview.you', { d: signedC(e.me) })}</p>
            <p>{t('play.l5.preview.others', { list: e.others.map((x) => `${shortName(v, x.id)} ${signedC(x.d)}`).join(', ') })}</p>
            <p className="text-soft">{t('play.l5.ballot.base')}</p>
          </div>
        )}
        {(yes.length > 0 || no.length > 0) && (
          <p className="mt-1 text-small" data-ballot-said>
            {[yes.length ? t('play.l5.ballot.saidYes', { names: yes.join(', ') }) : '', no.length ? t('play.l5.ballot.saidNo', { names: no.join(', ') }) : ''].filter(Boolean).join(' ')}
          </p>
        )}
        {got > 0 && <p className="mt-1 text-small font-semibold text-good" data-ballot-paid>{t('play.l5.ballot.paid', { donor: shortName(v, proposer), n: coins(got) })}</p>}
      </div>
    </Stage>
  );
}

/**
 * The peak: the ballots land one change at a time, YES or NO stamped on each voter, a broken promise stamped as such
 * (UI V3 U1, U2). V10 (D-233): these are the first beats of the finale's one result screen (PlayGame's Result5).
 */
export function ballots5(v: ViewState): { steps: RevealStep[]; finalCue: CastCue; stamps: string[]; whole: L5View['whole'] } {
  const lv = lv5(v);
  const stamps: string[] = [];
  for (const [from, lb] of Object.entries(lv.lobby ?? {})) {
    if (!lb.donateTo || lb.amount <= 0) continue;
    const a = lv.amendments.find((x) => x.proposer === from && !x.withdrawn);
    if (!a) continue;
    const key = a.votes[lb.donateTo] ? 'bought' : 'betray';
    const you = lb.donateTo === v.viewer;
    const yours = from === v.viewer;
    stamps.push(t(`play.l5.peak.${key}${you ? 'You' : yours ? 'Yours' : ''}`, { name: shortName(v, lb.donateTo), donor: shortName(v, from), n: lb.amount }));
  }
  const live = lv.amendments.filter((a) => !a.withdrawn);
  const n = v.players.length;
  const banks = lv.whole ? { banks: lv.whole.after } : {};
  // V23 (D-307): with reactive ballots every earlier ballot landed on the next ballot's screen; only the last is new.
  const toLand = lv.reactive?.ballots ? live.slice(-1) : live;
  const steps: RevealStep[] = toLand.map((a) => {
    const cue: CastCue = { stamps: {}, expr: {}, focus: null, ...(lv.whole ? { banks: lv.whole.before } : {}) };
    for (const p of v.players) {
      const c = a.claims[p.id];
      const yes = !!a.votes[p.id];
      const broke = (c === 'YES' || c === 'NO') && (c === 'YES') !== yes;
      cue.stamps![p.id] = broke ? { text: t('play.cast.broke'), tone: 'stamp' } : { text: t(yes ? 'play.cast.yes' : 'play.cast.no'), tone: yes ? 'good' : 'ink' };
      cue.expr![p.id] = broke ? 'smug' : p.id === a.proposer ? (a.passed ? 'pleased' : 'sad') : 'neutral';
    }
    return {
      cue,
      body: (
        <div className="rounded-2xl bg-card p-3" data-amendment={a.proposer}>
          <p className="h-show text-lead leading-tight">{t('play.cast.l5card', { name: a.proposer === v.viewer ? t('play.l5.votes.you') : shortName(v, a.proposer), rules: rules(a.proposal) })}</p>
          <div className="mt-2 flex h-6 overflow-hidden rounded-full bg-paper" role="img" aria-label={t('play.cast.tally', { y: a.yes, n })}>
            <div className="h-full bg-good" style={{ width: `${(a.yes / n) * 100}%` }} />
            <div className="h-full bg-stamp" style={{ width: `${((n - a.yes) / n) * 100}%` }} />
          </div>
          <p className="mt-1 text-small font-bold">{t('play.cast.tally', { y: a.yes, n })} · {t(a.passed ? 'play.l5.peak.passed' : 'play.l5.peak.failed')}</p>
        </div>
      ),
    };
  });
  const finalCue: CastCue = { expr: {}, ...banks };
  for (const [from, lb] of Object.entries(lv.lobby ?? {})) {
    if (!lb.donateTo || lb.amount <= 0) continue;
    const a = live.find((x) => x.proposer === from);
    if (!a) continue;
    finalCue.expr![lb.donateTo] = a.votes[lb.donateTo] ? 'pleased' : 'smug';
  }
  return { steps, finalCue, stamps, whole: lv.whole };
}

/**
 * V20 (D-298): the last beat of the finale's reveal, before the result: how the rules changed, how your own change
 * did, and what the final rules did to your money. V22 (D-306): against the starting rules, as the preview.
 */
export function finaleStep5(v: ViewState): RevealStep {
  const lv = lv5(v);
  const start = lv.adopted;
  const end = lv.current;
  const n = v.players.length;
  const mine = lv.amendments.find((a) => a.proposer === v.viewer && !a.withdrawn);
  // V22 (D-306): the money line has the preview's baseline, the starting rules, with the same payments and calls on
  // both sides (ep5.ts finalize, ruleChange). The payments and calls are their own line, from the round's ledger.
  const change = lv.ruleChange?.[v.viewer];
  const lr = ledgerRows(v);
  const sum = (k: string) => (lr ? lr.money.filter((x) => x.key === k).reduce((a, x) => a + x.n, 0) : 0);
  const pay = sum('donation');
  const calls = sum('call');
  const lines = [
    start && end ? (sameC(start, end) ? t('play.l5.fin.stayed', { rules: rules(end) }) : t('play.l5.fin.changed', { a: rules(start), b: rules(end) })) : '',
    mine ? t(mine.passed ? 'play.l5.fin.passed' : 'play.l5.fin.failed', { y: mine.yes, n, need: mine.need }) : t('play.l5.fin.kept'),
    // With no change passed the rules line says so, and only the payments and calls are left to show.
    ...(change === undefined
      ? []
      : start && end && !sameC(start, end)
        ? [t('play.l5.fin.money', { d: signedC(change) }), pay || calls ? t('play.l5.fin.extra', { p: signedC(pay), c: signedC(calls) }) : '']
        : [pay || calls ? t('play.l5.fin.moneyOnly', { p: signedC(pay), c: signedC(calls) }) : '']),
  ].filter(Boolean);
  return {
    cue: { expr: {} },
    body: (
      <div className="rounded-2xl bg-card p-3" data-finale-step>
        <p className="h-show text-lead leading-tight">{t('play.l5.fin.title')}</p>
        {lines.map((x) => (
          <p key={x} className="mt-1 text-small font-semibold">{x}</p>
        ))}
      </div>
    ),
  };
}

/** The ballot details for the result screen's closed "Details" section. */
export function BallotDetails({ v, stamps }: { v: ViewState; stamps: string[] }) {
  const lv = lv5(v);
  const live = lv.amendments.filter((a) => !a.withdrawn);
  const w = lv.whole;
  const r = (x: number) => Math.round(x);
  return (
    <>
      <ul className="mt-1 space-y-1" data-cards-list>
        {live.map((a) => (
          <li key={a.proposer} className="rounded-xl bg-card px-2 py-1 text-small leading-tight">
            <span className="font-bold">{t('play.l5.peak.am', { name: shortName(v, a.proposer), rules: rules(a.proposal), res: t(a.passed ? 'play.l5.peak.passed' : 'play.l5.peak.failed'), y: a.yes })}</span>
          </li>
        ))}
      </ul>
      {lv.amendments
        .filter((a) => a.withdrawn)
        .map((a) => (
          <p key={`w-${a.proposer}`} className="mt-1 text-small">
            {t('play.l5.peak.dropped', { name: shortName(v, a.proposer) })}
          </p>
        ))}
      {stamps.slice(1).map((x) => (
        <p key={x} className="mt-1 text-small font-semibold">
          {x}
        </p>
      ))}
      {w && (
        <>
          <p className="mt-2 text-small">{t(w.rule.t < 1e-9 && w.rule.F <= 0 ? 'play.l5.whole.none' : 'play.l5.whole.how', { t: pct(w.rule.t), F: coins(w.rule.F) })}</p>
          <ul className="mt-1 space-y-1" data-whole-bank>
            {v.players.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-small">
                <span className="w-20 truncate font-bold">{shortName(v, p.id)}</span>
                <span>{t('play.l5.whole.row', { a: r(w.before[p.id] - w.base[p.id]), b: r(w.after[p.id] - w.base[p.id]) })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-small text-soft" data-whole-note>{t('play.l5.whole.note')}</p>
        </>
      )}
    </>
  );
}

/**
 * V15 (D-266): the finale's one line on paid votes: whom you paid for your change and how they voted on it.
 * Only what the game records: your payment (`lobby`, public once the ballots land) and the votes on your
 * change (`amendments`). A payment is one recipient today, so the line names them; more would be counted.
 * Null when you paid nobody. On the result screen it takes the place of the table's first "took the coins" line.
 */
export function paidVotes5(v: ViewState): string | null {
  const lv = lv5(v);
  const mine = lv.lobby?.[v.viewer];
  if (!mine?.donateTo || mine.amount <= 0) return null;
  const paid = [mine.donateTo];
  const vote = lv.amendments.find((a) => a.proposer === v.viewer);
  if (!vote || vote.withdrawn) return t('play.l5.paid.noVote', { name: shortName(v, paid[0]), n: coins(mine.amount) });
  const yes = paid.filter((id) => vote.votes[id] === true).length;
  if (paid.length > 1) return t('play.l5.paid.many', { n: paid.length, k: yes });
  return t(yes ? 'play.l5.paid.yes' : 'play.l5.paid.no', { name: shortName(v, paid[0]), n: coins(mine.amount) });
}

export function summary5(v: ViewState): { lie: string } {
  const lv = lv5(v);
  const top = v.players
    .map((p) => ({ id: p.id, n: lv.amendments.filter((a) => !a.withdrawn && (a.claims[p.id] === 'YES' || a.claims[p.id] === 'NO') && (a.claims[p.id] === 'YES') !== !!a.votes[p.id]).length }))
    .sort((a, b) => b.n - a.n)[0];
  return { lie: top && top.n ? t(top.id === v.viewer ? 'play.l5.sum.lieYou' : 'play.l5.sum.lie', { name: nameOf(v, top.id), n: timesWord(top.n) }) : t('play.summary.noLie') };
}
