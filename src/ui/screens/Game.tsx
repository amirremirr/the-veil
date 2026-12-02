import { useEffect, useState } from 'react';
import type { LevelId, ViewState } from '../../engine/types';
import type { L2Debrief } from '../../engine/levels/level2';
import type { L5Debrief } from '../../engine/levels/level5';
import { gameRecord } from '../../engine/version';
import { useStore } from '../store';
import { t } from '../i18n';
import { coins, pct } from '../labels';
import { currentRecord, headlineText, nameOf, useView } from '../game';
import { Collapsible, FormCard, Page, Stamp, useMotionOff } from '../components/common';
import { ChatFeed, ChatStrip, ContinueBar, MessageComposer, PlayerStrip, PrimaryBar, ResultsContext, Sheet, SummaryBlock, TopBar } from '../components/TableParts';
import { isBannerReveal, screenDecisionPhase } from '../../shared/flow';
import type { Phase } from '../../engine/types';
import { L1UI } from '../levels/L1';
import { L2UI } from '../levels/L2';
import { L3UI } from '../levels/L3';
import { L4UI } from '../levels/L4';
import { L5UI } from '../levels/L5';
import type { LevelUI } from '../levels/types';
import { LockedInPanel, ReadyButton, useOnline, useWaiting } from '../components/Online';
import { PlayGameScreen } from '../play/PlayGame';

const UI: Record<LevelId, LevelUI> = { 1: L1UI, 2: L2UI, 3: L3UI, 4: L4UI, 5: L5UI };

function LevelIntro({ v }: { v: ViewState }) {
  const level = v.levelIndex;
  const memo = t(`levels.${level}.memo`);
  const off = useMotionOff();
  const [n, setN] = useState(off ? memo.length : 0);
  useEffect(() => {
    if (off) {
      setN(memo.length);
      return;
    }
    const id = setInterval(() => setN((x) => (x >= memo.length ? x : x + 4)), 16);
    return () => clearInterval(id);
  }, [memo, off]);
  return (
    <Page narrow>
      <p className="label">
        {t('mode.level', { n: level })} · {v.mode === 'FULL_RUN' ? t('mode.fullRun') : t('mode.single')}
      </p>
      <h1 className="h-display mt-1 text-4xl">{t(`levels.${level}.name`)}</h1>
      <p className="mt-1 text-soft">{t(`levels.${level}.question`)}</p>
      <div className="mt-4" />
      <FormCard form={t('ui.memoHead')}>
        <p className="font-mono text-sm leading-relaxed" aria-label={memo}>
          <span aria-hidden>{memo.slice(0, n)}</span>
          {n < memo.length && <span aria-hidden className="animate-pulse">▌</span>}
        </p>
        {n < memo.length && (
          <button type="button" className="btn-ghost mt-3 text-sm" onClick={() => setN(memo.length)}>
            {t('ui.skip')}
          </button>
        )}
      </FormCard>
      <section className="mt-5" aria-labelledby="how-title">
        <h2 id="how-title" className="label">{t('ui.howTitle')}</h2>
        <ol className="mt-2 list-decimal space-y-2 ps-5 leading-relaxed">
          {t(`levels.${level}.how`)
            .split('\n')
            .filter((s) => s.trim())
            .map((step, i) => (
              <li key={i}>{step}</li>
            ))}
        </ol>
        <div className="mt-4">
          <Collapsible title={t('ui.formulasTitle')}>
            <p className="num text-xs leading-relaxed">{t(`levels.${level}.formulas`)}</p>
          </Collapsible>
        </div>
      </section>
      <ContinueBar />
    </Page>
  );
}

/** Banners for the decision screen: the round's briefing line and any short result just before it. */
function banners(v: ViewState): { briefing?: Phase; reveal?: Phase } {
  const out: { briefing?: Phase; reveal?: Phase } = {};
  for (let i = v.phaseIdx - 1; i >= 0; i--) {
    const p = v.queue[i];
    if (p.kind === 'TALK') continue;
    if (p.kind === 'BRIEFING') {
      out.briefing = p;
      continue;
    }
    if (isBannerReveal(v.levelIndex, p)) {
      out.reveal = p;
      continue;
    }
    break;
  }
  return out;
}

function DecisionScreen({ v, onReply }: { v: ViewState; onReply: () => void }) {
  const ui = UI[v.levelIndex];
  const dp = screenDecisionPhase(v, v.queue);
  const dv = dp && dp !== v.phase ? { ...v, phase: dp } : v;
  const { briefing, reveal } = banners(v);
  const brief = briefing ? ui.briefing({ ...v, phase: briefing }) : '';
  const online = useOnline();
  // Online, once this player's choice is in, the form gives way to a short note (the talk stays open).
  const { done } = useWaiting(v);
  return (
    <div className="space-y-3">
      {brief && <p className="border-s-4 border-ink ps-3 text-sm leading-snug text-soft">{brief}</p>}
      {reveal && ui.Banner && <ui.Banner v={v} step={reveal.step ?? ''} />}
      {v.phase.kind === 'TALK' && <ChatStrip v={v} onReply={onReply} />}
      {online && done ? <LockedInPanel v={v} /> : <ui.Decide v={dv} />}
      {online && !done && <p className="text-xs text-soft">{t('room.autoNote')}</p>}
    </div>
  );
}

/** A reveal and the round summary on one screen, with one Continue for both. */
function ResultsScreen({ v }: { v: ViewState }) {
  const ui = UI[v.levelIndex];
  const act = useStore((s) => s.act);
  const next = v.queue[v.phaseIdx + 1];
  const poll = next?.kind === 'DECIDE' && next.step === 'POLL';
  const online = useOnline();
  const { done } = useWaiting(v);
  return (
    <div className="space-y-4">
      <ResultsContext.Provider value>
        <ui.Reveal v={v} />
        {/* Levels 2 to 4 already list everyone's money in the reveal. */}
        <SummaryBlock v={v} showMoney={![2, 3, 4].includes(v.levelIndex)} />
        {poll && (online && done ? <LockedInPanel v={v} /> : <ui.Decide v={{ ...v, phase: next }} />)}
      </ResultsContext.Provider>
      {!poll && (
        <PrimaryBar>
          <ReadyButton v={v} label={t('app.continue')} onClick={() => act()} />
        </PrimaryBar>
      )}
    </div>
  );
}

function Center({ v, onReply }: { v: ViewState; onReply: () => void }) {
  const ui = UI[v.levelIndex];
  const k = v.phase.kind;
  const next = v.queue[v.phaseIdx + 1];
  if (k === 'TALK' || k === 'DECIDE') return <DecisionScreen v={v} onReply={onReply} />;
  if (k === 'REVEAL') {
    const merged = next?.kind === 'ROUND_SUMMARY' || (next?.kind === 'DECIDE' && next.step === 'POLL');
    return merged ? <ResultsScreen v={v} /> : <ui.Reveal v={v} />;
  }
  if (k === 'ROUND_SUMMARY')
    return (
      <>
        <SummaryBlock v={v} />
        <ContinueBar />
      </>
    );
  return null;
}

function Table({ v }: { v: ViewState }) {
  const go = useStore((s) => s.go);
  const online = useOnline();
  const leaveOnline = useStore((s) => s.leaveOnline);
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<null | 'chat' | 'reply'>(null);
  const ui = UI[v.levelIndex];
  const canTalk = v.phase.kind === 'TALK';
  const announce = `${t(`phase.${v.phase.kind}`)}. ${v.phase.kind === 'REVEAL' ? headlineText(currentRecord(v), v) : ''}`;
  return (
    <>
      <TopBar v={v} onMenu={() => setMenu(true)} onChat={() => setSheet('chat')} />
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
      <main className="mx-auto grid max-w-page grid-cols-1 gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-4 lg:py-4">
        <div className="min-w-0 space-y-3">
          <PlayerStrip v={v} />
          <div key={v.phaseIdx}>
            <Center v={v} onReply={() => setSheet('reply')} />
          </div>
          <div className="lg:hidden">
            <Collapsible title={t('table.info')}>
              <ui.Info v={v} />
            </Collapsible>
          </div>
        </div>
        <aside className="hidden space-y-4 lg:block">
          <FormCard form={t('table.info')}>
            <ui.Info v={v} />
          </FormCard>
          <FormCard form={t('table.transcript')}>
            <div className="max-h-[50vh] overflow-y-auto pe-1">
              <ChatFeed v={v} />
            </div>
            {canTalk && (
              <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setSheet('reply')}>
                {t('flow.reply')}
              </button>
            )}
          </FormCard>
        </aside>
      </main>
      {sheet && (
        <Sheet title={t('table.transcript')} closeLabel={sheet === 'reply' ? t('flow.sheetDone') : t('app.back')} onClose={() => setSheet(null)}>
          <ChatFeed v={v} />
          {canTalk && (sheet === 'reply' || sheet === 'chat') && <MessageComposer v={v} />}
        </Sheet>
      )}
      {menu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label={t('table.menu')}>
          <div className="form-card w-full max-w-sm p-4">
            <p className="mb-4 text-sm">{online ? t('room.leaveConfirm') : t('table.quitConfirm')}</p>
            <div className="flex flex-col gap-2">
              <button type="button" className="btn-primary" autoFocus onClick={() => setMenu(false)}>
                {t('table.resume')}
              </button>
              <button type="button" className="btn-ghost" onClick={() => go('archives')}>
                {t('app.archives')}
              </button>
              <button type="button" className="btn-ghost" onClick={() => (online ? leaveOnline() : go('title'))}>
                {online ? t('room.leaveGame') : t('table.quit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Built only from answers that never affected the score (D-42): fair-tax answers, Bonus Pot, luck guesses.
 * It describes what you said; it does not diagnose why your fair-tax answer moved (D-73).
 */
function ideology(v: ViewState) {
  const d2 = v.levelResults[2] as L2Debrief | undefined;
  const d5 = v.levelResults[5] as L5Debrief | undefined;
  const ideal = d2?.bonus?.classification?.[0] ?? 'none';
  const lines: string[] = [];
  if (d5?.fair1?.[v.viewer] !== undefined && d5.fair2?.[v.viewer] !== undefined)
    lines.push(t('run.fairLine', { f1: `${Math.round(d5.fair1[v.viewer] * 100)}%`, f2: `${Math.round(d5.fair2[v.viewer] * 100)}%` }));
  if (d2?.bonus?.classification?.length) lines.push(t('run.bonusLine', { ideal: t(`run.l2.${ideal}`) }));
  if (d2?.polls?.length) {
    const belief = Math.round((d2.polls.reduce((x, p) => x + p.answer, 0) / d2.polls.length) * 100);
    const truth = Math.round((d2.polls.reduce((x, p) => x + p.truth, 0) / d2.polls.length) * 100);
    lines.push(t('run.luckLine', { belief, truth }));
  }
  return { lines, label: t(`run.labels.${ideal}`) };
}

function RunDebrief({ v }: { v: ViewState }) {
  const { go, game, replay, online, leaveOnline } = useStore();
  // V10 (D-231): the score is your own money, added up over the levels. No secret cards, no guesses.
  const money = (id: string) => v.scores[id]?.byLevel?.reduce((a, b) => a + b, 0) ?? 0;
  const ranked = v.players.slice().sort((a, b) => money(b.id) - money(a.id));
  const ide = ideology(v);
  const download = () => {
    if (!game) return;
    const blob = new Blob([JSON.stringify(gameRecord(game), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `the-veil-${game.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="h-display text-3xl">{t('run.title')}</h1>
        <Stamp>{t('run.stamp')}</Stamp>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FormCard form={t('run.ranking')}>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('run.colCitizen')}</th>
                  <th className="text-end">{t('run.colTotal')}</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((p, i) => (
                  <tr key={p.id} className={p.id === v.viewer ? 'font-semibold' : ''}>
                    <td className="num">{i + 1}</td>
                    <td>{nameOf(v, p.id)}</td>
                    <td className="num text-end">{coins(money(p.id))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-soft">{t('run.pointsNote')}</p>
        </FormCard>
        <FormCard form={t('run.ideology')}>
          <p className="text-lg leading-snug">{ide.lines[0]}</p>
          {ide.lines.slice(1).map((l) => (
            <p key={l} className="mt-2 text-sm">
              {l}
            </p>
          ))}
          <p className="mt-2 text-xs text-soft">{t('run.ideologyNote')}</p>
          <p className="h-display mt-4 text-2xl">{t('run.filed', { label: ide.label })}</p>
        </FormCard>
        <FormCard form={t('run.trust')}>
          <ul className="space-y-1 text-sm">
            {v.players.map((p) => {
              const r = v.reliability?.[p.id] ?? { made: 0, kept: 0 };
              return (
                <li key={p.id} className="flex justify-between">
                  <span>{nameOf(v, p.id)}</span>
                  <span className="num">
                    {pct((r.kept + 1) / (r.made + 2))} ({r.kept}/{r.made})
                  </span>
                </li>
              );
            })}
          </ul>
        </FormCard>
      </div>
      {/* Online, the game code stays blank until every card is public (D-65). */}
      {v.seed && (
        <p className="label mt-6" data-seed>
          {t('run.seed', { seed: v.seed })}
        </p>
      )}
      <div className="sticky bottom-0 -mx-4 mt-4 flex flex-wrap justify-end gap-2 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
        {!online && (
          <>
            <button type="button" className="btn-ghost" onClick={download}>
              {t('run.download')}
            </button>
            <button type="button" className="btn-ghost" onClick={() => replay(true)}>
              {t('debrief.replaySame')}
            </button>
          </>
        )}
        <button type="button" className="btn-primary" onClick={() => (online ? leaveOnline() : go('title'))}>
          {t('debrief.menu')}
        </button>
      </div>
    </Page>
  );
}

export function GameScreen() {
  const v = useView();
  const off = useMotionOff();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: off ? 'auto' : 'smooth' });
  }, [v?.phaseIdx, v?.levelIndex, v?.phase.kind, off]);
  if (!v) return null;
  // Play mode has its own screens on the same engine view (Play spec 7).
  if (v.play) return <PlayGameScreen />;
  const k = v.phase.kind;
  if (k === 'INTRO') return <LevelIntro v={v} />;
  if (k === 'LEVEL_DEBRIEF' || (k === 'END' && v.mode === 'SINGLE_LEVEL')) {
    const D = UI[v.levelIndex].Debrief;
    return <D v={v} />;
  }
  if (k === 'RUN_DEBRIEF' || k === 'END') return <RunDebrief v={v} />;
  return <Table v={v} />;
}
