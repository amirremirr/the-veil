// Play Episode 5, "Grand Finale" (v2 Section 4, D-154): rules behind the veil, the bank ceremony, secret
// donations, vote claims, and the ballots landing one at a time. Every string comes from play.l5.*.
import { useState } from 'react';
import type { ViewState } from '../../engine/types';
import type { Amend5, Lobby5 } from '../../engine/play/ep5';
import { ALL_CONSTITUTIONS, type Constitution } from '../../engine/levels/level5';
import { L5 } from '../../engine/params';
import { PLAY } from '../../engine/play/params';
import { useStore } from '../store';
import { t } from '../i18n';
import { ChoicesDid } from './Choices';
import { CallChips, CallResults } from './Call';
import { coins, pct } from '../labels';
import { nameOf, shortName } from '../game';
import type { CastCue } from './Cast';
import { Details, StagedReveal } from './Peak';
import { AutoButton, BigButton, Bubble, Face, Stage } from './OnAir';
import { timesWord } from './logic';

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
  whole?: { before: Record<string, number>; after: Record<string, number>; base: Record<string, number>; rule: Constitution };
  leaked: boolean;
  maxDonation: number;
  need: number;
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

export function Finale({ v, next }: { v: ViewState; next: () => void }) {
  return (
    <Stage v={v} onTap={next} footer={<BigButton beatNext onClick={next}>{t('play.stage.tap')}</BigButton>}>
      <div className="my-auto" data-mycards>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l5.cards.label')}</p>
        <p className="h-show mt-2 text-hero leading-tight text-spot">{t('play.l5.cards.title')}</p>
        <p className="mt-3 text-body">{v.mode === 'LIFE' ? t('play.l5.cards.life') : t('play.l5.cards.deck', { list: L5.INCOME_DECK.map((y) => coins(y * PLAY.L5.INCOME_SCALE)).join(', ') })}</p>
        <p className="mt-3 text-body">{t('play.l5.cards.how')}</p>
      </div>
    </Stage>
  );
}

/** Rules behind the veil: a tax rate and a floor. */
export function VeilScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const [tx, setT] = useState<number | null>(null);
  const [F, setF] = useState<number | null>(null);
  const k = tx !== null && F !== null ? ALL_CONSTITUTIONS.findIndex((c) => Math.abs(c.t - tx) < 1e-9 && c.F === F) : -1;
  return (
    <Stage v={v} footer={<BigButton disabled={k < 0} onClick={() => act({ t: tx, F })}>{t('play.l5.veil.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.veil.title')}</h1>
      <p className="mt-1 text-small">{t(v.mode === 'LIFE' ? 'play.l5.veil.howLife' : 'play.l5.veil.how')}</p>
      <p className="mt-3 text-small font-bold">{t('play.l5.tax')}</p>
      <Chips opts={L5.TAX_OPTIONS} value={tx} onPick={setT} label={t('play.l5.tax')} fmt={pct} />
      <p className="mt-3 text-small font-bold">{t('play.l5.floor')}</p>
      <Chips opts={L5.FLOOR_OPTIONS} value={F} onPick={setF} label={t('play.l5.floor')} fmt={coins} />
    </Stage>
  );
}

/** The unpaid question, before and after the ceremony. */
export function FairScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const [x, setX] = useState<number | null>(null);
  const after = v.phase.step === 'FAIR_2';
  const cur = lv5(v).current;
  const [tx, setT] = useState<number>(cur?.t ?? 0);
  const [F, setF] = useState<number>(cur?.F ?? 0);
  const prop = { t: tx, F };
  // UI V4 (V2): proposing a change is a second choice, so it is a small optional row, closed by default.
  const [open, setOpen] = useState(false);
  const proposing = after && open && !!cur && !sameC(prop, cur);
  return (
    <Stage v={v} footer={<BigButton disabled={x === null} onClick={() => act(after ? { fair: x, proposal: proposing ? prop : null } : x)}>{t('play.l5.fair.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.fair.title')}</h1>
      <p className="mt-1 text-small">{t(after ? 'play.l5.fair.after' : v.levelIndex === 1 ? 'play.l5.fair.born' : v.mode === 'LIFE' ? 'play.l5.fair.beforeLife' : 'play.l5.fair.before')}</p>
      {after && <p className="mt-2 text-small font-bold">{t('play.l5.fair.label')}</p>}
      <Chips opts={L5.TAX_OPTIONS} value={x} onPick={setX} label={t('play.l5.fair.title')} fmt={pct} />
      {after && cur && !open && (
        <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="mt-auto flex min-h-[44px] w-full items-center gap-2 rounded-2xl bg-card px-3 text-start text-small font-semibold" data-propose-row>
          <span aria-hidden className="h-show text-lead">+</span>
          {t('play.l5.fair.proposeRow')}
        </button>
      )}
      {after && cur && open && (
        <section className="mt-auto pt-3" aria-label={t('play.l5.lobby.title')}>
          <p className="text-small font-bold">{proposing ? t('play.l5.lobby.propose', { rules: rules(prop) }) : t('play.l5.lobby.keepNow', { rules: rules(cur) })}</p>
          <Chips opts={L5.TAX_OPTIONS} value={tx} onPick={setT} label={t('play.l5.tax')} fmt={pct} />
          <Chips opts={L5.FLOOR_OPTIONS} value={F} onPick={setF} label={t('play.l5.floor')} fmt={coins} />
        </section>
      )}
    </Stage>
  );
}

/** The bank ceremony: everyone's income under the adopted rules. */
export function IncomesScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const inc = lv.incomes ?? {};
  const order = v.players.slice().sort((a, b) => (inc[a.id] ?? 0) - (inc[b.id] ?? 0));
  return (
    <Stage v={v} footer={<AutoButton animMs={1500} onClick={() => act()}>{t('play.l5.inc.next')}</AutoButton>}>
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t(v.mode === 'LIFE' ? 'play.l5.inc.labelLife' : 'play.l5.inc.label')}</p>
      <h1 className="h-show mt-1 text-title leading-tight text-spot">{lv.adopted ? rules(lv.adopted) : ''}</h1>
      <ul className="mt-3 space-y-1.5" data-outcome>
        {order.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1.5">
            <Face v={v} p={p} size={24} />
            <span className="flex-1 truncate text-small font-bold">{shortName(v, p.id)}</span>
            <span className="h-show text-lead">{coins(inc[p.id] ?? 0)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-small">{t('play.l5.inc.now')}</p>
    </Stage>
  );
}

/** Propose an amendment (or not) and secretly donate to one contestant. */
export function LobbyScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const mine = lv.lobby?.[v.viewer]?.proposal;
  const [to, setTo] = useState<string | null>(null);
  const amounts = PLAY.L5.DONATION_OPTIONS_BOT.filter((a) => a > 0 && a <= lv.maxDonation);
  if (lv.maxDonation > Math.max(...amounts)) amounts.push(lv.maxDonation);
  const [amount, setAmount] = useState<number>(amounts[0]);
  const said = (id: string) => t(`play.l5.said.${lv.claims?.[id]?.[v.viewer] ?? 'SILENT'}`);
  return (
    <Stage v={v} footer={<BigButton onClick={() => act({ donateTo: to, amount: to ? amount : 0 })}>{t('play.stage.lock')}</BigButton>}>
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l5.lobby.yours', { rules: mine ? rules(mine) : '' })}</p>
      <h1 className="h-show mt-1 text-title leading-tight">{t(v.play!.event?.id === 'LEAKED_RECEIPTS' ? 'play.l5.lobby.donatePublic' : 'play.l5.lobby.donate')}</h1>
      <p className="mt-1 text-small">{t(lv.leaked ? 'play.l5.lobby.howLeaked' : 'play.l5.lobby.how')}</p>
      <Chips opts={['', ...v.players.filter((p) => p.id !== v.viewer).map((p) => p.id)]} value={to ?? ''} onPick={(x) => setTo(x || null)} label={t('play.l5.lobby.donate')} fmt={(x) => (x ? `${shortName(v, x)}: ${said(x)}` : t('play.l5.lobby.nobody'))} />
      {to && <Chips opts={amounts} value={amount} onPick={setAmount} label={t('play.l5.lobby.amount')} fmt={coins} />}
    </Stage>
  );
}

/** Claim how you'll vote on each amendment. */
export function ClaimScreen5({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const [x, setX] = useState<Record<string, string>>(() => Object.fromEntries(lv.order.map((p) => [p, p === v.viewer ? 'YES' : 'SILENT'])));
  return (
    <Stage v={v} footer={<BigButton onClick={() => act(x)}>{t('play.claim.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l5.claim.title')}</h1>
      <ul className="mt-3 space-y-1.5">
        {lv.order.filter((p) => p !== v.viewer).map((p) => (
          <li key={p} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1.5">
            <span>
              <Face v={v} p={v.players.find((q) => q.id === p)!} size={24} />
            </span>
            <span className="flex-1 text-small font-semibold">{t('play.l5.compact', { t: pct(lv.lobby![p].proposal!.t), F: coins(lv.lobby![p].proposal!.F) })}</span>
            {['YES', 'NO'].map((o) => (
              <button key={o} type="button" aria-label={`${t(`play.l5.${o}`)}: ${shortName(v, p)}`} aria-pressed={x[p] === o} onClick={() => setX({ ...x, [p]: x[p] === o ? 'SILENT' : o })} className={`min-h-[44px] rounded-lg px-2 text-small font-bold ${x[p] === o ? 'bg-spot text-onspot' : 'bg-paper'}`}>
                {t(`play.l5.${o}`)}
              </button>
            ))}
          </li>
        ))}
      </ul>
    </Stage>
  );
}

export function AmendScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const k = Number((v.phase.step ?? 'AMEND_0').slice(6));
  const proposer = lv.order[k];
  const prop = lv.lobby![proposer].proposal!;
  const got = lv.lobby![proposer].donateTo === v.viewer ? lv.lobby![proposer].amount : 0;
  const [x, setX] = useState<boolean | null>(null);
  const [call, setCall] = useState<string | null>(null);
  // H4 (D-194): one call in the finale, on a yes or no claimed about this amendment.
  const usedCall = (v.play!.calls ?? []).some((c) => c.level === 5 && c.caller === v.viewer);
  const callable = usedCall || !PLAY.CALL_ENABLED ? [] : v.players.filter((p) => p.id !== v.viewer && (lv.claims?.[p.id]?.[proposer] === 'YES' || lv.claims?.[p.id]?.[proposer] === 'NO')).map((p) => p.id);
  return (
    <Stage
      v={v}
      cast={{ bubbles: Object.fromEntries(v.players.filter((p) => lv.claims?.[p.id]?.[proposer] === 'YES' || lv.claims?.[p.id]?.[proposer] === 'NO').map((p) => [p.id, t(`play.cast.claim.l5.${lv.claims![p.id][proposer]}`)])) }}
      footer={<BigButton disabled={x === null} onClick={() => act(call ? { vote: x, call } : x)}>{t('play.l5.amend.submit')}</BigButton>}
    >
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l5.amend.label', { k: k + 1, n: lv.order.length, name: shortName(v, proposer) })}</p>
      <h1 className="h-show mt-1 text-title leading-tight">{t('play.l5.amend.ask', { rules: rules(prop) })}</h1>
      <p className="mt-1 text-small">
        {t('play.l5.amend.now', { rules: rules(lv.current!), n: lv.need })}
        {(() => {
          const prev = lv.amendments.filter((a) => a.passed).slice(-1)[0];
          return prev ? ` ${prev.proposer === v.viewer ? t('play.l5.amend.passedBeforeYou') : t('play.l5.amend.passedBefore', { name: shortName(v, prev.proposer) })}` : '';
        })()}
      </p>
      {got > 0 && <p className="mt-1 text-small font-bold">{t('play.l5.amend.got', { n: got, name: shortName(v, proposer) })}</p>}
      <CallChips v={v} claimants={callable} value={call} onPick={setCall} />
      <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
        {[true, false].map((o) => (
          <button key={String(o)} type="button" aria-pressed={x === o} onClick={() => setX(o)} className={`min-h-[72px] rounded-2xl text-lead font-bold ${x === o ? 'bg-spot text-onspot' : 'bg-card'}`}>
            {t(o ? 'play.l5.YES' : 'play.l5.NO')}
          </button>
        ))}
      </div>
    </Stage>
  );
}

/** The peak: ballots land, with claim stamps and the bought-vote stamps. */
export function AmendReveal({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const me = v.viewer;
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
  const shift = lv.fair1 && lv.fair2 ? lv.fair2[me] - lv.fair1[me] : 0;
  // UI V3 (U1, U2): the ballots land one amendment at a time, YES or NO stamped on each voter, a broken
  // promise stamped as such, and the tally fills as they land.
  const live = lv.amendments.filter((a) => !a.withdrawn);
  const n = v.players.length;
  const stepsAm = live.map((a) => {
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
          <p className="h-show text-lead leading-tight">{t('play.cast.l5card', { name: shortName(v, a.proposer), rules: rules(a.proposal) })}</p>
          <div className="mt-2 flex h-6 overflow-hidden rounded-full bg-paper" role="img" aria-label={t('play.cast.tally', { y: a.yes, n })}>
            <div className="h-full bg-good" style={{ width: `${(a.yes / n) * 100}%` }} />
            <div className="h-full bg-stamp" style={{ width: `${((n - a.yes) / n) * 100}%` }} />
          </div>
          <p className="mt-1 text-small font-bold">{t('play.cast.tally', { y: a.yes, n })} · {t(a.passed ? 'play.l5.peak.passed' : 'play.l5.peak.failed')}</p>
        </div>
      ),
    };
  });
  // V5 (D-215): in a life the podiums keep the banks before the rule; the next beat applies it to them.
  const finalCue: CastCue = { expr: {}, ...(lv.whole ? { banks: lv.whole.before } : {}) };
  for (const [from, lb] of Object.entries(lv.lobby ?? {})) {
    if (!lb.donateTo || lb.amount <= 0) continue;
    const a = live.find((x) => x.proposer === from);
    if (!a) continue;
    finalCue.expr![lb.donateTo] = a.votes[lb.donateTo] ? 'pleased' : 'smug';
  }
  const finalBody = (
    <>
      <p className="h-show text-lead leading-tight">{lv.current ? t('play.l5.peak.final', { rules: rules(lv.current) }) : ''}</p>
      {stamps[0] && <p className="h-show mt-1 text-lead leading-tight">{stamps[0]}</p>}
      <Details>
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
      <CallResults v={v} quiet />
      <p className="mt-1 text-small">{t('play.l5.peak.shift', { a: pct(lv.fair1?.[me] ?? 0), b: pct(lv.fair2?.[me] ?? 0), d: `${shift >= 0 ? '+' : ''}${Math.round(shift * 100)}` })}</p>
      </Details>
      {/* UI V4 (V3): what your choices did; it adds up to the bank change. In a life it shows on the next beat. */}
      {!lv.whole && <ChoicesDid v={v} />}
      <div className="mt-2">
        <Bubble who="Dash" host mood={stamps.length ? 'excited' : 'wink'} text={stamps.length ? t('play.l5.peak.hostBought') : t('play.l5.peak.hostClean')} />
      </div>
    </>
  );
  return <StagedReveal v={v} label={t('play.l5.peak.label')} title={t('play.cast.l5title2')} steps={stepsAm} final={{ cue: finalCue, body: finalBody }} onDone={() => act()} />;
}

/**
 * V5 (D-215), LIFE only: the winning rule acts on every whole bank, staged: the rule on the podiums' old banks,
 * then each bank counts to its new value, with what your choices did.
 */
export function WholeBankBeat({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv5(v);
  const w = lv.whole;
  if (!w) return null;
  const r = (x: number) => Math.round(x);
  const flash: Record<string, 'gain' | 'hit'> = {};
  const expr: CastCue['expr'] = {};
  for (const p of v.players) {
    const d = w.after[p.id] - w.before[p.id];
    if (Math.abs(d) >= 0.5) flash[p.id] = d > 0 ? 'gain' : 'hit';
    expr[p.id] = d > 0.5 ? 'pleased' : d < -0.5 ? 'sad' : 'neutral';
  }
  const none = w.rule.t < 1e-9 && w.rule.F <= 0;
  const how = <p className="text-body">{t(none ? 'play.l5.whole.none' : 'play.l5.whole.how', { t: pct(w.rule.t), F: coins(w.rule.F) })}</p>;
  const order = v.players.slice().sort((a, b) => w.after[b.id] - w.base[b.id] - (w.after[a.id] - w.base[a.id]));
  const final = (
    <>
      {how}
      <ul className="mt-2 space-y-1" data-whole-bank>
        {order.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1">
            <Face v={v} p={p} size={24} />
            <span className="w-20 truncate text-small font-bold">{shortName(v, p.id)}</span>
            <span className="flex-1 text-small">{t('play.l5.whole.row', { a: r(w.before[p.id] - w.base[p.id]), b: r(w.after[p.id] - w.base[p.id]) })}</span>
          </li>
        ))}
      </ul>
      {/* Gameplay audit (D-229): the rows are score (earnings since Episode 1); the podiums are whole banks. */}
      <p className="mt-1 text-small text-soft" data-whole-note>{t('play.l5.whole.note')}</p>
      <ChoicesDid v={v} />
    </>
  );
  return (
    <StagedReveal
      v={v}
      label={t('play.l5.whole.label')}
      title={t('play.l5.whole.title')}
      steps={[{ cue: { banks: w.before }, body: how }]}
      final={{ cue: { flash, expr }, body: final }}
      onDone={() => act()}
      data="whole"
    />
  );
}

export function summary5(v: ViewState): { lie: string } {
  const lv = lv5(v);
  const top = v.players
    .map((p) => ({ id: p.id, n: lv.amendments.filter((a) => !a.withdrawn && (a.claims[p.id] === 'YES' || a.claims[p.id] === 'NO') && (a.claims[p.id] === 'YES') !== !!a.votes[p.id]).length }))
    .sort((a, b) => b.n - a.n)[0];
  return { lie: top && top.n ? t(top.id === v.viewer ? 'play.l5.sum.lieYou' : 'play.l5.sum.lie', { name: nameOf(v, top.id), n: timesWord(top.n) }) : t('play.summary.noLie') };
}
