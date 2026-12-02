// Gameplay audit (D-222 to D-229): regression tests for the Play-mode fixes. Bots only unless stated.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState } from '../../src/engine/engine';
import { PLAY } from '../../src/engine/play/params';
import { careSubsidy, pay4, p4Params, type P4Round } from '../../src/engine/play/ep4';
import { playLevel1 } from '../../src/engine/play/ep1';
import { mayGive } from '../../src/engine/play/rules';
import { receipts } from '../../src/ui/play/LifeEnd';
import type { GameState } from '../../src/engine/types';

const ep = (level: 1 | 2 | 3 | 4, seed: string, n: 2 | 3 | 4 = 4, bots = true): GameState =>
  createInitialState({ mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed, allBots: bots } as Parameters<typeof createInitialState>[0]);

const finish = (s: GameState) => {
  let g = 0;
  while (s.phase.kind !== 'END' && g++ < 5000) step(s, { type: 'ADVANCE' });
  return s;
};

describe('Episode 4: Cheaper Childcare is paid for by the table (D-225)', () => {
  it('the subsidy is a care worker\'s complex pay over the old rule, and only under policy D', () => {
    const s = ep(4, 'levy-unit');
    const P = p4Params(s);
    expect(careSubsidy('COMPLEX', true, 'D', P)).toBe(pay4('COMPLEX', true, 'D', P) - pay4('COMPLEX', true, 'A', P));
    expect(careSubsidy('COMPLEX', true, 'D', P)).toBeGreaterThan(0);
    for (const pol of ['A', 'B', 'C'] as const) expect(careSubsidy('COMPLEX', true, pol, P)).toBe(0);
    expect(careSubsidy('SIMPLE', true, 'D', P)).toBe(0);
    expect(careSubsidy('COMPLEX', false, 'D', P)).toBe(0);
  });

  it('under D every contestant pays an equal levy that sums to the subsidies paid; other policies have none', () => {
    let seenD = 0;
    for (let k = 0; k < 60 && seenD < 5; k++) {
      const s = finish(ep(4, `levy-${k}`));
      const l = s.levelState as { policy: string; care: Record<string, boolean>; rounds: P4Round[] };
      for (const r of l.rounds) {
        const levy = r.levy ?? 0;
        if (r.policy !== 'D') {
          expect(levy).toBe(0);
          continue;
        }
        const sub = r.subsidy ?? {};
        for (const w of r.workers) {
          if (!(l.care[w] && r.job[w] === 'COMPLEX')) expect(sub[w]).toBe(0);
          expect(sub[w]).toBeLessThanOrEqual(80 - 20);
          expect(sub[w]).toBeGreaterThanOrEqual(0);
        }
        const subsidy = Object.values(sub).reduce((a, x) => a + x, 0);
        expect(levy * s.players.length).toBeCloseTo(subsidy, 9);
        if (subsidy > 0) seenD++;
      }
    }
    expect(seenD).toBeGreaterThan(0);
  });
});

describe('Give is off for human players (D-227)', () => {
  it('a human seat\'s gift is dropped by the engine; bots may still give', () => {
    expect(PLAY.HUMAN_GIVE).toBe(false);
    const s = ep(1, 'give-human', 4, false);
    const me = s.players.find((p) => p.isHuman)!;
    const bot = s.players.find((p) => !p.isHuman)!;
    expect(mayGive(s, me.id)).toBe(false);
    expect(mayGive(s, bot.id)).toBe(true);
    const d = playLevel1.validate!(s, 'VOTE', me.id, { vote: 'P1', gift: { to: bot.id, amount: 10 }, call: null }) as { gift: unknown };
    expect(d.gift).toBeNull();
  });
});

describe('Receipts separate exposure from money (D-226)', () => {
  it('a lie is "exposed" only when a call caught it; an uncalled lie is "unchallenged", whatever the bank did', () => {
    let exposed = 0;
    let unchallenged = 0;
    for (let k = 0; k < 6; k++) {
      const s = createInitialState({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'HARD', seed: `rc-${k}`, allBots: true } as Parameters<typeof createInitialState>[0]);
      let g = 0;
      while (s.phase.kind !== 'RUN_DEBRIEF' && s.phase.kind !== 'END' && g++ < 20000) step(s, { type: 'ADVANCE' });
      // Add one caught call on the first lie, so both kinds appear.
      const lie = s.messages.find((m) => m.msg.type === 'CLAIM' && m.kept === false);
      if (lie) (s.play!.calls ??= []).push({ level: lie.level, round: lie.round, caller: s.players.find((p) => p.id !== lie.from)!.id, target: lie.from, lie: true });
      const v = visibleState(s, s.players[0].id);
      for (const r of receipts(v)) {
        expect(['unchallenged', 'exposed', 'betrayal', 'call']).toContain(r.kind);
        expect(r.text).not.toMatch(/paid/i);
        if (r.kind === 'exposed') {
          exposed++;
          expect((v.play!.calls ?? []).some((c) => c.target === r.pid && c.level === r.level && c.lie)).toBe(true);
        }
        if (r.kind === 'unchallenged') unchallenged++;
      }
    }
    expect(exposed).toBeGreaterThan(0);
    expect(unchallenged).toBeGreaterThan(0);
  });
});
