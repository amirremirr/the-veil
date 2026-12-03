// V13 (D-253, D-254): "Same table again" seats the same bots; solo bots remember the human's last record at half weight.
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialState, step, HUMAN_ID } from '../../src/engine/engine';
import { lieBelief, rememberedOf } from '../../src/engine/play/calls';
import { PLAY } from '../../src/engine/play/params';
import { playView } from '../../src/engine/play/view';
import { justFinished, loadRecord, RECORD_KEY, saveRecord } from '../../src/ui/play/memory';
import type { GameState, SetupConfig } from '../../src/engine/types';

const base = (x: Partial<SetupConfig> = {}): SetupConfig => ({ mode: 'EPISODE', level: 2, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'v13-mem', skipCounterfactual: true, ...x }) as SetupConfig;
const bots = (s: GameState) => s.players.filter((p) => !p.isHuman).map((p) => p.id);

describe('Same table again (D-253)', () => {
  it('seats the given bots, keeps the rest of the setup, and ignores a list that does not fit', () => {
    const a = createInitialState(base());
    const keys = bots(a).slice().reverse();
    const b = createInitialState(base({ seed: 'other-seed', botKeys: keys }));
    expect(bots(b)).toEqual(keys);
    expect(bots(createInitialState(base({ seed: 'other-seed', botKeys: ['chet', 'chet', 'dot'] })))).toEqual(bots(createInitialState(base({ seed: 'other-seed' }))));
    expect(bots(createInitialState(base({ seed: 'other-seed', botKeys: ['chet'] })))).toEqual(bots(createInitialState(base({ seed: 'other-seed' }))));
  });
  it('the same bots as the shuffle would draw give the same game', () => {
    const a = createInitialState(base({ allBots: true }));
    const b = createInitialState(base({ allBots: true, botKeys: bots(a) }));
    let g = 0;
    while (a.phase.kind !== 'END' && g++ < 20000) {
      step(a, { type: 'ADVANCE' });
      step(b, { type: 'ADVANCE' });
    }
    expect(a.phase.kind).toBe('END');
    expect(b.play!.banks).toEqual(a.play!.banks);
    expect(b.play!.claimLog).toEqual(a.play!.claimLog);
  }, 120000);
});

describe('bots remember the human (D-254)', () => {
  it('a remembered liar is doubted more, a remembered truth-teller less, at half the weight of this game', () => {
    const plain = createInitialState(base());
    const liar = createInitialState(base({ remembered: { [HUMAN_ID]: { made: 6, kept: 1 } } }));
    const honest = createInitialState(base({ remembered: { [HUMAN_ID]: { made: 6, kept: 6 } } }));
    const p0 = lieBelief(plain, HUMAN_ID, 0.5);
    expect(lieBelief(liar, HUMAN_ID, 0.5)).toBeGreaterThan(p0);
    expect(lieBelief(honest, HUMAN_ID, 0.5)).toBeLessThan(p0);
    // Half weight: 6 remembered claims (1 kept) read the same as 3 this game (0.5 kept).
    const now = createInitialState(base());
    now.reliability[HUMAN_ID] = { made: 3, kept: 0.5 };
    expect(lieBelief(liar, HUMAN_ID, 0.5)).toBeCloseTo(lieBelief(now, HUMAN_ID, 0.5), 12);
    expect(PLAY.MEMORY_WEIGHT).toBe(0.5);
  });
  it('is only ever about a human seat, cleaned, and shown in the view', () => {
    const s = createInitialState(base({ remembered: { [HUMAN_ID]: { made: 4.7, kept: 9 }, chet: { made: 5, kept: 0 } } }));
    expect(rememberedOf(s, HUMAN_ID)).toEqual({ made: 4, kept: 4 });
    expect(rememberedOf(s, 'chet')).toBeNull();
    expect(playView(s, HUMAN_ID, false).remembered).toEqual({ [HUMAN_ID]: { made: 4, kept: 4 } });
    expect(playView(createInitialState(base()), HUMAN_ID, false).remembered).toBeUndefined();
  });
});

describe('the device record (D-254)', () => {
  const store = new Map<string, string>();
  const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const g = globalThis as { localStorage?: unknown };
  afterEach(() => {
    delete g.localStorage;
    store.clear();
  });
  it('keeps only the human seat\'s own record, and reads it back', () => {
    g.localStorage = fake;
    const s = createInitialState(base());
    s.reliability[HUMAN_ID] = { made: 5, kept: 3 };
    s.reliability.chet = { made: 9, kept: 1 };
    saveRecord(s);
    expect(JSON.parse(store.get(RECORD_KEY)!)).toEqual({ made: 5, kept: 3 });
    expect(loadRecord()).toEqual({ made: 5, kept: 3 });
    s.reliability[HUMAN_ID] = { made: 0, kept: 0 };
    saveRecord(s);
    expect(store.has(RECORD_KEY)).toBe(false);
  });
  it('survives blocked or broken storage', () => {
    g.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(loadRecord()).toBeNull();
    expect(() => saveRecord(createInitialState(base()))).not.toThrow();
    g.localStorage = fake;
    store.set(RECORD_KEY, '{not json');
    expect(loadRecord()).toBeNull();
    store.set(RECORD_KEY, JSON.stringify({ made: 2, kept: 5 }));
    expect(loadRecord()).toBeNull();
  });
  it('a game counts as finished at its last summary', () => {
    const a = createInitialState(base());
    const b = structuredClone(a);
    b.phase = { kind: 'LEVEL_DEBRIEF' } as GameState['phase'];
    expect(justFinished(a, b)).toBe(true);
    expect(justFinished(b, b)).toBe(false);
    const life = createInitialState(base({ mode: 'LIFE', level: undefined }));
    const lifeDebrief = structuredClone(life);
    lifeDebrief.phase = { kind: 'LEVEL_DEBRIEF' } as GameState['phase'];
    lifeDebrief.levelIndex = 2;
    expect(justFinished(life, lifeDebrief)).toBe(false);
  });
});
