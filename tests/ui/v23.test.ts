// V23 (D-307): the reactive finale's flags and E5-1, one ballot per change against the rules as they stand.
// T-a: with every flag off the finale is the base engine's (main c9436d2), action for action and state for state.
// T-b: with ballots on, a human's vote on change k is cast after change k-1 has landed, and the ballot's "you"
// number is the preview against the rules at that moment.
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn, HUMAN_ID } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { L5 } from '../../src/engine/params';
import { PLAY } from '../../src/engine/play/params';
import type { GameState, ViewState } from '../../src/engine/types';
import { reactive5, type P5State } from '../../src/engine/play/ep5';
import { ruleEffect } from '../../src/ui/play/preview5';
import { CASES, fingerprint } from '../../sim/v23-record';
import base from '../fixtures/v23-flagoff.json';

export const BALLOTS = { reactive: true, ballots: true, offers: false, calls: false };

describe('V23 T-a: every flag off is the base engine', () => {
  it('the flags default to off', () => {
    expect(PLAY.L5.REACTIVE).toBe(false);
    expect(PLAY.L5.REACTIVE_BALLOTS).toBe(false);
    expect(PLAY.L5.REACTIVE_OFFERS).toBe(false);
    expect(PLAY.L5.REACTIVE_CALLS).toBe(false);
    expect(reactive5({ config: {} as GameState['config'] })).toEqual({ ballots: false, offers: false, calls: false });
  });
  it('sub-flags count only with the master flag, and offers and calls only with ballots', () => {
    const r = (f: object) => reactive5({ config: { finale5: f } as GameState['config'] });
    expect(r({ reactive: false, ballots: true, offers: true, calls: true })).toEqual({ ballots: false, offers: false, calls: false });
    expect(r({ reactive: true, ballots: false, offers: true, calls: true })).toEqual({ ballots: false, offers: false, calls: false });
    expect(r({ reactive: true, ballots: true, offers: false, calls: true })).toEqual({ ballots: true, offers: false, calls: true });
  });
  for (const c of CASES)
    it(`${c.name}: the same states after every action as main (2, 3 and 4 seats; bots and a human)`, () => {
      expect(fingerprint(c.mode, c.n, c.human, c.seed)).toEqual((base as Record<string, unknown>)[c.name]);
    });
  it('with ballots on, an all-bot finale is still the same as main (only a human path changes)', () => {
    for (const c of CASES.filter((x) => !x.human)) expect(fingerprint(c.mode, c.n, c.human, c.seed, { finale5: BALLOTS })).toEqual((base as Record<string, unknown>)[c.name]);
  });
});

type Seen = { step: string; v: ViewState; amended: number; current: { t: number; F: number } };

/** A single finale with ballots on; the human proposes a change and votes by the timeout rule. */
function finale(seed: string, n: number, extra: object = { finale5: BALLOTS }): { s: GameState; seen: Seen[] } {
  const s = createInitialState({ mode: 'EPISODE', level: 5, ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed, skipCounterfactual: true, ...extra } as Parameters<typeof createInitialState>[0]);
  const seen: Seen[] = [];
  for (let guard = 0; guard < 5000 && s.phase.kind !== 'END' && s.phase.kind !== 'LEVEL_DEBRIEF'; guard++) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      const l = s.levelState as P5State;
      seen.push({ step: s.phase.step!, v: visibleState(s, HUMAN_ID), amended: l.amendments.length, current: { ...l.current! } });
      let d = autoDecision(s, HUMAN_ID);
      if (s.phase.step === 'FAIR_2') d = { proposal: { t: L5.TAX_OPTIONS.find((x) => Math.abs(x - l.current!.t) > 1e-9)!, F: l.current!.F } };
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused ${s.phase.step}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
  }
  return { s, seen };
}

describe('V23 T-b: one ballot per change, against the rules as they stand', () => {
  for (const n of [2, 3, 4])
    it(`${n} seats: the vote on change k comes after change k-1 has landed, and "you" is the preview against the rules now`, () => {
      let ballots = 0;
      for (const seed of ['v23-a', 'v23-b', 'v23-c', 'v23-d']) {
        const { s, seen } = finale(seed, n);
        const l = s.levelState as P5State;
        expect(seen.map((x) => x.step)).not.toContain('VOTES');
        for (const x of seen.filter((y) => y.step.startsWith('AMEND_'))) {
          ballots++;
          const k = Number(x.step.slice(6));
          // Every earlier change has landed and is public on the screen, votes included.
          expect(x.amended).toBe(k);
          const lv = x.v.levelView as { amendments: Array<{ proposer: string; votes: Record<string, boolean> }>; current: { t: number; F: number } };
          expect(lv.amendments.length).toBe(k);
          for (let j = 0; j < k; j++) expect(lv.amendments[j].votes).toEqual(l.amendments[j].votes);
          expect(lv.current).toEqual(x.current);
          // The ballot's number: the preview against the rules at that moment (not the starting rules).
          const prop = l.lobby![l.order[k]].proposal!;
          const e = ruleEffect(x.v, x.current, prop)!;
          expect(e).not.toBeNull();
          // The screen reads the rules from the view (BallotScreen: ruleEffect(v, lv.current, proposal)).
          expect(ruleEffect(x.v, lv.current, prop)!.me).toBeCloseTo(e.me, 9);
          // The vote counted is the one cast on this ballot.
          expect(l.amendments[k].votes[HUMAN_ID]).toBe(typeof l.hdec![HUMAN_ID][x.step] === 'boolean' ? l.hdec![HUMAN_ID][x.step] : (l.hdec![HUMAN_ID][x.step] as { vote: boolean }).vote);
          expect(l.amendments[k].statusQuo).toEqual(x.current);
        }
      }
      expect(ballots).toBeGreaterThan(0);
    });
  it('a human call is refused while the calls flag is off', () => {
    const { s } = finale('v23-a', 4);
    expect((s.play!.calls ?? []).filter((c) => c.level === 5 && c.caller === HUMAN_ID)).toEqual([]);
  });
});

describe('V23: the near-miss replay reads the ballots', () => {
  it('the replay with nobody changed ends with the real banks (ballots on, 3 and 4 seats)', async () => {
    const { baselineBanks } = await import('../../src/engine/play/nearMiss');
    for (const n of [3, 4]) {
      const { s } = finale('v23-nm', n);
      expect(s.phase.kind).toBe('LEVEL_DEBRIEF');
      expect(baselineBanks(s)).toEqual(s.play!.banks);
    }
  });
});
