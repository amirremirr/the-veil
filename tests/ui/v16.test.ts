// V16 (D-272): in a life, bots call from PLAY.CALL_BOTS_LIFE_FROM (3); the opening card of that episode says so
// once. Not in a single episode (bots call from the start there), not in other episodes, not with no bots.
import { describe, expect, it } from 'vitest';
import { PLAY } from '../../src/engine/play/params';
import { botsStartCalling } from '../../src/ui/play/HowItWorks';
import { t } from '../../src/ui/i18n';

const players = (bots: number) => [{ id: 'you', isHuman: true }, ...Array.from({ length: bots }, (_, i) => ({ id: `b${i}`, isHuman: false }))];
const v = (mode: string, levelIndex: number, bots = 3) => ({ mode, levelIndex, viewer: 'you', players: players(bots) }) as unknown as Parameters<typeof botsStartCalling>[0];

describe('V16 bots-call line (D-272)', () => {
  it('only on the life episode where bots start to call, with bots at the table', () => {
    expect(PLAY.CALL_BOTS_LIFE_FROM).toBe(3);
    expect(botsStartCalling(v('LIFE', 3))).toBe(true);
    for (const n of [1, 2, 4, 5]) expect(botsStartCalling(v('LIFE', n))).toBe(false);
    expect(botsStartCalling(v('EPISODE', 3))).toBe(false);
    expect(botsStartCalling(v('LIFE', 3, 0))).toBe(false);
    expect(t('play.howto.botsCall')).toBe('From now on, bots call out lies too.');
  });
});
