// V23 T-a (D-307): a fingerprint of seeded finales, to compare the flag-off engine with the base (main c9436d2).
// Each case plays Episode 5 (2, 3 and 4 seats, a single episode, and two lives) with every seat a bot, or with seat 1
// a human decided by the timeout rule. After every action in the finale the state (without the rules version, the
// config and the log) is hashed into a chain. Prints JSON.  npx tsx sim/v23-record.ts > tests/fixtures/v23-flagoff.json
import { autoDecision } from '../src/engine/auto';
import { createInitialState, step, waitingOn } from '../src/engine/engine';
import { hashString } from '../src/engine/rng';
import type { Action, GameState } from '../src/engine/types';

export function fingerprint(mode: 'EPISODE' | 'LIFE', n: 2 | 3 | 4, human: boolean, seed: string, extra: Record<string, unknown> = {}): { chain: string; actions: number; banks: Record<string, number> } {
  const s: GameState = createInitialState({ mode, ...(mode === 'EPISODE' ? { level: 5 } : {}), ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed, ...(human ? {} : { allBots: true }), skipCounterfactual: true, ...extra } as Parameters<typeof createInitialState>[0]);
  let chain = 0;
  let actions = 0;
  const digest = () => {
    const { rules: _r, config: _c, log: _l, ...rest } = s;
    void _r;
    void _c;
    void _l;
    chain = hashString(`${chain}|${JSON.stringify(rest)}`);
  };
  for (let guard = 0; s.phase.kind !== 'END' && guard < 30000; guard++) {
    const w = s.phase.kind === 'DECIDE' ? waitingOn(s) : [];
    const a: Action = w.length ? { type: 'SUBMIT_DECISION', from: w[0], decision: autoDecision(s, w[0]) } : { type: 'ADVANCE' };
    if (!step(s, a)) throw new Error(`stuck ${s.phase.kind}:${s.phase.step}`);
    actions++;
    // A life: hash only once the finale starts (the earlier episodes are not under test, and this keeps it fast).
    if (mode === 'EPISODE' || s.levelIndex === 5) digest();
  }
  return { chain: chain.toString(16), actions, banks: Object.fromEntries(s.players.map((p) => [p.id, Math.round(s.play!.banks[p.id] * 1000) / 1000])) };
}

export const CASES: Array<{ name: string; mode: 'EPISODE' | 'LIFE'; n: 2 | 3 | 4; human: boolean; seed: string }> = [];
for (const n of [2, 3, 4] as const) for (const human of [false, true]) for (const k of [0, 1]) CASES.push({ name: `ep5-${n}-${human ? 'human' : 'bots'}-${k}`, mode: 'EPISODE', n, human, seed: `v23-ta-${k}` });
CASES.push({ name: 'life-4-human-0', mode: 'LIFE', n: 4, human: true, seed: 'v23-ta-life' });
CASES.push({ name: 'life-3-bots-0', mode: 'LIFE', n: 3, human: false, seed: 'v23-ta-life' });

if (process.argv[1]?.endsWith('v23-record.ts')) {
  const out: Record<string, unknown> = {};
  for (const c of CASES) out[c.name] = fingerprint(c.mode, c.n, c.human, c.seed);
  console.log(JSON.stringify(out, null, 1));
}
