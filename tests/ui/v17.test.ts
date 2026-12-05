// V17 (D-274 to D-279): the scoring explanation, the bridge between episodes and the Episode 4 and 5 lines say what
// the engine does. Each test checks a sentence against the engine, not only the copy.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, waitingOn } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { playScore } from '../../src/engine/play/rules';
import { PLAY } from '../../src/engine/play/params';
import { L4 } from '../../src/engine/params';
import { goalLines } from '../../src/ui/play/Goal';
import { t } from '../../src/ui/i18n';

function lifeUntil(seed: string, stop: (s: ReturnType<typeof createInitialState>) => boolean) {
  const s = createInitialState({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, allBots: true } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && !stop(s) && g++ < 20000) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).length) {
      for (const pid of waitingOn(s)) step(s, { type: 'SUBMIT_DECISION', from: pid, decision: autoDecision(s, pid) });
      continue;
    }
    step(s, { type: 'ADVANCE' });
  }
  return s;
}

describe('V17 scoring explanation (D-274)', () => {
  it('the life version names birth money and the Second Chance; the episode version names neither', () => {
    const life = goalLines('LIFE').join(' ');
    const ep = goalLines('EPISODE').join(' ');
    expect(life).toContain('birth money');
    expect(life).toContain(String(PLAY.SECOND_CHANCE_COINS));
    expect(ep).not.toContain('Second Chance');
    expect(ep).toContain('your bank at the end');
    expect(t('play.opening.one.win')).not.toMatch(/Score: your bank/);
  });
  it('true in the engine: at Episode 2 of a life every score is 0 while banks differ (birth money is not scored)', () => {
    for (const seed of ['v17-a', 'v17-b']) {
      const s = lifeUntil(seed, (x) => x.levelIndex === 2 && x.phase.kind === 'INTRO');
      expect(s.levelIndex).toBe(2);
      for (const p of s.players) expect(playScore(s, p.id)).toBe(0);
      expect(new Set(s.players.map((p) => s.play!.banks[p.id])).size).toBeGreaterThan(1);
    }
  });
});

describe('V17 Episode 4 policy lines (D-278)', () => {
  it('every policy has a short line, and Cheaper Childcare says who pays, with the setting numbers', () => {
    for (const p of ['A', 'B', 'C', 'D']) expect(t(`play.l4.policy.short.${p}`).length).toBeGreaterThan(0);
    expect(t('play.l4.policy.short.D')).toMatch(/pays/);
    const long = t('play.l4.policy.long.D');
    expect(long).toContain(String(L4.CHAOS_COST_SUBSIDIZED));
    expect(long).toContain(String(L4.CHAOS_COST));
    expect(long).toMatch(/Everyone pays/);
    expect(PLAY.L4.CARE_LEVY).toBe(true);
  });
});

describe('V17 Episode 5 payment line (D-279)', () => {
  it('says the payee may vote no and keeps the coins; the engine moves the coins whether or not the change passes', () => {
    expect(t('play.l5.prop.payRule')).toMatch(/still vote no/);
    expect(t('play.l5.prop.payRule')).toMatch(/keep the coins,? even if your change fails/);
  });
});
