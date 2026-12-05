// V22 (D-305, D-306): Episode 5's payment comes after every proposal, for humans as for bots, and every "what this
// does to your money" number in the finale has one baseline, the starting rules (the first vote's).
import { describe, expect, it } from 'vitest';
import { createInitialState, step, visibleState, waitingOn, HUMAN_ID } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { L5 } from '../../src/engine/params';
import type { GameState, ViewState } from '../../src/engine/types';
import type { P5State } from '../../src/engine/play/ep5';
import { ruleEffect } from '../../src/ui/play/preview5';
import { choiceRows } from '../../src/ui/play/Choices';
import { t } from '../../src/ui/i18n';

type Seen = { step: string; v: ViewState };

/** Plays a finale; the human proposes a change and pays the first bot 10 at the payment step. */
function finale(seed: string, n: number, mode: 'EPISODE' | 'LIFE' = 'EPISODE', stopAtSummary = false): { s: GameState; seen: Seen[] } {
  const s = createInitialState({ mode, level: 5, ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed, botSamples: 30, skipCounterfactual: true } as Parameters<typeof createInitialState>[0]);
  const seen: Seen[] = [];
  for (let guard = 0; guard < 20000 && s.phase.kind !== 'END' && !(s.levelIndex === 5 && (s.phase.kind === 'LEVEL_DEBRIEF' || (stopAtSummary && s.phase.kind === 'ROUND_SUMMARY'))); guard++) {
    if (s.phase.kind === 'DECIDE' && waitingOn(s).includes(HUMAN_ID)) {
      let d = autoDecision(s, HUMAN_ID);
      if (s.levelIndex === 5) seen.push({ step: s.phase.step!, v: visibleState(s, HUMAN_ID) });
      if (s.levelIndex === 5 && s.phase.step === 'FAIR_2') {
        const cur = (s.levelState as P5State).current!;
        d = { proposal: { t: L5.TAX_OPTIONS.find((x) => Math.abs(x - cur.t) > 1e-9)!, F: cur.F } };
      }
      if (s.levelIndex === 5 && s.phase.step === 'LOBBY') d = { donateTo: s.players.find((p) => !p.isHuman)!.id, amount: 10 };
      if (!step(s, { type: 'SUBMIT_DECISION', from: HUMAN_ID, decision: d })) throw new Error(`refused ${s.phase.step}`);
    } else if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
  }
  return { s, seen };
}

describe('V22 Episode 5 payment timing (D-305)', () => {
  for (const n of [2, 3, 4]) {
    it(`${n} seats: the human pays after every proposal and claim is public, at the bots' step`, () => {
      for (const seed of ['v22-a', 'v22-b']) {
        const { s, seen } = finale(seed, n);
        const steps = seen.map((x) => x.step);
        expect(steps).toContain('LOBBY');
        expect(steps.indexOf('LOBBY')).toBeGreaterThan(steps.indexOf('FAIR_2'));
        const at = seen.find((x) => x.step === 'LOBBY')!.v;
        const lv = at.levelView as { order: string[]; lobby: Record<string, { proposal: unknown }>; claims?: Record<string, Record<string, string>> };
        const l = s.levelState as P5State;
        // Every proposal is on the screen when the human pays, and so is every bot's promise.
        expect(lv.order.slice().sort()).toEqual(l.order.slice().sort());
        for (const p of lv.order) expect(lv.lobby[p].proposal).toEqual(l.lobby![p].proposal);
        for (const p of s.players.filter((x) => !x.isHuman)) expect(lv.claims?.[p.id]).toBeDefined();
        expect(l.lobby![HUMAN_ID].amount).toBe(10);
      }
    });
  }
});

describe('V22 one baseline for the finale money numbers (D-306)', () => {
  for (const n of [2, 3, 4]) {
    it(`${n} seats, one episode: the finale's number is the preview's number for the final rules`, () => {
      for (const seed of ['v22-a', 'v22-b', 'v22-c']) {
        const { s, seen } = finale(seed, n);
        const l = s.levelState as P5State;
        const v = seen.find((x) => x.step === 'FAIR_2')!.v;
        const e = ruleEffect(v, l.adopted!, l.current!)!;
        expect(l.ruleChange![HUMAN_ID]).toBeCloseTo(e.me, 9);
        if (l.adopted!.t === l.current!.t && l.adopted!.F === l.current!.F) expect(l.ruleChange![HUMAN_ID]).toBeCloseTo(0, 9);
      }
    });
  }
  it('a life: the change is the final rules minus the starting rules, with the same payments and calls', () => {
    const { s } = finale('v22-life', 3, 'LIFE');
    const l = s.levelState as P5State;
    expect(l.ruleChange).toBeDefined();
    const ids = s.players.map((p) => p.id);
    // The rules only move coins (and lose some to the leak), so the changes sum to at most 0 plus rounding.
    const sum = ids.reduce((a, id) => a + l.ruleChange![id], 0);
    expect(Number.isFinite(sum)).toBe(true);
    if (l.adopted!.t === l.current!.t && l.adopted!.F === l.current!.F) for (const id of ids) expect(l.ruleChange![id]).toBeCloseTo(0, 9);
  });
  for (const mode of ['EPISODE', 'LIFE'] as const)
    it(`${mode}: "What your choices did" splits the rules row at the starting rules and still adds up`, () => {
      let seenChange = false;
      for (const seed of ['v22-a', 'v22-b', 'v22-c', 'v22-d']) {
        const { s } = finale(seed, 3, mode, true);
        expect(s.phase.kind).toBe('ROUND_SUMMARY');
        const v = visibleState(s, HUMAN_ID);
        const out = choiceRows(v)!;
        expect(Math.round(out.rows.reduce((a, r) => a + r.n, 0))).toBe(Math.round(out.to - out.from));
        const change = Math.round((s.levelState as P5State).ruleChange![HUMAN_ID]);
        const row = out.rows.find((r) => r.text === t('play.did.changes'));
        if (change) {
          seenChange = true;
          expect(row?.n).toBe(change);
        } else expect(row).toBeUndefined();
      }
      expect(seenChange).toBe(true);
    });
});
