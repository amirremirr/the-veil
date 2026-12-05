// V21 (D-300 to D-302): the claims screen's numbers come from the call settings; the free guess is off in solo
// games; the end of a life lists your own episodes from the stored summary facts.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { PLAY } from '../../src/engine/play/params';
import { t } from '../../src/ui/i18n';
import { guessOpen, lifeRows } from '../../src/ui/play/Table';
import { episodeChanges } from '../../src/ui/play/LifeEnd';
import { claimsBeatKind } from '../../src/ui/play/ClaimsBeat';
import type { GameState, ViewState } from '../../src/engine/types';

function run(cfg: Record<string, unknown>, stop: (s: GameState) => boolean) {
  const s = createInitialState({ ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', allBots: true, skipCounterfactual: true, ...cfg } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && !stop(s) && g++ < 60000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).length) {
      for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
      continue;
    }
    step(s, { type: 'ADVANCE' });
  }
  return s;
}

describe('V21 claims screen (D-300)', () => {
  it('the call line uses the stake range and the payout ratio from the settings', () => {
    const stakes = PLAY.CALL_STAKES_ON ? Object.values(PLAY.CALL_STAKES) : [PLAY.CALL_STAKE];
    const line = t('play.claimsx.call');
    expect(line).toContain(`staking ${Math.min(...stakes)} to ${Math.max(...stakes)} coins`);
    expect(line).toContain(`${PLAY.CALL_PAYOUT / PLAY.CALL_STAKE} times the stake`);
    expect(t('play.claimsx.botsLate')).toContain(`Episode ${PLAY.CALL_BOTS_LIFE_FROM}`);
  });
  it('full before the first claim of a game, short in a life after Episode 1', () => {
    expect(claimsBeatKind({ mode: 'EPISODE', levelIndex: 3 })).toBe('full');
    expect(claimsBeatKind({ mode: 'LIFE', levelIndex: 1 })).toBe('full');
    for (const e of [2, 3, 4] as const) expect(claimsBeatKind({ mode: 'LIFE', levelIndex: e })).toBe('short');
    for (const e of [1, 2, 3, 4]) {
      expect(t(`play.claimsx.what.${e}`)).not.toMatch(/^play\./);
      expect(t(`play.claimsx.clue.${e}`)).not.toMatch(/^play\./);
    }
  });
});

describe('V21 free guess (D-301)', () => {
  it('is never open in a solo game', () => {
    const s = run({ seed: 'v21-g', mode: 'EPISODE', level: 1, allBots: false }, (x) => x.phase.kind === 'DECIDE');
    const human = s.players.find((p) => p.isHuman);
    expect(human).toBeTruthy();
    for (let i = 0; i < 40 && s.phase.kind !== 'END'; i++) {
      const v = visibleState(s, human!.id) as ViewState;
      expect(guessOpen(v)).toBe(false);
      if (s.phase.kind === 'DECIDE' && waitingOn(s).length) for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
      else step(s, { type: 'ADVANCE' });
    }
  });
});

describe('V21 your life (D-302)', () => {
  it('one row per episode, each with the summary facts and the bank change', () => {
    const s = run({ seed: 'v21-life', mode: 'LIFE' }, (x) => x.phase.kind === 'END');
    const pid = s.players[0].id;
    const v = visibleState(s, pid) as ViewState;
    const ch = episodeChanges(v)[pid];
    const rows = lifeRows(v, ch);
    expect(rows.map((r) => r.ep)).toEqual([1, 2, 3, 4, 5]);
    for (const r of rows) {
      for (const x of [r.knew, r.said, r.did, r.happened]) expect(x).not.toMatch(/play\.table/);
      expect(r.change).toBe(ch[r.ep]);
    }
    expect(rows.reduce((a, r) => a + r.change, 0)).toBe(Math.round(s.play!.banks[pid]) - PLAY.LIFE_STARTING_BANK);
  });
});
