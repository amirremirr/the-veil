// Play mode's screens (Play spec 7; redesign D-108). One beat per screen, one big element, one voice.
// Same screen flow as Study (src/shared/flow.ts): the beats inside a screen are presentation only, and the
// last beat's button performs that screen's one engine step.
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { ViewState } from '../../engine/types';
import { PLAY } from '../../engine/play/params';
import { useStore } from '../store';
import { t } from '../i18n';
import { coins, pct } from '../labels';
import { nameOf, shortName, useView } from '../game';
import { useMotionOff } from '../components/common';
import { LockedInPanel, useOnline, useWaiting } from '../components/Online';
import { screenDecisionPhase } from '../../shared/flow';
import { AutoButton, BannerContext, BigButton, Stage, useStagePanel } from './OnAir';
import type { CastCue } from './Cast';
import { ChoicesDid } from './Choices';
import { HowItWorks } from './HowItWorks';
import { sfx } from './sound';
import { CardsReveal, ClaimScreen, MoveScreen, MyCardsBeat, RegimeScreen, WheelBeat, claimsOpen, regimeName, type L3View } from './Episode3';
import { eventText, timesWord } from './logic';
import { CardsReveal1, ClaimScreen1, IncomesBeat, PeekScreen, RulesBeat1, VoteScreen1, summary1 } from './Episode1';
import { LaunchBeat, PoolBeat, RegimeBeat } from './Explain3';
import { HireBotBeat, WhyHiresBeat, WorkerBeat } from './Explain4';
import { audienceRead, PrizeRulesBeat, CardsReveal2, EffortScreen, IncomeScreen, MyCards2, PrizeBeat, PrizeScreen, TaxScreen, summary2 } from './Episode2';
import { BallotDetails, BallotScreen, FairScreen, IncomesScreen, PayScreen, ProposeScreen, VeilScreen, VotesScreen, ballots5, finaleStep5, paidVotes5, rules as rules5, summary5, type L5View } from './Episode5';
import { Details, StagedReveal } from './Peak';
import { ClaimsBeat } from './ClaimsBeat';
import { LifeEnd } from './LifeEnd';
import { AgainButtons } from './AgainButtons';
import { useRoom } from '../room';
import { PlaytestPanel } from './Playtest';
import { onScreen, playtestOn } from '../playtest';
import { ChallengePick, needsChallenge } from './Challenge';
import { CardsReveal4, ClaimScreen4, HiresBeat, JudgeScreen, MyCards4, PolicyScreen, TrainScreen, summary4, type L4View } from './Episode4';
import type { NearMiss } from '../../engine/play/types';
import { Bridge, hasBridge } from './Bridge';
import { placeAfter } from './Goal';
import { SummaryTable, guessResult, gridWords, happenedText, hiddenText, turnText, uncheckedText } from './Table';


/** E5 fix: the viewer's bank when this episode started (a life carries banks over; the summary used the life's start). */
function episodeStartBank(v: ViewState): number {
  const prev = v.play!.bankHistory.filter((h) => h.level < v.levelIndex).slice(-1)[0];
  return prev ? prev.banks[v.viewer] : v.play!.startingBank;
}

function EpisodeIntro({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const online = useOnline();
  // V6 (D-220): a life starts with the optional challenge offer.
  const [offer, setOffer] = useState(() => needsChallenge(v, online));
  // V17 (D-276): Episodes 2 to 5 of a life open with "Your life so far", then the rules card.
  const [bridge, setBridge] = useState(() => hasBridge(v));
  // UI V3 (U2): the episode fanfare.
  useEffect(() => {
    sfx('fanfare');
  }, [v.levelIndex]);
  if (offer) return <ChallengePick v={v} onDone={() => setOffer(false)} />;
  if (bridge) return <Bridge v={v} onDone={() => setBridge(false)} />;
  return (
    <Stage v={v} footer={<BigButton onClick={() => act()}>{t('play.intro.go')}</BigButton>}>
      {/* UI V4 (V2): "How this episode works", the episode's one rules card. */}
      <HowItWorks v={v} />
    </Stage>
  );
}

/** UI V4 (V2): the round's event card as its own beat before the round's first decision. */
function EventBeat({ v, next }: { v: ViewState; next: () => void }) {
  const ev = v.play!.event!;
  const txt = eventText(v.levelIndex, ev.id, v.mode === 'LIFE');
  return (
    <Stage v={v} onTap={next} footer={<AutoButton onClick={next}>{t('play.stage.tap')}</AutoButton>}>
      <div className="my-auto" data-event={ev.id}>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.stage.eventLabel')}</p>
        <h1 className="h-show mt-1 text-hero leading-tight text-spot">{txt.name}</h1>
        <p className="mt-3 text-body font-semibold">{txt.effect}</p>
        <p className="mt-2 text-small italic text-soft">{txt.text}</p>
      </div>
    </Stage>
  );
}

/**
 * The beats before a decision, then the decision. The round's first screen (the claim, or the move when
 * there is nothing to claim) carries the vote result and the event card; the move carries the claims.
 */
function DecisionFlow({ v }: { v: ViewState }) {
  const dp = screenDecisionPhase(v, v.queue);
  const dv = dp && dp !== v.phase ? { ...v, phase: dp } : v;
  const online = useOnline();
  const { done } = useWaiting(v);
  const stepId = dv.phase.step;
  const lv = v.levelView as L3View;
  const ev = v.play!.event;
  const first = stepId === 'CLAIM' || (stepId === 'CHOICE' && !claimsOpen(v));
  // UI V3 (U1): the claims show as speech bubbles on the move screen, so "The claims are in" is gone.
  let evBanner = false;
  const beats: Array<'cards'> = [];
  if (first && v.round === 1) beats.push('cards');
  if (first && ev && ev.id !== 'QUIET' && ev.round === v.round && ev.level === v.levelIndex) evBanner = true;
  const [k, setK] = useState(0);
  // V5 N3: last round's result (and the new price, and the vote) sits at the top of this round's first screen.
  const wrap = (x: JSX.Element) => (first && v.round > 1 ? <BannerContext.Provider value={<ChoicesDid v={v} carry extra={<Extra3 v={v} lv={lv} />} />}>{x}</BannerContext.Provider> : x);
  const next = () => setK((x) => x + 1);
  if (k < beats.length) return <MyCardsBeat v={v} next={next} />;
  // UI V4 (V2): the event card is its own beat, so the decision screen keeps its words for the question.
  if (evBanner && k === beats.length) return <EventBeat v={v} next={next} />;
  // V19 (D-286, D-287, D-289): the launch round, the pool and the market-or-mandatory vote, each explained once.
  const after = beats.length + (evBanner ? 1 : 0);
  if (first && v.round === 1 && PLAY.L3_LAUNCH && lv.premium !== null && k === after) return <LaunchBeat v={v} next={next} />;
  // V21 (D-300): how claims work (here: risk), before round 1's claim, after the launch.
  const launch = first && v.round === 1 && PLAY.L3_LAUNCH && lv.premium !== null ? 1 : 0;
  if (stepId === 'CLAIM' && v.round === 1 && k === after + launch) return <ClaimsBeat v={v} next={next} />;
  if (first && v.round === 2 && lv.regime === 'VOL' && lv.insurerActive && k === after) return <PoolBeat v={v} next={next} />;
  if (stepId === 'REGIME' && k === 0) return <RegimeBeat v={v} next={next} />;
  if (online && done)
    return (
      <Stage v={v}>
        <LockedInPanel v={v} />
      </Stage>
    );
  if (stepId === 'REGIME') return wrap(<RegimeScreen v={dv} />);
  if (stepId === 'CLAIM') return wrap(<ClaimScreen v={dv} />);
  return wrap(<MoveScreen v={dv} />);
}

/** UI V4 (V2): a screen whose decision is hidden in a life acts at once (the human's default) and shows nothing. */
function AutoAct({ v, value }: { v: ViewState; value: unknown }) {
  const act = useStore((s) => s.act);
  useEffect(() => {
    // Once per engine screen: React's strict mode runs effects twice in development, and the second run
    // finds the game already moved on.
    // V14 (D-257): in a room the screen is the server's view of this seat.
    const g = useStore.getState().online ? useRoom.getState().view : useStore.getState().game;
    if (!g || g.phaseIdx !== v.phaseIdx || g.levelIndex !== v.levelIndex) return;
    act(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Episode 1's beats and decision screens (D-152). */
function DecisionFlow1({ v }: { v: ViewState }) {
  const online = useOnline();
  const { done } = useWaiting(v);
  const stepId = v.phase.step;
  const ev = v.play!.event;
  const firstScreen = stepId === 'PEEK' || stepId === 'FAIR_1' || (stepId === 'CLAIM' && v.round < PLAY.L1.PEEK_FROM_ROUND && v.mode !== 'LIFE');
  let evBanner = false;
  // V5 N3: the unborn beat is gone; the income deck it showed is the first line of the vote screen.
  const beats: string[] = [];
  if (firstScreen && ev && ev.id !== 'QUIET' && ev.round === v.round && ev.level === v.levelIndex) evBanner = true;
  const [k, setK] = useState(0);
  // V5 N3: round 1's result at the top of round 2's first screen.
  const wrap = (x: JSX.Element) => (firstScreen && v.round > 1 ? <BannerContext.Provider value={<ChoicesDid v={v} carry />}>{x}</BannerContext.Provider> : x);
  const next = () => setK((x) => x + 1);
  // UI V4 (V2): the event card is its own beat, so the decision screen keeps its words for the question.
  if (evBanner && k === beats.length) return <EventBeat v={v} next={next} />;
  // V18 (D-280): the four rules side by side, before round 1's claim (after the event, which can change the leak).
  if (stepId === 'CLAIM' && v.round === 1 && k === beats.length + (evBanner ? 1 : 0)) return <RulesBeat1 v={v} next={next} />;
  // V21 (D-300): how claims work, before the first claim.
  if (stepId === 'CLAIM' && v.round === 1 && k === beats.length + (evBanner ? 1 : 0) + 1) return <ClaimsBeat v={v} next={next} />;
  if (online && done)
    return (
      <Stage v={v}>
        <LockedInPanel v={v} />
      </Stage>
    );
  if (stepId === 'PEEK') return wrap(<PeekScreen v={v} />);
  if (stepId === 'FAIR_1') return wrap(<FairScreen v={v} />);
  // V15 (D-264): claims are on from Episode 1 everywhere (UI V4 hid this screen in a life's Episode 1).
  if (stepId === 'CLAIM') return wrap(<ClaimScreen1 v={v} />);
  return wrap(<VoteScreen1 v={v} />);
}

/** V5 N3: one results screen per round (the rule that won, then the incomes); round 1's choices carry over. */
function ResultsFlow1({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  return <IncomesBeat v={v} last={v.round >= PLAY.L1.ROUNDS} next={() => act()} />;
}

/** Episode 2's beats and decision screens (D-153). */
function DecisionFlow2({ v }: { v: ViewState }) {
  const online = useOnline();
  const { done } = useWaiting(v);
  const stepId = v.phase.step;
  const ev = v.play!.event;
  const firstScreen = stepId === 'TAX' || (stepId === 'EFFORT' && v.round > 1);
  let evBanner = false;
  const beats: Array<'cards'> = [];
  if (firstScreen && v.round === 1) beats.push('cards');
  if (firstScreen && ev && ev.id !== 'QUIET' && ev.round === v.round && ev.level === v.levelIndex) evBanner = true;
  const [k, setK] = useState(0);
  // V5 N3: last round's result (and who won the prize) at the top of the next hours screen; your income this
  // round at the top of the prize vote (the incomes screen is folded in).
  const wrap = (x: JSX.Element) =>
    stepId === 'EFFORT' && v.round > 1 ? (
      <BannerContext.Provider value={<ChoicesDid v={v} carry extra={<Extra2 v={v} />} />}>{x}</BannerContext.Provider>
    ) : stepId === 'PRIZE' ? (
      <BannerContext.Provider value={<IncomeLine v={v} />}>{x}</BannerContext.Provider>
    ) : (
      x
    );
  const next = () => setK((x) => x + 1);
  if (k < beats.length) return <MyCards2 v={v} next={next} />;
  // UI V4 (V2): the event card is its own beat, so the decision screen keeps its words for the question.
  if (evBanner && k === beats.length) return <EventBeat v={v} next={next} />;
  // V18 (D-282): the Hard Work Prize explained once, before the episode's first prize vote.
  if (stepId === 'PRIZE' && v.round === 1 && k === 0) return <PrizeRulesBeat v={v} next={next} />;
  if (online && done)
    return (
      <Stage v={v}>
        <LockedInPanel v={v} />
      </Stage>
    );
  if (stepId === 'TAX') return wrap(<TaxScreen v={v} />);
  if (stepId === 'PRIZE') return wrap(<PrizeScreen v={v} />);
  return wrap(<EffortScreen v={v} />);
}

/**
 * Episode 5's decision screens (D-154). V10 (D-233): no beats before them, no event screen, no unpaid questions, no
 * claim screen: the tax vote, the proposal, the payment after every proposal is shown (V22, D-305), and one vote on
 * every change.
 */
function DecisionFlow5({ v }: { v: ViewState }) {
  const online = useOnline();
  const { done } = useWaiting(v);
  const stepId = v.phase.step ?? '';
  if (online && done)
    return (
      <Stage v={v}>
        <LockedInPanel v={v} />
      </Stage>
    );
  if (stepId === 'VEIL') return <VeilScreen v={v} />;
  if (stepId === 'FAIR_2') return <ProposeScreen v={v} />;
  // V22 (D-305): the payment, after every proposal is shown.
  if (stepId === 'LOBBY') return <PayScreen v={v} />;
  if (stepId === 'VOTES') return <VotesScreen v={v} />;
  // V23 (D-307): with reactive ballots, one ballot per change.
  if (stepId.startsWith('AMEND_')) return <BallotScreen v={v} />;
  return null;
}

/** V5 (D-214): the Second Chance, one screen before Episode 4: whoever is last on score gets the coins. No decision. */
function ComebackScreen({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  const cb = v.play!.comeback;
  if (!cb) return null;
  const mine = cb.pid === v.viewer;
  const name = shortName(v, cb.pid);
  const cue: CastCue = { stamps: { [cb.pid]: { text: `+${PLAY.SECOND_CHANCE_COINS}`, tone: 'good' } }, expr: { [cb.pid]: 'pleased' } };
  return (
    <Stage v={v} cast={cue} onTap={() => act()} footer={<BigButton onClick={() => act()}>{t('play.stage.tap')}</BigButton>}>
      <div className="my-auto" data-comeback>
        <p className="text-small font-bold uppercase tracking-wider text-soft">{t('play.comeback.label')}</p>
        <h1 className="h-show mt-1 text-hero leading-tight text-spot">{mine ? t('play.comeback.title') : t('play.comeback.titleOther', { name })}</h1>
        <p className="mt-2 text-body">{mine ? t('play.comeback.you', { c: PLAY.SECOND_CHANCE_COINS }) : t('play.comeback.other', { name, c: PLAY.SECOND_CHANCE_COINS })}</p>
        {/* Gameplay audit (D-229): why the lowest bank is not always the one helped. */}
        <p className="mt-2 text-small text-soft" data-comeback-why>{t('play.comeback.why')}</p>
      </div>
    </Stage>
  );
}

/** Episode 4's beats and decision screens (D-151). */
function DecisionFlow4({ v }: { v: ViewState }) {
  const online = useOnline();
  const { done } = useWaiting(v);
  const stepId = v.phase.step;
  const lv = v.levelView as L4View;
  const ev = v.play!.event;
  const isFirstScreen = stepId === 'TRAIN' || (stepId === 'HIRE' && lv.judge === v.viewer);
  let evBanner = false;
  const beats: Array<'cards'> = [];
  if (isFirstScreen && v.round === 1) beats.push('cards');
  if (isFirstScreen && ev && ev.id !== 'QUIET' && ev.round === v.round && ev.level === v.levelIndex) evBanner = true;
  const [k, setK] = useState(0);
  // V5 N3: last round's result (and the new HireBot rule) at the top of this round's first screen.
  const wrap = (x: JSX.Element) => (isFirstScreen && v.round > 1 ? <BannerContext.Provider value={<ChoicesDid v={v} carry extra={<Extra4 v={v} lv={lv} />} />}>{x}</BannerContext.Provider> : x);
  const next = () => setK((x) => x + 1);
  if (k < beats.length) return <MyCards4 v={v} next={next} />;
  // UI V4 (V2): the event card is its own beat, so the decision screen keeps its words for the question.
  if (evBanner && k === beats.length) return <EventBeat v={v} next={next} />;
  // V19 (D-291, D-293): the first time you judge, how HireBot decides; the first time you train, what a worker's choices do.
  const after4 = beats.length + (evBanner ? 1 : 0);
  const me = v.viewer;
  if (stepId === 'HIRE' && lv.judge === me && !lv.rounds.some((r) => r.judge === me) && k === after4) return <HireBotBeat v={v} next={next} />;
  if (stepId === 'TRAIN' && !lv.rounds.some((r) => r.judge !== me) && k === after4) return <WorkerBeat v={v} next={next} />;
  // V21 (D-300): how claims work (here: training), before your first claim as a worker.
  if (stepId === 'CLAIM' && !lv.rounds.some((r) => r.judge !== me) && k === after4) return <ClaimsBeat v={v} next={next} />;
  if (online && done)
    return (
      <Stage v={v}>
        <LockedInPanel v={v} />
      </Stage>
    );
  if (stepId === 'POLICY') return wrap(<PolicyScreen v={v} />);
  if (stepId === 'CLAIM') return wrap(<ClaimScreen4 v={v} />);
  if (stepId === 'HIRE') return wrap(<JudgeScreen v={v} />);
  return wrap(<TrainScreen v={v} />);
}

/** V5 N3: one results screen per round; HireBot's new beliefs show on the next train screen. */
function ResultsFlow4({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  // V19 (D-292): after the hires, why each hire happened.
  const [why, setWhy] = useState(false);
  if (why) return <WhyHiresBeat v={v} next={() => act()} />;
  return <HiresBeat v={v} last={v.round >= Math.max(...v.queue.map((p) => p.round))} next={() => setWhy(true)} />;
}

/** A round's results as beats: the Bar (if it voted), the wheel (everyone else in one row), then the price. */
/**
 * V5 N3: one results screen per round, the wheel (with the Bar's result on it). The price change shows at the
 * top of the next round's first screen, with last round's choices.
 */
function ResultsFlow({ v }: { v: ViewState }) {
  const act = useStore((s) => s.act);
  return <WheelBeat v={v} last={v.round >= Math.max(...v.queue.map((p) => p.round))} next={() => act()} />;
}

/** V5 N3: Episode 3's extra lines on the carried result: the new price of cover, and the big vote's result. */
function Extra3({ v, lv }: { v: ViewState; lv: L3View }) {
  const r = lv.rounds[lv.rounds.length - 1];
  const lines: string[] = [];
  if (r && r.regime === 'VOL' && r.premium !== null) {
    const from = r.listPrice ?? r.premium;
    const to = r.nextPremium;
    lines.push(to === null ? t('play.carry.priceGone') : t(to > from + 0.5 ? 'play.carry.priceUp' : to < from - 0.5 ? 'play.carry.priceDown' : 'play.carry.priceSame', { a: coins(from), b: coins(to) }));
  }
  if (lv.regimeVotes && v.round === PLAY.L3.VOLUNTARY_ROUNDS + 1) lines.push(t('play.carry.vote', { rule: regimeName(lv.regime) }));
  return lines.length ? <p className="text-small font-semibold text-spot" data-carry-extra>{lines.join(' ')}</p> : null;
}

/** V5 N3: Episode 2's extra line on the carried result: who won last round's Hustle Prize. */
function Extra2({ v }: { v: ViewState }) {
  const lv = v.levelView as { rounds: Array<{ winners?: string[] }> };
  const w = lv.rounds[lv.rounds.length - 1]?.winners ?? [];
  const read = audienceRead(v);
  if (!w.length && !read) return null;
  return (
    <p className="text-small font-semibold text-spot" data-carry-extra>
      {w.length ? t('play.carry.prize', { names: w.map((x) => shortName(v, x)).join(t('play.barBeat.and')) }) : ''}
      {w.length && read ? ' ' : ''}
      {read ?? ''}
    </p>
  );
}

/** V5 N3: Episode 4's extra line on the carried result: the HireBot rule the table chose. */
function Extra4({ v, lv }: { v: ViewState; lv: L4View }) {
  if (!lv.policyVotes || v.round !== (lv.policyAfter ?? PLAY.L4.BASELINE_ROUNDS) + 1) return null;
  return <p className="text-small font-semibold text-spot" data-carry-extra>{t('play.carry.policy', { rule: t(`levels.4.policies.${lv.policy}.name`) })}</p>;
}

/** V5 N3: Episode 2's incomes screen folded into the prize vote: your income this round, in one line. */
function IncomeLine({ v }: { v: ViewState }) {
  const c = (v.levelView as { current?: { y?: Record<string, number>; luck?: Record<string, number> } }).current;
  const y = c?.y?.[v.viewer];
  if (y === undefined) return null;
  const d = c?.luck?.[v.viewer] ?? 0;
  return <p className="mb-2 rounded-2xl bg-card px-3 py-2 text-small font-semibold" data-carry>{t('play.carry.income', { y: coins(y), d: `${d > 0 ? '+' : ''}${coins(d)}` })}</p>;
}

/** UI V4 (V3): one line on what helped and what hurt your bank most this episode (from its rounds' ledgers). */
function helpedHurt(v: ViewState): string | null {
  const sums: Record<string, number> = {};
  for (const h of v.play!.bankHistory.filter((x) => x.level === v.levelIndex))
    for (const l of h.ledger?.[v.viewer] ?? []) if (!['living', 'pay', 'other'].includes(l.k)) sums[l.k] = (sums[l.k] ?? 0) + l.n;
  const xs = Object.entries(sums).map(([k, n]) => ({ k, n: Math.round(n) }));
  const up = xs.filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0];
  const down = xs.filter((x) => x.n < 0).sort((a, b) => a.n - b.n)[0];
  const name = (k: string) => t(`play.ledger.k.${k === 'income' && v.mode === 'LIFE' && v.levelIndex === 5 ? 'incomeFinale' : k}`);
  const parts = [up ? t('play.summary.helped', { what: name(up.k), n: `+${up.n}` }) : '', down ? t('play.summary.hurt', { what: name(down.k), n: `−${-down.n}` }) : ''].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}

/** UI V4 (V3), V5 N1: the score's change this episode as labelled pieces (V17: the bank only). */
function scorePieces(v: ViewState): Array<{ key: string; n: number }> {
  const pl = v.play!;
  const hist = pl.bankHistory;
  const recs = hist.filter((h) => h.level === v.levelIndex);
  if (!recs.length) return [];
  const i0 = hist.indexOf(recs[0]);
  const a = (i0 > 0 ? hist[i0 - 1].parts : hist[0].partsStart)?.[v.viewer];
  const b = recs[recs.length - 1].parts?.[v.viewer];
  if (!a || !b) return [];
  // V17 (D-274): only the bank piece. Second Chance pays coins into the bank (ep4.ts); `bonus` is always 0.
  return [{ key: 'bank', n: Math.round(b.bank - a.bank) }];
}

/**
 * V5 N1: the score is the bank (plus Second Chance points). It shows as one number with the episode's change
 * flying in as labelled pieces (UI V4 V3); the words behind it are one tap away ("See the money").
 */
export function ScoreBar({ v, words, pieces = [], label }: { v: ViewState; words: ReactNode; pieces?: Array<{ key: string; n: number }>; label?: string }) {
  const open = useStagePanel();
  const off = useMotionOff();
  const sc = v.play!.score;
  if (!sc) return null;
  const onWords = () => open?.({ title: t('play.score.wordsTitle'), body: words });
  return (
    <div className="flex items-center gap-3" data-scorebar>
      <span className="text-small font-bold uppercase tracking-wider text-soft">{label ?? t('play.summary.scoreLabel')}</span>
      <span className="h-show text-title">{coins(sc.total)}</span>
      <span className="flex flex-wrap gap-1" data-score-pieces>
        {pieces.map((p, i) => (
          <motion.span
            key={p.key}
            className={`rounded-full px-1.5 text-small font-bold leading-snug ${p.n < 0 ? 'bg-stamp text-onspot' : 'bg-spot text-onspot'}`}
            initial={off ? false : { y: 36, opacity: 0, scale: 1.3 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ duration: off ? 0 : 0.6, delay: off ? 0 : 0.4 + 0.35 * i, ease: 'easeOut' }}
            data-piece={p.key}
          >
            {t(`play.score.piece.${p.key}`, { n: p.n > 0 ? `+${p.n}` : p.n < 0 ? `−${-p.n}` : '0' })}
          </motion.span>
        ))}
      </span>
      <button type="button" className="ms-auto min-h-[44px] text-small font-semibold underline" onClick={onWords} data-score-words>
        {t('play.score.words')}
      </button>
    </div>
  );
}

/** The near miss as one sentence (v2 Section 6.1): your own change only. */
function nearMissText(v: ViewState, nm: NearMiss): string {
  return t('play.nm.line', { change: nearMissChange(v, nm), r: nm.round, n: nm.gain });
}

/** The change a near miss (or a turning point, V11) names, as words ("Voting Free Market"). */
function nearMissChange(v: ViewState, nm: NearMiss): string {
  let change = '';
  if (nm.kind === 'CHOICE') {
    const from = nm.from as { buy: boolean; gym: boolean };
    const to = nm.to as { buy: boolean; gym: boolean };
    const parts: string[] = [];
    if (from.buy !== to.buy) parts.push(t(to.buy ? 'play.nm.buy' : 'play.nm.out'));
    if (from.gym !== to.gym) parts.push(t(to.gym ? 'play.nm.gym' : 'play.nm.noGym'));
    change = parts.length === 2 ? t('play.nm.and', { a: parts[0], b: parts[1].charAt(0).toLowerCase() + parts[1].slice(1) }) : parts[0];
  } else if (nm.kind === 'BAR') change = nm.to ? t('play.nm.bar', { name: nameOf(v, nm.to as string) }) : t('play.nm.barNone');
  else if (nm.kind === 'CLAIM' && v.levelIndex === 3) change = nm.to === 'SILENT' ? t('play.nm.silent') : t('play.nm.claim', { claim: t(`play.claims.RISK.${nm.to as string}`) });
  else if (nm.kind === 'PEEK') change = t(nm.to ? 'play.nm.peek' : 'play.nm.noPeek');
  else if (nm.kind === 'VOTE') change = t('play.nm.vote', { name: t(`play.l1.rule.${nm.to as string}.name`) });
  else if (nm.kind === 'TRAIN') change = t(nm.to ? 'play.nm.train' : 'play.nm.noTrain');
  else if (nm.kind === 'HIRE') {
    const x = nm.to as { worker: string; job: string };
    change = t(x.job === 'COMPLEX' ? 'play.nm.hireComplex' : 'play.nm.hireSimple', { name: nameOf(v, x.worker) });
  } else if (nm.kind === 'POLICY') change = t('play.nm.policy', { name: t(`levels.4.policies.${nm.to as string}.name`) });
  else if (nm.kind === 'DONATE') change = t('play.nm.noDonate');
  else if (nm.kind === 'TAX') change = t('play.nm.tax', { t: pct(nm.to as number) });
  else if (nm.kind === 'EFFORT') change = t('play.nm.effort', { e: nm.to as number });
  else if (nm.kind === 'PRIZE') change = t('play.nm.prize', { name: nameOf(v, nm.to as string) });
  else if (nm.kind === 'CLAIM' && v.levelIndex === 2) change = nm.to === 'SILENT' ? t('play.nm.silent') : t('play.nm.claim', { claim: t(`play.l2.band.${nm.to as string}`) });
  else if (nm.kind === 'CLAIM' && v.levelIndex === 4) change = t(nm.to === 'SILENT' ? 'play.nm.silent' : 'play.nm.claimT');
  else change = t('play.nm.regime', { name: regimeName(nm.to as 'VOL' | 'M50' | 'M100') });
  return change;
}

const wc = (x: string | null) => (x ? x.trim().split(/\s+/).filter(Boolean).length : 0);

/**
 * V11 (D-243): the summary's lines beside the grid. The visible part keeps to the summary's 50 words: the grid,
 * what happened and the hidden reason first, then your guess and the turning point while they fit; the rest
 * (best and worst, the biggest lie, the near miss) sits under "More", one tap away.
 */
function summaryLines(v: ViewState, fixedWords: number, withGrid = true): { shown: Array<[string, string]>; folded: Array<[string, string]> } {
  const shown: Array<[string, string]> = [];
  const folded: Array<[string, string]> = [];
  let used = fixedWords + (withGrid ? gridWords(v) : 0);
  const add = (label: string, text: string | null) => {
    if (!text) return;
    const n = wc(label) + wc(text);
    if (used + n <= 50) {
      shown.push([label, text]);
      used += n;
    } else folded.push([label, text]);
  };
  // The grid always shows; the hidden reason, what happened, your guess and the turning point show in that order
  // while the screen stays within 50 words, else they move under "More" (D-243).
  add(t('play.table.hiddenLabel'), hiddenText(v));
  add(t('play.table.happened'), happenedText(v));
  add(t('play.guess.label'), guessResult(v));
  add(t('play.turn.label'), turnText(v, (nm) => nearMissChange(v, nm)));
  return { shown, folded };
}

/** The finale's result lines above the score: the final rules, and your paid-votes line or the first ballot line. */
function finaleLines(v: ViewState): { rules: string; paid: string } {
  const lv5v = v.levelView as L5View;
  return { rules: lv5v.current ? t('play.l5.peak.final', { rules: rules5(lv5v.current) }) : '', paid: paidVotes5(v) ?? ballots5(v).stamps[0] ?? '' };
}

/** v2 Section 6.3: one screen, no tables. Biggest lie, biggest wrong read, your score, near miss. */
function EpisodeSummary({ v }: { v: ViewState }) {
  const { go, online, leaveOnline, act } = useStore();
  // V20 (D-298): in the finale, your own result is a tap screen between the ballots and the ranking.
  const [fin5Seen, setFin5Seen] = useState(false);
  const pl = v.play!;
  const lv = v.levelView as L3View;
  const types = lv.types ?? {};
  const res = v.levelResults[v.levelIndex] as { nearMiss?: NearMiss | null } | undefined;
  const nm = res?.nearMiss ?? null;
  // Biggest lie: the contestant with the most claims stamped LIE. Biggest wrong read: the audience's
  // final belief furthest from the truth.
  const lies = v.players
    .map((p) => {
      const ms = v.messages.filter((x) => x.level === v.levelIndex && x.from === p.id && x.msg.type === 'CLAIM' && x.resolved && x.kept === false);
      return { id: p.id, n: ms.length, value: ms[0]?.msg.type === 'CLAIM' ? ms[0].msg.value : '' };
    })
    .sort((a, b) => b.n - a.n)[0];
  const poll = pl.poll ?? {};
  const read = v.players
    .filter((p) => poll[p.id] !== undefined)
    .map((p) => ({ id: p.id, b: poll[p.id], wrong: Math.abs(poll[p.id] - (types[p.id] === 'HIGH' ? 1 : 0)) }))
    .sort((a, b) => b.wrong - a.wrong)[0];
  const lieText = v.levelIndex === 4 ? summary4(v).lie : v.levelIndex === 1 ? summary1(v).lie : v.levelIndex === 2 ? summary2(v).lie : v.levelIndex === 5 ? summary5(v).lie : lies && lies.n
      ? t(lies.id === v.viewer ? 'play.summary.lieYou' : 'play.summary.lie', { name: nameOf(v, lies.id), claim: t(`play.claim.short.${lies.value}`).toLowerCase(), n: timesWord(lies.n), truth: t(`play.cards.${types[lies.id]}`).toLowerCase() })
      : t('play.summary.noLie');
  const readText =
    read && read.wrong >= 0.5
      ? t(read.id === v.viewer ? 'play.summary.readYou' : 'play.summary.read', {
          name: nameOf(v, read.id),
          p: pct(read.b >= 0.5 ? read.b : 1 - read.b),
          said: t(read.b >= 0.5 ? 'play.cards.HIGH' : 'play.cards.LOW').toLowerCase(),
          truth: t(`play.cards.${types[read.id]}`).toLowerCase(),
        })
      : t('play.summary.noRead');
  const menu = () => {
    if (online) return leaveOnline();
    if (v.phase.kind === 'LEVEL_DEBRIEF') act();
    go('title');
  };
  const row = (label: string, text: string, cls = '') => (
    <div>
      <dt className="text-small font-bold uppercase tracking-wider text-soft">{label}</dt>
      <dd className={`text-small font-semibold leading-snug ${cls}`}>{text}</dd>
    </div>
  );
  // V5 N3: at most 50 words: the score and its change (with your place), what helped and hurt most, the biggest
  // lie and the near miss. The ranking bars, the wrong read, "What was really going on?" (now in the menu) and
  // the challenge code left this screen.
  const rk = pl.finalScores ? 1 + v.players.filter((p) => (pl.finalScores![p.id] ?? 0) > (pl.finalScores![v.viewer] ?? 0) + 1e-9).length : pl.ranks?.[v.viewer] ?? 1;
  const hh = helpedHurt(v);
  void readText;
  const footer =
        v.mode === 'LIFE' && v.phase.kind === 'LEVEL_DEBRIEF' ? (
          <BigButton onClick={() => act()}>{v.levelIndex < 5 ? t('play.life.next', { n: v.levelIndex + 1 }) : t('play.life.receipts')}</BigButton>
        ) : (
          <AgainButtons onMenu={menu} />
        );
  // V11 (D-243): the summary is built around four questions: the grid (what each player knew, said and did) and
  // what happened, with one hidden reason. Best and worst, the biggest lie and the near miss sit under "More".
  // "Your score", the number, each piece ("+12 bank"), "See the money", the place line and "More".
  // V17 (D-274, D-276): in a life, Episode 1's number is birth money (not scored); from Episode 3 the place line
  // says the place after the last episode (Episode 2's earlier place was by birth money, which does not count).
  const birth = v.mode === 'LIFE' && v.levelIndex === 1 && PLAY.LIFE_BANK_FROM === 'EP1_END';
  const was = v.mode === 'LIFE' && v.levelIndex >= 3 ? placeAfter(v, v.levelIndex - 1) : null;
  const placeText = birth ? t('play.goal.birthPlace') : was !== null ? t('play.summary.placeWas', { r: rk, n: v.players.length, w: was }) : t('play.summary.place', { r: rk, n: v.players.length });
  const scoreLabel = birth ? t('play.goal.birthLabel') : undefined;
  const scoreWords = 2 + 1 + 2 * scorePieces(v).length + 3 + wc(placeText) + 1;
  // Episode 5's result screen already says the final rules and the ballots (about 31 words), so its grid sits
  // under Details with the ballots and its lines count from there.
  // V17: the finale's fixed words are counted from its own lines (the result label and title, the final rules, the
  // paid-votes or first ballot line) plus the score block, instead of an estimate of 31.
  const fin5 = v.levelIndex === 5 ? finaleLines(v) : null;
  const lines = summaryLines(v, fin5 ? wc(t('play.l5.result.label')) + wc(t('play.l5.result.title')) + wc(fin5.rules) + wc(fin5.paid) + scoreWords : scoreWords, v.levelIndex !== 5);
  const unchecked = uncheckedText(v);
  const more = (
    <dl className="mt-2 space-y-2" data-summary-more>
      {lines.folded.map(([l, x]) => row(l, x))}
      {hh && row(t('play.summary.helpedLabel'), hh)}
      {row(t('play.summary.lieLabel'), lieText)}
      {unchecked && <div data-unchecked>{row(t('play.summary.uncheckedLabel'), unchecked)}</div>}
      {row(t('play.summary.nearMiss'), nm ? nearMissText(v, nm) : t('play.summary.nearMissNone'))}
    </dl>
  );
  const fold = (
    <details className="mt-2 rounded-2xl bg-card px-3" data-details data-more>
      <summary className="flex min-h-[44px] cursor-pointer items-center text-small font-bold underline">{t('play.table.more')}</summary>
      <div className="pb-2">{more}</div>
    </details>
  );
  const inline = ([l, x]: [string, string], i: number) => (
    <p key={i} className="text-small font-semibold leading-snug" data-line={i}>
      <span className="font-bold text-soft">{l}:</span> {x}
    </p>
  );
  const shownRows = (
    <div className="mt-2 space-y-1" data-summary>
      {lines.shown.map(inline)}
    </div>
  );
  // V10 (D-233): the finale's one result screen: the ballots land, then the final rules, your score and your place.
  if (v.levelIndex === 5) {
    const b = ballots5(v);
    const paid5 = paidVotes5(v);
    const final = (
      <div data-ranking>
        <p className="h-show text-lead leading-tight" data-final-rules>{fin5!.rules}</p>
        {/* V15 (D-266): if you paid someone, the line is yours (whom you paid, how they voted); else the table's first. */}
        {(paid5 ?? b.stamps[0]) && (
          <p className="mt-1 text-small font-semibold" data-paid-votes={paid5 ? '' : undefined}>
            {paid5 ?? b.stamps[0]}
          </p>
        )}
        <div className="mt-2">
          <ScoreBar v={v} words={<ScoreWords v={v} />} pieces={scorePieces(v)} label={scoreLabel} />
        </div>
        <p className="text-body font-semibold" data-place>{placeText}</p>
        <div className="mt-1 space-y-1" data-summary>
          {lines.shown.map(inline)}
        </div>
        <Details>
          <BallotDetails v={v} stamps={b.stamps} />
          <SummaryTable v={v} />
          {more}
        </Details>
        {playtestOn() && <PlaytestPanel v={v} />}
      </div>
    );
    // V20 (D-298): the ballots land, then "How your finale went" (a tap screen, shown with reduced motion too),
    // then the ranking. The finale screen is the ballots' last beat; the ranking is a reveal with no steps.
    if (!fin5Seen)
      return <StagedReveal key="ballots" v={v} label={t('play.l5.result.label')} title={t('play.l5.result.title')} steps={b.steps} final={{ ...finaleStep5(v), cue: b.finalCue }} beatNext onDone={() => setFin5Seen(true)} data="result" />;
    return <StagedReveal key="ranking" v={v} label={t('play.l5.result.label')} title={t('play.l5.result.title')} steps={[]} final={{ cue: b.finalCue, body: final }} onDone={() => undefined} finalFooter={footer} data="result" />;
  }
  return (
    <Stage v={v} cast={false} footer={footer}>
      <div className="my-auto" data-ranking>
        <ScoreBar v={v} words={<ScoreWords v={v} />} pieces={scorePieces(v)} label={scoreLabel} />
        <p className="text-body font-semibold" data-place>{placeText}</p>
        <SummaryTable v={v} />
        {shownRows}
        {fold}
        {playtestOn() && <PlaytestPanel v={v} />}
      </div>
    </Stage>
  );
}

function ScoreWords({ v }: { v: ViewState }) {
  const pl = v.play!;
  const sc = pl.score!;
  return (
    <>
      <p data-score-text>{t('play.summary.bankChange', { from: coins(episodeStartBank(v)), to: coins(pl.banks[v.viewer]) })}</p>
      <p>{t(sc.bank === pl.banks[v.viewer] ? 'play.score.isBank' : 'play.score.isBankSince', { s: coins(sc.total), b: coins(sc.bank), p: coins(sc.bonus) })}</p>
      {v.mode === 'LIFE' && PLAY.LIFE_BANK_FROM === 'EP1_END' && <p data-birth-note>{t('play.cast.birthNotScored')}</p>}
      {v.seed && <p className="text-soft">{t('play.summary.seed', { seed: v.seed })}</p>}
    </>
  );
}

export function PlayGameScreen() {
  const v = useView();
  const online = useOnline();
  const off = useMotionOff();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: off ? 'auto' : 'smooth' });
  }, [v?.phaseIdx, v?.levelIndex, v?.phase.kind, off]);
  // F1: time per engine screen, in playtest mode only (onScreen does nothing otherwise).
  useEffect(() => {
    if (v) onScreen(`ep${v.levelIndex}:${v.phase.kind}:${v.phase.step ?? ''}`, v.phase.kind === 'LEVEL_DEBRIEF' || v.phase.kind === 'RUN_DEBRIEF');
  }, [v?.phaseIdx, v?.levelIndex, v?.phase.kind]);
  if (!v || !v.play) return null;
  const k = v.phase.kind;
  const next = v.queue[v.phaseIdx + 1];
  if (k === 'INTRO') return <EpisodeIntro v={v} />;
  if (v.mode === 'LIFE' && (k === 'RUN_DEBRIEF' || k === 'END')) return <LifeEnd v={v} />;
  if (k === 'LEVEL_DEBRIEF' || k === 'END') return <EpisodeSummary v={v} />;
  if (v.levelIndex === 5) {
    if (k === 'DECIDE') return <DecisionFlow5 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    // V5 N3: in a life the incomes are the banks (on the podiums), so the rules the table wrote become one line on
    // the next screen.
    // V10 (D-233): everyone's bank is one screen in both modes; the ballots and the whole-bank rule are the first
    // beats of the one result screen (the episode summary), so their own engine screens act at once.
    if (k === 'REVEAL' && v.phase.step === 'INCOMES') return <IncomesScreen v={v} />;
    if (k === 'REVEAL' && (v.phase.step === 'AMENDMENTS' || v.phase.step === 'WHOLE_BANK')) return <AutoAct key={v.phaseIdx} v={v} value={undefined} />;
    return null;
  }
  if (v.levelIndex === 2) {
    if (k === 'DECIDE') return <DecisionFlow2 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    // V5 N3: the incomes screen folds into the prize vote (your income line on top), and rounds 1 and 2's prize
    // result into the next hours screen; the last round keeps its result screen. Rooms keep every screen.
    if (k === 'REVEAL' && v.phase.step === 'INCOME') return online ? <IncomeScreen v={v} /> : <AutoAct v={v} value={undefined} />;
    if (k === 'REVEAL' && next?.kind === 'ROUND_SUMMARY')
      return online || v.round >= PLAY.L2.ROUNDS ? <PrizeBeat v={v} next={() => useStore.getState().act()} /> : <AutoAct v={v} value={undefined} />;
    if (k === 'REVEAL' && v.phase.step === 'CARDS') return <CardsReveal2 v={v} />;
    return null;
  }
  if (v.levelIndex === 1) {
    if (k === 'DECIDE') return <DecisionFlow1 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    if (k === 'REVEAL' && next?.kind === 'ROUND_SUMMARY') return <ResultsFlow1 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    if (k === 'REVEAL' && v.phase.step === 'CARDS') return <CardsReveal1 v={v} />;
    return null;
  }
  if (v.levelIndex === 4) {
    if (k === 'DECIDE') return <DecisionFlow4 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    if (k === 'REVEAL' && v.phase.step === 'COMEBACK') return <ComebackScreen v={v} />;
    if (k === 'REVEAL' && next?.kind === 'ROUND_SUMMARY') return <ResultsFlow4 key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
    if (k === 'REVEAL' && v.phase.step === 'CARDS') return <CardsReveal4 v={v} />;
    return null;
  }
  if (k === 'TALK' || k === 'DECIDE') return <DecisionFlow key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
  if (k === 'REVEAL' && next?.kind === 'ROUND_SUMMARY') return <ResultsFlow key={`${v.levelIndex}-${v.phaseIdx}`} v={v} />;
  if (k === 'REVEAL' && v.phase.step === 'CARDS') return <CardsReveal v={v} />;
  return null;
}

