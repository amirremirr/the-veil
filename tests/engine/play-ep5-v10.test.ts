// V10 (D-233): the finale a human plays. The human sees no unpaid fair-tax question and makes no vote claim (bots
// still do both, so E5 is still measured). V22 (D-305): the payment is its own step (LOBBY), after every proposal and
// claim, as for bots. One VOTES step holds the human's vote on every change. At most 4 decisions.
import { describe, expect, it } from 'vitest';
import { reduce, waitingOn, HUMAN_ID } from '../../src/engine/engine';
import type { GameState } from '../../src/engine/types';
import type { P5State } from '../../src/engine/play/ep5';
import { settle } from '../../src/shared/flow';

function start(seed: string, mode: 'EPISODE' | 'LIFE' = 'EPISODE'): GameState {
  return settle(reduce(null as unknown as GameState, { type: 'START_RUN', config: { mode, level: 5, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed } as never }));
}

/** Plays the finale as a human: tax 30%/40, a proposal (10%, 25) paying the first bot 20, yes on every change. */
function playHuman(seed: string) {
  let s = start(seed);
  const steps: string[] = [];
  for (let g = 0; g < 500 && s.phase.kind !== 'END' && s.phase.kind !== 'LEVEL_DEBRIEF'; g++) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      const st = s.phase.step!;
      steps.push(st);
      const bot = s.players.find((p) => !p.isHuman)!.id;
      const order = (s.levelState as P5State).order;
      const d = st === 'VEIL' ? { t: 0.3, F: 40 } : st === 'FAIR_2' ? { proposal: { t: 0.1, F: 25 } } : st === 'LOBBY' ? { donateTo: bot, amount: 20 } : st === 'VOTES' ? { votes: Object.fromEntries(order.map((p) => [p, true])) } : null;
      const n = reduce(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d });
      expect(n, st).not.toBe(s);
      s = settle(n);
    } else s = settle(reduce(s, { type: 'ADVANCE' }));
  }
  return { s, steps };
}

describe('Episode 5 for a human (V10, D-233)', () => {
  for (const seed of ['f-1', 'f-2', 'f-3', 'f-4', 'f-5']) {
    it(`${seed}: the human decides only the tax vote, the proposal and the votes, and each counts`, () => {
      const { s, steps } = playHuman(seed);
      const l = s.levelState as P5State;
      expect(steps.length).toBeLessThanOrEqual(4);
      for (const st of steps) expect(['VEIL', 'FAIR_2', 'LOBBY', 'VOTES']).toContain(st);
      expect(steps.indexOf('LOBBY')).toBeGreaterThan(steps.indexOf('FAIR_2'));
      // No unpaid answers from the human; the bots still answer both questions.
      expect(l.fair1?.[HUMAN_ID]).toBeUndefined();
      expect(l.fair2?.[HUMAN_ID]).toBeUndefined();
      for (const p of s.players.filter((x) => !x.isHuman)) {
        expect(typeof l.fair1?.[p.id]).toBe('number');
        expect(typeof l.fair2?.[p.id]).toBe('number');
      }
      // No claims by the human.
      for (const prop of l.order) expect(l.claims?.[HUMAN_ID]?.[prop]).toBe('SILENT');
      // The payment was made after the proposals, and the votes were counted.
      expect(l.lobby![HUMAN_ID].proposal).toEqual({ t: 0.1, F: 25 });
      expect(l.lobby![HUMAN_ID].amount).toBe(20);
      for (const a of l.amendments.filter((x) => !x.withdrawn)) expect(a.votes[HUMAN_ID]).toBe(true);
    });
  }
  it('no payment without a real proposal', () => {
    let s = start('f-9');
    for (let g = 0; g < 200 && !(s.phase.kind === 'DECIDE' && s.phase.step === 'FAIR_2'); g++) {
      if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) s = settle(reduce(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: { t: 0.3, F: 40 } }));
      else s = settle(reduce(s, { type: 'ADVANCE' }));
    }
    const bot = s.players.find((p) => !p.isHuman)!.id;
    expect(reduce(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: { fair: 0.3, proposal: null } })).toBe(s);
    // V22 (D-305): a payment sent with the proposal is refused; without a proposal there is no payment step.
    expect(reduce(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: { proposal: { t: 0.1, F: 25 }, pay: { donateTo: bot, amount: 20 } } })).toBe(s);
    let n = settle(reduce(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: { proposal: null } }));
    for (let g = 0; g < 50 && !(n.phase.kind === 'DECIDE' && n.phase.step === 'VOTES'); g++) {
      expect(n.phase.kind === 'DECIDE' && n.phase.step === 'LOBBY' && waitingOn(n).includes(HUMAN_ID)).toBe(false);
      n = settle(reduce(n, { type: 'ADVANCE' }));
    }
    expect((n.levelState as P5State).lobby![HUMAN_ID].amount).toBe(0);
  });
});
