// V10 (D-231): Study ("With the economics") has no missions. No secret values card screen, no card guesses,
// no talk about cards, and a player's score is their own money, as in Play. Bots keep their dealt values card
// as a hidden personality that drives their choices, and it is never shown.
import { describe, expect, it } from 'vitest';
import { reduce, visibleState, totalScore, HUMAN_ID } from '../../src/engine/engine';
import type { GameState } from '../../src/engine/types';
import { playFull } from './helpers';

const run = playFull({ studyV10: true, seed: 'no-missions' });
const end = run[run.length - 1];

describe('Study without missions (V10, D-231)', () => {
  it('never shows a values card screen or a guess screen', () => {
    for (const s of run) {
      expect(s.phase.kind).not.toBe('VALUES_REVEAL');
      expect(s.phase.kind).not.toBe('GUESS');
      for (const p of s.phaseQueue) expect(['VALUES_REVEAL', 'GUESS']).not.toContain(p.kind);
    }
    expect(end.phase.kind).toBe('END');
    expect(end.guesses).toBeUndefined();
  });

  it('scores each player by their own money, added over every round of every level', () => {
    for (const p of end.players) {
      const money = end.history.reduce((a, r) => a + r.W[p.id], 0);
      expect(totalScore(end, p.id)).toBeCloseTo(money, 6);
      expect(end.scores[p.id].guessBonus).toBe(0);
      for (const r of end.history) expect(r.S[p.id]).toBe(r.W[p.id]);
    }
  });

  it('bots keep a dealt values card as a hidden personality; the human is scored on own money', () => {
    expect(end.players.find((p) => p.id === HUMAN_ID)!.values).toBe('EGOIST');
    expect(end.players.filter((p) => !p.isHuman).every((p) => ['EGOIST', 'RAWLSIAN', 'UTILITARIAN', 'MERITOCRAT'].includes(p.values))).toBe(true);
  });

  it('no view ever shows a values card or the bots’ beliefs about cards', () => {
    for (const s of run.filter((_, i) => i % 25 === 0).concat([end])) {
      const v = visibleState(s, HUMAN_ID);
      for (const p of v.players) expect(p.values).toBeUndefined();
      expect(v.botBeliefs).toBeUndefined();
      expect(v.guesses).toBeUndefined();
    }
  });

  it('nobody talks about values cards: the human cannot, and bots do not', () => {
    const talk = run.find((s) => s.phase.kind === 'TALK' && (s.talkSent[HUMAN_ID] ?? 0) === 0) as GameState;
    expect(talk).toBeTruthy();
    expect(reduce(talk, { type: 'SEND_MESSAGE', from: HUMAN_ID, msg: { type: 'CLAIM_VALUES', card: 'RAWLSIAN' } })).toBe(talk);
    expect(reduce(talk, { type: 'SEND_MESSAGE', from: HUMAN_ID, msg: { type: 'ACCUSE', target: talk.players[1].id, card: 'EGOIST' } })).toBe(talk);
    expect(end.messages.some((m) => m.msg.type === 'CLAIM_VALUES' || m.msg.type === 'ACCUSE')).toBe(false);
    expect(end.messages.length).toBeGreaterThan(0);
  });
});
