// V12 (D-247, D-248): bots call by personality, from their own seat's information; confidence stakes.
import { afterEach, describe, expect, it } from 'vitest';
import { PLAY } from '../../src/engine/play/params';
import { botCall, callRule, parseCall, settleCalls, stakeOf, validCall } from '../../src/engine/play/calls';
import { createInitialState, step } from '../../src/engine/engine';
import type { GameState, LevelId } from '../../src/engine/types';

function start(level: LevelId, seed: string, mode: 'EPISODE' | 'LIFE' = 'EPISODE'): GameState {
  return createInitialState({ mode, ...(mode === 'EPISODE' ? { level } : {}), ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed, allBots: true } as Parameters<typeof createInitialState>[0]);
}
function run(s: GameState, until: (s: GameState) => boolean = (x) => x.phase.kind === 'END'): GameState {
  let g = 0;
  while (!until(s) && s.phase.kind !== 'END' && g++ < 40000) step(s, { type: 'ADVANCE' });
  return s;
}
/** A table with one bot of each personality. */
function withKeys(s: GameState): Record<string, string> {
  return Object.fromEntries(s.players.map((p) => [p.botProfile!.key, p.id]));
}

const saved = { stakes: PLAY.CALL_STAKES_ON };
afterEach(() => {
  (PLAY as { CALL_STAKES_ON: boolean }).CALL_STAKES_ON = saved.stakes;
});

describe('V12 bot call rules (D-247)', () => {
  it('bots call each other (calls are rare where claims are hard to check), and the call money still nets to zero', () => {
    for (const level of [1, 2, 3, 4, 5] as LevelId[]) {
      let calls = 0;
      for (let k = 0; k < 12; k++) {
        const s = run(start(level, `v12-${level}-${k}`));
        calls += s.play!.calls?.length ?? 0;
        for (const h of s.play!.bankHistory) {
          const sum = Object.values(h.ledger ?? {}).reduce((a, ls) => a + (ls.find((x) => x.k === 'call')?.n ?? 0), 0);
          expect(sum).toBeCloseTo(0, 9);
        }
      }
      // Episodes 3 and 4 have few calls (sim/v12-calls.ts: about 2% to 3% of claims), so 12 games may have none.
      if (level === 2 || level === 5) expect(calls).toBeGreaterThan(0);
    }
  }, 300000);

  it('each personality reads a doubt by its own rule: Chet by expected coins, Marigold only when nearly sure, Dot hardest on effort and training', () => {
    const s = start(2, 'v12-rule');
    const k = withKeys(s);
    const at = (pid: string, p: number) => {
      const out: number[] = [];
      for (let r = 0; r < 200; r++) {
        s.round = r;
        out.push(botCall(s, pid, [k.ugo === pid ? k.chet : k.ugo], () => p) ? 1 : 0);
      }
      return out.reduce((a, b) => a + b, 0) / out.length;
    };
    // Chet: a hard line at stake / (stake + payout) = 1/3.
    expect(callRule(s, k.chet).line).toBeCloseTo(PLAY.CALL_STAKE / (PLAY.CALL_STAKE + PLAY.CALL_PAYOUT), 9);
    expect(at(k.chet, 0.3)).toBe(0);
    expect(at(k.chet, 0.4)).toBe(1);
    // Marigold trusts: at a 50% doubt she almost never calls; Ugo calls about half the time.
    expect(at(k.marigold, 0.5)).toBeLessThan(0.05);
    expect(at(k.ugo, 0.5)).toBeGreaterThan(0.3);
    expect(at(k.ugo, 0.5)).toBeLessThan(0.7);
    // Dot is most suspicious of effort claims (Episode 2): more calls than Ugo at the same doubt.
    expect(at(k.dot, 0.3)).toBeGreaterThan(at(k.ugo, 0.3));
    s.levelIndex = 3;
    expect(callRule(s, k.dot).suspect).toBe(1);
  });

  it('a bot never calls itself and needs a claim to call', () => {
    const s = start(3, 'v12-self');
    const k = withKeys(s);
    expect(botCall(s, k.chet, [k.chet], () => 1)).toBeNull();
    expect(botCall(s, k.chet, [k.ugo], () => null)).toBeNull();
  });

  it('in a life, bots call only from Episode 3, when calling is first shown', () => {
    const s = run(start(1, 'v12-life', 'LIFE'), (x) => x.levelIndex >= 3);
    expect((s.play!.calls ?? []).filter((c) => c.level < 3)).toEqual([]);
  }, 300000);
});

describe('V12 confidence stakes (D-248)', () => {
  it('off: every call is the fixed stake, and a stake size is ignored', () => {
    (PLAY as { CALL_STAKES_ON: boolean }).CALL_STAKES_ON = false;
    expect(parseCall('ugo#L')).toEqual({ target: 'ugo', size: 'N' });
    expect(stakeOf('N')).toEqual({ stake: PLAY.CALL_STAKE, payout: PLAY.CALL_PAYOUT });
  });
  it('on: small, normal and large stakes pay at the same ratio, and money nets to zero', () => {
    (PLAY as { CALL_STAKES_ON: boolean }).CALL_STAKES_ON = true;
    const s = start(3, 'v12-stakes');
    const k = withKeys(s);
    expect(validCall(s, k.chet, `${k.ugo}#L`, [k.ugo])).toBe(`${k.ugo}#L`);
    expect(validCall(s, k.chet, `${k.ugo}#X`, [k.ugo])).toBe(k.ugo);
    expect(validCall(s, k.chet, `${k.chet}#L`, [k.chet])).toBeNull();
    const net = settleCalls(s, { [k.chet]: `${k.ugo}#L`, [k.dot]: `${k.ugo}#S` }, () => true);
    expect(net[k.chet]).toBe(PLAY.CALL_STAKES.L * 2);
    expect(net[k.dot]).toBe(PLAY.CALL_STAKES.S * 2);
    expect(Object.values(net).reduce((a, b) => a + b, 0)).toBe(0);
    expect(s.play!.calls!.map((c) => c.stake)).toEqual([PLAY.CALL_STAKES.L, PLAY.CALL_STAKES.S]);
  });
});
