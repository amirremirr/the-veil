// V11 "Read the table" (D-242 to D-246): the optional prediction, the summary's facts, the hidden reason and the
// turning point. None of them may change a bank, a bot decision or a random draw.
import { describe, expect, it } from 'vitest';
import { reduce, visibleState, waitingOn, HUMAN_ID } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { act, screenKind } from '../../src/shared/flow';
import { PREDICTION, predictionOptions } from '../../src/engine/play/table';
import type { GameState, SetupConfig } from '../../src/engine/types';

const cfg = (seed: string, level: number, extra: Partial<SetupConfig> = {}): SetupConfig => ({ mode: 'EPISODE', level: level as SetupConfig['level'], ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, botSamples: 30, ...extra });

/** One human episode through the screen flow, deciding with the bot code; `guess` wraps the first decision it can. */
function play(seed: string, level: number, guess: ((g: GameState) => string | null) | null, extra: Partial<SetupConfig> = {}): GameState {
  let g = reduce(null as unknown as GameState, { type: 'START_RUN', config: cfg(seed, level, extra) });
  g = act(g, HUMAN_ID);
  for (let i = 0; i < 600 && g.phase.kind !== 'END' && g.phase.kind !== 'LEVEL_DEBRIEF'; i++) {
    const k = screenKind(g);
    if (k === 'predecision') {
      const peek = reduce(g, { type: 'ADVANCE' });
      g = act(g, HUMAN_ID, peek.phase.kind === 'DECIDE' && waitingOn(peek).includes(HUMAN_ID) ? autoDecision(peek, HUMAN_ID) : undefined);
    } else if (k === 'decision') {
      const d = autoDecision(g, HUMAN_ID);
      const pick = guess && g.phase.step === PREDICTION[level].step ? guess(g) : null;
      g = act(g, HUMAN_ID, pick ? { __guess: pick, d } : d);
    } else g = act(g, HUMAN_ID);
  }
  return g;
}

const ids = (g: GameState) => g.players.map((p) => p.id);

describe('V11 predictions (D-242)', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`Episode ${level}: one prediction, stored, marked at the end, and it changes nothing else`, () => {
      const seed = `pred-${level}`;
      const plain = play(seed, level, null);
      const withGuess = play(seed, level, (g) => predictionOptions(level, ids(g), HUMAN_ID)[0]);
      expect(plain.phase.kind).toBe('LEVEL_DEBRIEF');
      // Same banks, same random streams, same messages: the guess pays nothing and moves nothing.
      expect(withGuess.play!.banks).toEqual(plain.play!.banks);
      expect(withGuess.rng).toEqual(plain.rng);
      expect(withGuess.messages.length).toBe(plain.messages.length);
      const preds = withGuess.play!.predictions ?? [];
      expect(preds.length).toBe(1);
      expect(preds[0].q).toBe(PREDICTION[level].q);
      expect(typeof preds[0].right).toBe('boolean');
      expect(plain.play!.predictions ?? []).toEqual([]);
      // The viewer sees their own prediction.
      expect(visibleState(withGuess, HUMAN_ID).play!.predictions).toHaveLength(1);
    });
  }
  it('a second guess, a guess on another screen and an answer outside the options are ignored', () => {
    const g = play('pred-x', 3, (s) => (s.round === 1 ? 'NOT_A_PLAYER' : predictionOptions(3, ids(s), HUMAN_ID)[0]));
    expect(g.play!.predictions ?? []).toEqual([]);
  });
  it('another viewer never sees your prediction before the episode marks it (then everyone does, D-258)', () => {
    const g = play('pred-y', 2, (s) => ids(s)[1]);
    // Marked at the end: shown to everyone, with the outcome (V14, D-258: rooms show every player's guess).
    const seen = visibleState(g, g.players[1].id).play!.predictions!;
    expect(seen.map((x) => x.pid)).toEqual([HUMAN_ID]);
    expect(seen[0].right).not.toBeUndefined();
    expect(typeof seen[0].truth).toBe('string');
    // Before it is marked: only your own.
    const open = structuredClone(g);
    for (const x of open.play!.predictions!) {
      delete x.right;
      delete x.truth;
    }
    expect(visibleState(open, g.players[1].id).play!.predictions).toEqual([]);
    expect(visibleState(open, HUMAN_ID).play!.predictions).toHaveLength(1);
  });
});

describe('V11 summary facts (D-243, D-244)', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`Episode ${level}: knew, said, did for every player, what happened, and a hidden reason about someone else`, () => {
      for (const seed of [`tab-${level}-a`, `tab-${level}-b`]) {
        const g = play(seed, level, null);
        const r = visibleState(g, HUMAN_ID).levelResults[level as 1] as { table?: { rows: Record<string, { knew: { k: string }; said: { k: string }; did: { k: string } }>; happened: { k: string } }; hidden?: { k: string; x?: Record<string, unknown> } | null };
        expect(r.table).toBeTruthy();
        expect(Object.keys(r.table!.rows).sort()).toEqual(ids(g).slice().sort());
        expect(r.table!.happened.k).not.toBe('none');
        // A hidden reason never names only the viewer (they could see their own cards).
        if (r.hidden?.x && 'name' in r.hidden.x) expect(r.hidden.x.name === HUMAN_ID && !('other' in r.hidden.x) && !('donor' in r.hidden.x) && !('to' in r.hidden.x)).toBe(false);
        // Said cells flag a lie exactly when the claim log has one.
        for (const id of ids(g)) {
          const said = r.table!.rows[id].said as { k: string; lie?: boolean };
          const lied = g.play!.claimLog.some((c) => c.level === level && c.pid === id && c.lied);
          if (said.k !== 'none') expect(!!said.lie).toBe(lied);
        }
      }
    });
  }
  it('Episode 2: "the richest player worked the fewest hours" appears only when it is true', () => {
    for (let k = 0; k < 6; k++) {
      const g = play(`rich-${k}`, 2, null);
      const r = visibleState(g, HUMAN_ID).levelResults[2] as { hidden?: { k: string } | null };
      if (r.hidden?.k !== 'l2.richLazy') continue;
      const st = g.levelState as { rounds: Array<{ effort: Record<string, number> }> };
      const hours = Object.fromEntries(ids(g).map((id) => [id, st.rounds.reduce((a, x) => a + x.effort[id], 0)]));
      const gain = Object.fromEntries(ids(g).map((id) => [id, g.play!.banks[id] - g.play!.episodeStart[2]![id]]));
      const rich = ids(g).sort((a, b) => gain[b] - gain[a])[0];
      expect(Math.min(...Object.values(hours))).toBe(hours[rich]);
    }
  });
});

describe('V11 turning point (D-245)', () => {
  it('is shown only when one change of yours changes who finished first or the policy, and says what changed', () => {
    let shown = 0;
    for (const level of [1, 3, 4]) {
      for (const seed of ['tp-a', 'tp-b', 'tp-c']) {
        const g = play(`${seed}-${level}`, level, null);
        const r = visibleState(g, HUMAN_ID).levelResults[level as 1] as { turningPoint?: { first: string[]; firstBefore: string[]; policy: string | null; policyBefore: string } | null };
        expect('turningPoint' in r).toBe(true);
        const tp = r.turningPoint;
        if (!tp) continue;
        shown++;
        const sameFirst = tp.first.length === tp.firstBefore.length && tp.first.every((x) => tp.firstBefore.includes(x));
        expect(!sameFirst || (tp.policy !== null && tp.policy !== tp.policyBefore)).toBe(true);
      }
    }
    expect(shown).toBeGreaterThan(0);
  });
});
