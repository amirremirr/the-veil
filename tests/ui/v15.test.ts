// V15 (D-266): the finale's line on paid votes, from what the game records (your payment, the votes on your change).
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn, HUMAN_ID } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { L5 } from '../../src/engine/params';
import type { GameState } from '../../src/engine/types';
import type { P5State } from '../../src/engine/play/ep5';
import { paidVotes5 } from '../../src/ui/play/Episode5';
import { shortName } from '../../src/ui/game';

function finale(seed: string, pay: boolean): GameState {
  const s = createInitialState({ mode: 'EPISODE', level: 5, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, botSamples: 30, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  for (let guard = 0; guard < 5000 && s.phase.kind !== 'LEVEL_DEBRIEF' && s.phase.kind !== 'END'; guard++) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      let d = autoDecision(s, HUMAN_ID);
      if (s.phase.step === 'FAIR_2') {
        const cur = (s.levelState as P5State).current!;
        const proposal = { t: L5.TAX_OPTIONS.find((x) => Math.abs(x - cur.t) > 1e-9)!, F: cur.F };
        d = { proposal };
      }
      // V22 (D-305): the payment is its own step, after every proposal.
      if (s.phase.step === 'LOBBY') d = pay ? { donateTo: s.players.find((p) => !p.isHuman)!.id, amount: 1 } : { donateTo: null, amount: 0 };
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused ${s.phase.step}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
  }
  return s;
}

describe('V15 paid votes line in the finale (D-266)', () => {
  it('names whom you paid and how they voted on your change, as the game recorded it', () => {
    for (const seed of ['v15-paid-1', 'v15-paid-2', 'v15-paid-3']) {
      const s = finale(seed, true);
      const l = s.levelState as P5State;
      const to = l.lobby![HUMAN_ID].donateTo!;
      const a = l.amendments.find((x) => x.proposer === HUMAN_ID)!;
      const v = visibleState(s, HUMAN_ID);
      const line = paidVotes5(v);
      const name = shortName(v, to);
      expect(line).toContain(name);
      if (a.withdrawn) expect(line).toMatch(/no vote/);
      else expect(line).toMatch(a.votes[to] ? /They voted yes\.$/ : /They voted no\.$/);
    }
  });
  it('says nothing when you paid nobody', () => {
    expect(paidVotes5(visibleState(finale('v15-paid-1', false), HUMAN_ID))).toBeNull();
  });
});
