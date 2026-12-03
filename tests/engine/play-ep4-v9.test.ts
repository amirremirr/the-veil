// V9 (D-235, D-236): a bad hire costs the table, and the policy name. Bots only.
import { describe, expect, it } from 'vitest';
import { createInitialState, step } from '../../src/engine/engine';
import { PLAY } from '../../src/engine/play/params';
import { L4 } from '../../src/engine/params';
import { pay4, p4Params, type P4Round, type P4State } from '../../src/engine/play/ep4';
import en from '../../src/ui/copy/en.json';
import type { GameState } from '../../src/engine/types';

const finish = (seed: string, n: 2 | 3 | 4 = 4): GameState => {
  const s = createInitialState({ mode: 'EPISODE', level: 4, ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed, allBots: true } as Parameters<typeof createInitialState>[0]);
  let g = 0;
  while (s.phase.kind !== 'END' && g++ < 5000) step(s, { type: 'ADVANCE' });
  return s;
};

describe('Episode 4 V9: a bad hire costs something', () => {
  it('the mistake cost is the complex job\'s extra pay, and the judge-pay identity still holds', () => {
    expect(PLAY.L4.MISTAKE_COST).toBe(L4.WAGE_GREEDY - L4.WAGE_SIMPLE);
    expect(PLAY.L4.JUDGE_LOSS / (PLAY.L4.JUDGE_GAIN + PLAY.L4.JUDGE_LOSS)).toBeCloseTo(L4.THRESHOLD, 12);
    expect(PLAY.L4.UNTRAINED_SHARE).toBe(1);
  });

  it('each untrained complex hire charges every player an equal share of MISTAKE_COST', () => {
    let seen = 0;
    for (let k = 0; k < 40 && seen < 5; k++) {
      const s = finish(`v9-mistake-${k}`);
      for (const r of (s.levelState as { rounds: P4Round[] }).rounds) {
        expect(r.mistake ?? 0).toBeCloseTo((r.bad.length * PLAY.L4.MISTAKE_COST) / s.players.length, 9);
        if (r.bad.length) seen++;
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('with the default share, an untrained complex hire is paid like a trained one', () => {
    const s = finish('v9-pay');
    const P = p4Params(s, false);
    expect(pay4('COMPLEX', false, 'A', P, false)).toBe(pay4('COMPLEX', false, 'A', P, true));
  });

  it('policy C is called "A Job for Each Group"', () => {
    expect(en.levels['4'].policies.C.name).toBe('A Job for Each Group');
    expect(JSON.stringify(en)).not.toMatch(/fixed share/i);
  });
});

describe('Episode 4 V9.1 (D-239): A Job for Each Group adds only a worker who passed the test', () => {
  it('every quota pick passed; a group with no complex hire gets a pick exactly when someone in it passed', () => {
    let picks = 0;
    let none = 0;
    for (let k = 0; k < 30; k++) {
      const s = createInitialState({ mode: 'EPISODE', level: 4, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: `v91-quota-${k}`, allBots: true } as Parameters<typeof createInitialState>[0]);
      let forced = false;
      let g = 0;
      while (s.phase.kind !== 'END' && g++ < 5000) {
        step(s, { type: 'ADVANCE' });
        const l = s.levelState as P4State;
        if (!forced && l.policyVotes) {
          l.policy = 'C';
          forced = true;
        }
      }
      const l = s.levelState as P4State;
      for (const r of l.rounds.filter((x) => x.policy === 'C')) {
        for (const p of r.quotaPicks) expect(r.pass[p]).toBe(true);
        for (const grp of ['CIRCLE', 'SQUARE'] as const) {
          const ws = r.workers.filter((w) => l.groups[w] === grp);
          if (!ws.length || ws.some((w) => r.chosen[w] === 'COMPLEX')) continue;
          const added = ws.some((w) => r.quotaPicks.includes(w));
          expect(added).toBe(ws.some((w) => r.pass[w]));
          added ? picks++ : none++;
        }
      }
    }
    expect(picks).toBeGreaterThan(0);
    expect(none).toBeGreaterThan(0);
  });

  it('the Play description of C says the person must pass the test', () => {
    expect(en.play.l4.policy.long.C).toMatch(/passed the test/);
  });
});
