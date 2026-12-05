// Play Episode 2, "First Hustle" (v2 Section 4, D-153): the tax vote, the hustle meter with a claim, the
// incomes, and the Hustle Prize. One beat per screen, as Episode 3. Every string comes from play.l2.*.
import { GuessRow } from './Table';
import { useState } from 'react';
import type { ViewState } from '../../engine/types';
import type { P2Round } from '../../engine/play/ep2';
import { BANDS } from '../../engine/play/ep2';
import { PLAY } from '../../engine/play/params';
import { perHour } from './preview2';
import { useStore } from '../store';
import { t } from '../i18n';
import { ClaimsBeat } from './ClaimsBeat';
import { ChoicesDid } from './Choices';
import { CallChips, CallResults, claimantsNow } from './Call';
import { coins, pct } from '../labels';
import { fmt1 } from '../components/Money';
import { nameOf, shortName } from '../game';
import { Chips, Details, StagedReveal, peakMark, spotlightSteps } from './Peak';
import { Coach } from './Coach';
import { verbOn } from './logic';
import { AutoButton, BigButton, Face, Stage } from './OnAir';
import { GiftBar, Tile, giftLines } from './Episode3';
import { timesWord } from './logic';

type Gift = { to: string; amount: number };

export type L2View = {
  t: number | null;
  tVotes?: Record<string, number>;
  myTalent: number;
  talents?: Record<string, number>;
  rounds: Array<Partial<P2Round>>;
  current?: Partial<P2Round>;
  poll: Record<string, number>;
  myMoney?: number[];
  costK: number;
  talentMult: number;
  meanLuck: number;
  cardsOpen: boolean;
};

const lv2 = (v: ViewState) => v.levelView as L2View;
const bandName = (b: string) => t(`play.l2.band.${b}`);
const signedCoins = (x: number) => (x > 0 ? `+${coins(x)}` : coins(x));

export function MyCards2({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv2(v);
  return (
    <Stage v={v} onTap={next} footer={<BigButton beatNext onClick={next}>{t('play.stage.tap')}</BigButton>}>
      <div className="my-auto" data-mycards>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l2.cards.label')}</p>
        <p className="h-show mt-2 text-hero leading-none text-spot">{t('play.l2.cards.talent', { a: lv.myTalent })}</p>
        <p className="mt-3 text-body">{t('play.l2.cards.how', { m: fmt1(lv.talentMult), per: fmt1(lv.talentMult * lv.myTalent) })}</p>
        <p className="mt-3 text-body">{t('play.l2.cards.secret')}</p>
      </div>
    </Stage>
  );
}

/** V18 (D-281): each tile says what one more hour pays you at that tax (preview2.ts perHour). */
export function TaxScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv2(v);
  const [x, setX] = useState<number | null>(null);
  return (
    <Stage v={v} footer={<BigButton disabled={x === null} onClick={() => act(x)}>{t('play.l2.tax.submit')}</BigButton>}>
      <h1 className="h-show text-hero leading-tight">{t('play.l2.tax.title')}</h1>
      <p className="mt-1 text-small">{t('play.l2.tax.how')}</p>
      <p className="mt-1 text-small font-semibold" data-tax-hour>{t('play.l2.tax.holds', { r: PLAY.L2.ROUNDS })} {t('play.l2.tax.hourHow')}</p>
      <div className="mt-auto grid grid-cols-3 gap-2 pt-3" role="group" aria-label={t('play.l2.tax.title')}>
        {PLAY.L2.TAX_OPTIONS.map((o) => (
          <Tile key={o} on={x === o} title={pct(o)} desc={t('play.l2.tax.perHour', { x: fmt1(perHour(lv.myTalent, lv.talentMult, o, v.players.length)) })} onClick={() => setX(o)} />
        ))}
      </div>
    </Stage>
  );
}

/**
 * The move: the hustle meter (private), a claim about it (public), and a gift. UI V4 (V2): one decision per
 * screen, so the hours come first (with the optional gift row), then the claim on its own screen.
 */
export function EffortScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv2(v);
  const [e, setE] = useState(5);
  const [claim, setClaim] = useState<string>('SILENT');
  const [gift, setGift] = useState<Gift | null>(null);
  const [step, setStep] = useState<'hours' | 'how' | 'claim'>('hours');
  const claims = verbOn(v, 'claim');
  // V21 (D-300): how claims work (here: hours), before round 1's claim.
  if (step === 'how') return <ClaimsBeat v={v} next={() => setStep('claim')} />;
  if (step === 'claim')
    return (
      <Stage v={v} footer={<BigButton onClick={() => act({ effort: e, claim, gift })}>{t('play.stage.lock')}</BigButton>}>
        <h1 className="h-show text-title leading-tight">{t('play.claim.title')}</h1>
        <Coach id="claim" />
        <p className="mt-1 text-small">{t('play.l2.effort.youWorked', { e })} {t('play.l2.effort.claimHow')}</p>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3" role="group" aria-label={t('play.claim.title')}>
          {[...BANDS, 'SILENT'].map((b) => (
            <button key={b} type="button" aria-pressed={claim === b} onClick={() => setClaim(b)} className={`min-h-[56px] rounded-2xl px-2 text-lead font-bold ${claim === b ? 'bg-spot text-onspot' : 'bg-card'}`}>
              {b === 'SILENT' ? t('play.l2.silent') : t('play.cast.claim.effort', { b: bandName(b).toLowerCase() })}
            </button>
          ))}
        </div>
      </Stage>
    );
  return (
    <Stage v={v} footer={claims ? <BigButton onClick={() => setStep(v.round === 1 ? 'how' : 'claim')}>{t('play.l2.effort.next')}</BigButton> : <BigButton onClick={() => act({ effort: e, claim: 'SILENT', gift })}>{t('play.stage.lock')}</BigButton>}>
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l2.effort.tax', { t: pct(lv.t ?? 0) })}</p>
      <h1 className="h-show text-title leading-tight">{t('play.l2.effort.ask')}</h1>
      <label className="mt-2 block">
        <span className="h-show text-lead leading-tight">{t('play.l2.effort.title', { e })}</span>
        <input type="range" min={0} max={10} step={1} value={e} onChange={(ev) => setE(Number(ev.target.value))} className="mt-2 w-full" aria-label={t('play.l2.effort.aria')} />
      </label>
      <Coach id="move" />
      <p className="text-small">
        {t('play.l2.effort.money', { w: coins(lv.myMoney?.[e] ?? 0) })}
      </p>
      <GuessRow v={v} />
      <div className="mt-auto pt-2">
        <GiftBar v={v} gift={gift} onPick={setGift} />
      </div>
    </Stage>
  );
}

/** The incomes: gross money for everyone, claims beside them, your own die. Effort and others' luck stay hidden. */
export function IncomeScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv2(v);
  const c = lv.current!;
  const me = v.viewer;
  return (
    <Stage v={v} footer={<AutoButton animMs={1500} onClick={() => act()}>{t('play.l2.inc.next')}</AutoButton>}>
      <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l2.inc.label', { r: v.round })}</p>
      <h1 className="h-show mt-1 text-title leading-tight text-spot">{t('play.l2.inc.you', { y: coins(c.y?.[me] ?? 0), d: signedCoins(c.luck?.[me] ?? 0) })}</h1>
      <ul className="mt-3 space-y-1.5" data-outcome>
        {v.players.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1.5">
            <Face v={v} p={p} size={24} />
            <span className="w-16 truncate text-small font-bold">{shortName(v, p.id)}</span>
            <span className="h-show w-12 text-lead">{coins(c.y?.[p.id] ?? 0)}</span>
            <span className="flex-1 text-small">{c.claims?.[p.id] && c.claims[p.id] !== 'SILENT' ? t('play.l2.said', { b: bandName(c.claims[p.id]) }) : t('play.l2.silent')}</span>
            {c.cameras && c.effort?.[p.id] !== undefined && <span className="text-small font-bold">{t('play.l2.cam', { e: c.effort[p.id] })}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-small">{t(c.cameras ? 'play.l2.inc.cameras' : 'play.l2.inc.hidden')}</p>
    </Stage>
  );
}

/** V18 (D-284): what the audience believed about you last round (the engine's poll), or null (Hard shows no poll). */
export function audienceRead(v: ViewState): string | null {
  if (v.play!.pollMode === 'NEVER') return null;
  const p = lv2(v).poll?.[v.viewer];
  return p === undefined ? null : t('play.l2.read', { p: pct(p) });
}

/**
 * V18 (D-282): the Hard Work Prize, explained once before the first vote: what you vote on, what you see, what is
 * hidden, what the winner gets and how it is decided (src/engine/play/ep2.ts resolve PRIZE).
 */
export function PrizeRulesBeat({ v, next }: { v: ViewState; next: () => void }) {
  const two = v.players.length === 2;
  return (
    <Stage v={v} footer={<BigButton beatNext onClick={next}>{t('play.l2.prizeRules.go')}</BigButton>}>
      <div className="my-auto space-y-2" data-prize-rules>
        <h1 className="h-show text-title leading-tight">{t('play.l2.prizeRules.title')}</h1>
        <p className="text-body">{t('play.l2.prizeRules.what', { n: PLAY.HUSTLE_PRIZE })}</p>
        <p className="text-small"><span className="font-bold">{t('play.l2.prizeRules.seeLabel')}</span> {t(v.play!.pollMode === 'NEVER' ? 'play.l2.prizeRules.seeNoPoll' : 'play.l2.prizeRules.see')}</p>
        <p className="text-small"><span className="font-bold">{t('play.l2.prizeRules.hiddenLabel')}</span> {t('play.l2.prizeRules.hidden')}</p>
        <p className="text-small">{t(two ? 'play.l2.prizeRules.howTwo' : 'play.l2.prizeRules.how')}</p>
        <p className="text-small">{t('play.l2.prizeRules.caught')}</p>
      </div>
    </Stage>
  );
}

/** READ: the Hustle Prize vote. Rows show income and the audience poll. */
export function PrizeScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv2(v);
  const c = lv.current!;
  const rivals = v.players.filter((p) => p.id !== v.viewer);
  // D-223: at 2 seats the only vote is for the other contestant, so it is filled in and the audience decides.
  const [x, setX] = useState<string | null>(rivals.length === 1 ? rivals[0].id : null);
  const [call, setCall] = useState<string | null>(null);
  const poll = v.play!.pollMode === 'NEVER' ? {} : lv.poll;
  return (
    <Stage v={v} footer={<BigButton disabled={!x} onClick={() => act(call ? { vote: x, call } : x)}>{t('play.l2.prize.submit')}</BigButton>}>
      <h1 className="h-show text-title leading-tight">{t('play.l2.prize.title')}</h1>
      <p className="mt-1 text-small">{t(rivals.length === 1 ? 'play.l2.prize.two' : 'play.l2.prize.how', { n: PLAY.HUSTLE_PRIZE })}</p>
      <ul className="mt-2 space-y-1.5" aria-label={t('play.l2.prize.title')}>
        {v.players
          .filter((p) => p.id !== v.viewer)
          .map((p) => {
            return (
              <li key={p.id}>
                <button type="button" aria-pressed={x === p.id} onClick={() => setX(p.id)} className={`flex min-h-[48px] w-full items-center gap-2 rounded-xl px-2 text-start ${x === p.id ? 'bg-spot text-onspot' : 'bg-card'}`}>
                  <Face v={v} p={p} size={24} />
                  <span className="w-16 truncate text-small font-bold">{shortName(v, p.id)}</span>
                  <span className="flex-1 text-small">{t('play.l2.prize.earned', { y: coins(c.y?.[p.id] ?? 0) })}</span>
                  {poll[p.id] !== undefined && <span className="text-small font-semibold">{t('play.l2.poll', { p: pct(poll[p.id]) })}</span>}
                </button>
              </li>
            );
          })}
      </ul>
      <CallChips v={v} claimants={claimantsNow(v)} value={call} onPick={setCall} />
    </Stage>
  );
}

export function PrizeBeat({ v, next }: { v: ViewState; next: () => void }) {
  const lv = lv2(v);
  const r = lv.rounds[lv.rounds.length - 1];
  const w = r.winners ?? [];
  const last = v.round >= PLAY.L2.ROUNDS;
  const tied = (r as { tied?: string[] }).tied;
  const head = w.length === 1 && tied ? (w[0] === v.viewer ? t('play.l2.won.audienceYou', { n: PLAY.HUSTLE_PRIZE }) : t('play.l2.won.audience', { name: shortName(v, w[0]), n: PLAY.HUSTLE_PRIZE })) : w.length === 1 ? (w[0] === v.viewer ? t('play.l2.won.you', { n: PLAY.HUSTLE_PRIZE }) : t('play.l2.won.one', { name: shortName(v, w[0]), n: PLAY.HUSTLE_PRIZE })) : w.length === v.players.length && w.length > 2 ? t('play.l2.won.splitAll', { n: w.length }) : t('play.l2.won.split', { names: w.map((x) => shortName(v, x)).join(t('play.barBeat.and')) });
  return (
    <Stage v={v} onTap={next} footer={<AutoButton onClick={next}>{last ? t('play.l1.toReveal') : t('play.stage.nextRound', { r: v.round + 1 })}</AutoButton>}>
      <div className="my-auto" data-outcome>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.l2.won.label')}</p>
        {/* V11: a long result (a tie the audience broke) takes the title size, so the screen fits 360 x 760. */}
        <h1 className={`h-show mt-1 ${head.length > 30 || audienceRead(v) ? 'text-title' : 'text-hero'} leading-tight text-spot`}>{head}</h1>
        <p className="mt-3 text-small"><span className="font-bold">{t('play.cast.prizeVotes')}</span> {v.players.map((p) => t('play.cast.votedFor', { a: shortName(v, p.id), b: r.votes?.[p.id] ? shortName(v, r.votes[p.id]!) : t('play.barBeat.noOne') })).join(', ')}{audienceRead(v) ? <span data-read> {audienceRead(v)}</span> : null}</p>
        {/* UI V4 (V3): what your choices did; it adds up to the bank change. */}
        <ChoicesDid v={v} />
        {giftLines(v, r.gifts as Record<string, Gift> | undefined) && <p className="mt-1 text-small" data-gifts>{giftLines(v, r.gifts as Record<string, Gift> | undefined)}</p>}
        <CallResults v={v} quiet />
      </div>
    </Stage>
  );
}

/** The peak: true effort next to every claim, and the luck dice at last. */
export function CardsReveal2({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const lv = lv2(v);
  const me = v.viewer;
  const wins = (id: string) => lv.rounds.filter((r) => r.winners?.includes(id)).length;
  const star = v.players.slice().sort((a, b) => wins(b.id) - wins(a.id))[0];
  const sw = wins(star.id);
  const avgE = (id: string) => lv.rounds.reduce((a, r) => a + (r.effort?.[id] ?? 0), 0) / Math.max(1, lv.rounds.length);
  const bestLuck = (id: string) => Math.max(...lv.rounds.map((r) => r.luck?.[id] ?? 0));
  const peak = sw
    ? t(star.id === me ? 'play.l2.peak.starYou' : 'play.l2.peak.star', { name: shortName(v, star.id), n: sw, e: avgE(star.id).toFixed(0), d: signedCoins(bestLuck(star.id)) })
    : t('play.l2.peak.none');
  // The twin of "Just a Worrier": a hard worker with bad dice.
  const unlucky = v.players.find((p) => avgE(p.id) >= 7 && Math.min(...lv.rounds.map((r) => r.luck?.[p.id] ?? 0)) < 0);
  const pair = surprisePair(v);
  const bandOf = (e: number) => (e <= PLAY.L2.BANDS[0] ? 'LITTLE' : e <= PLAY.L2.BANDS[1] ? 'SOME' : 'LOT');
  const chipsOf = (id: string) =>
    lv.rounds.map((r, k) => {
      const c = r.claims?.[id];
      const e = r.effort?.[id] ?? 0;
      const lie = !!c && c !== 'SILENT' && c !== bandOf(e);
      const stamp = !c || c === 'SILENT' ? t('play.l4.peak.silent') : lie ? t('play.cards.LIE') : t('play.cards.TRUE');
      return { text: t('play.l2.peak.stamp', { r: k + 1, e, d: signedCoins(r.luck?.[id] ?? 0), stamp }), lie };
    });
  const liesOf = (id: string) => chipsOf(id).filter((x) => x.lie).length;
  const claimsOf = (id: string) => lv.rounds.filter((r) => r.claims?.[id] && r.claims[id] !== 'SILENT').length;
  const order = v.players.slice().sort((a, b) => liesOf(b.id) - liesOf(a.id));
  const { steps, final } = spotlightSteps(
    order.map((p) => ({
      id: p.id,
      ...peakMark(v, p.id, liesOf(p.id), claimsOf(p.id)),
      body: (
        <div className="rounded-2xl bg-card p-3">
          <p className="h-show text-lead">{shortName(v, p.id)}</p>
          <p className="text-small">{t('play.cast.l2avg', { e: avgE(p.id).toFixed(0), w: wins(p.id) })}</p>
          <div className="mt-2"><Chips items={chipsOf(p.id)} /></div>
        </div>
      ),
    })),
    <>
      <Details>
        <ul className="space-y-1" data-cards-list>
        {v.players.map((p) => (
          <li key={p.id} className="rounded-xl bg-card px-2">
            {/* Each row opens to its rounds, so the per-round stamps are there without the animation too. */}
            <details>
              <summary className="flex min-h-[44px] cursor-pointer items-center gap-2">
                <span className="w-20 shrink-0 truncate text-small font-bold">{shortName(v, p.id)}</span>
                <span className="flex-1 text-small">{t('play.cast.l2row', { e: avgE(p.id).toFixed(0), w: wins(p.id) })}</span>
                <span className={`rounded-md px-1.5 text-small font-bold ${liesOf(p.id) ? 'bg-stamp text-onspot' : 'bg-paper text-ink'}`}>{t('play.cast.lies', { n: liesOf(p.id) })}</span>
              </summary>
              <div className="pb-1.5"><Chips items={chipsOf(p.id)} /></div>
            </details>
          </li>
        ))}
      </ul>
      </Details>
      <p className="h-show mt-2 text-lead leading-tight">{peak}</p>
      {unlucky && <p className="mt-1 text-small font-semibold">{t('play.l2.peak.unlucky', { name: shortName(v, unlucky.id) })}</p>}
      {pair && <p className="mt-1 text-small" data-surprise>{t('play.l2.peak.pair', { r: pair.r, a: shortName(v, pair.a), ea: pair.ea, ya: coins(pair.ya), b: shortName(v, pair.b), eb: pair.eb, yb: coins(pair.yb) })}</p>}
      <div className="mt-2">
        
      </div>
    </>,
  );
  return <StagedReveal v={v} label={t('play.cards.label')} title={t('play.l2.peak.title')} steps={steps} final={final} onDone={() => act()} />;
}

/**
 * V18 (D-284): the round where someone worked more hours than another but made less, with the biggest hour gap
 * (the revealed hours and incomes; null when it never happened).
 */
export function surprisePair(v: ViewState): { r: number; a: string; ea: number; ya: number; b: string; eb: number; yb: number } | null {
  const lv = lv2(v);
  let best: ReturnType<typeof surprisePair> = null;
  let gap = 0;
  lv.rounds.forEach((r, k) => {
    for (const a of v.players)
      for (const b of v.players) {
        const ea = r.effort?.[a.id], eb = r.effort?.[b.id], ya = r.y?.[a.id], yb = r.y?.[b.id];
        if (ea === undefined || eb === undefined || ya === undefined || yb === undefined) continue;
        if (ea > eb && ya < yb && ea - eb > gap) {
          gap = ea - eb;
          best = { r: k + 1, a: a.id, ea, ya, b: b.id, eb, yb };
        }
      }
  });
  return best;
}

export function summary2(v: ViewState): { lie: string } {
  const lv = lv2(v);
  const lies = (id: string) => lv.rounds.filter((r) => {
    const c = r.claims?.[id];
    const e = r.effort?.[id] ?? 0;
    const b = e <= PLAY.L2.BANDS[0] ? 'LITTLE' : e <= PLAY.L2.BANDS[1] ? 'SOME' : 'LOT';
    return c && c !== 'SILENT' && c !== b;
  }).length;
  const top = v.players.slice().sort((a, b) => lies(b.id) - lies(a.id))[0];
  const n = lies(top.id);
  return { lie: n ? t(top.id === v.viewer ? 'play.l2.sum.lieYou' : 'play.l2.sum.lie', { name: nameOf(v, top.id), n: timesWord(n) }) : t('play.summary.noLie') };
}
