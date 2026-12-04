// V17 (D-277): a number in Play's text that comes from a game setting must be filled in from that setting, never
// typed. This test reads every Play setting (PLAY and the Study level settings Play reads, L1 to L5), scans every
// string under `play.*` in en.json with its {placeholders} removed, and fails on a typed number equal to a setting.
// Whole numbers below 5 are skipped unless they are percentages: they name rounds, episodes and seat counts far
// more often than settings, and a round number is part of the episode's structure, not a tuned value.
import { describe, expect, it } from 'vitest';
import en from '../../src/ui/copy/en.json';
import { PLAY } from '../../src/engine/play/params';
import { L1, L2, L3, L4, L5 } from '../../src/engine/params';
import { SETTING_VARS } from '../../src/ui/play/settingVars';
import { t } from '../../src/ui/i18n';

/** Strings whose typed numbers are not settings, each with the reason. Keep this list short. */
const NOT_SETTINGS: Record<string, string> = {
  'play.choose.funDesc': '"about 20 minutes" is a measured play time, not a setting',
  'play.episodes.4.pitch': '"HireBot 3000" is a name',
  'play.episodes.4.sponsor': '"HireBot 3000" is a name',
  'play.events.L4.UPDATE.text': '"Version 3000.1" is a joke version number',
  'play.pt.tReplay': 'the playtest log counts a replay within 10 seconds (src/ui/playtest.ts), a measurement window',
  'play.styles.B.desc': '"1970s" is a decade',
  'play.about.call': 'a citation year',
  'play.summary.noRead': '"the right side of 50%" defines a wrong read (a belief past one half), not a tuned value',
};

function settingValues(): number[] {
  const out: number[] = [];
  const walk = (x: unknown) => {
    if (typeof x === 'number') out.push(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  };
  [PLAY, L1, L2, L3, L4, L5].forEach(walk);
  return out;
}

function playStrings(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const walk = (x: unknown, path: string) => {
    if (typeof x === 'string') out.push([path, x]);
    else if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${path}.${i}`));
    else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) if (k !== '_note') walk(y, `${path}.${k}`);
  };
  walk((en as Record<string, unknown>).play, 'play');
  return out;
}

/** Typed numbers in a string that equal a setting value. */
export function typedSettingNumbers(s: string, values: readonly number[]): string[] {
  const text = s.replace(/\{\w+\}/g, ' ');
  const hits: string[] = [];
  const near = (x: number) => values.some((v) => Math.abs(v - x) < 1e-9);
  for (const m of text.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)(%?)/g)) {
    const n = Number(m[1]);
    const percent = m[2] === '%';
    if (!percent && Number.isInteger(n) && n < 5) continue;
    if (percent ? near(n / 100) || near(1 - n / 100) : near(n)) hits.push(m[0]);
  }
  return hits;
}

describe('V17: numbers from settings are never typed into Play text', () => {
  const values = settingValues();
  it('finds typed setting numbers (self-check)', () => {
    expect(typedSettingNumbers('Long hours cost 20, not 80.', values)).toEqual(['20', '80']);
    expect(typedSettingNumbers('Pass the test 80% of the time.', values)).toEqual(['80%']);
    expect(typedSettingNumbers('Round 2 of {n}.', values)).toEqual([]);
    expect(typedSettingNumbers('Long hours cost {a}, not {b}.', values)).toEqual([]);
  });
  it('no Play string types a setting number', () => {
    const bad = playStrings()
      .filter(([k]) => !(k in NOT_SETTINGS))
      .map(([k, s]) => [k, typedSettingNumbers(s, values)] as const)
      .filter(([, hits]) => hits.length)
      .map(([k, hits]) => `${k}: ${hits.join(', ')}`);
    expect(bad, bad.join('\n')).toEqual([]);
  });
  it('t() fills every setting placeholder in every Play string', () => {
    for (const [k] of playStrings()) {
      const out = t(k);
      for (const name of Object.keys(SETTING_VARS)) expect(out, k).not.toContain(`{${name}}`);
    }
    expect(t('play.l4.policy.long.D')).toContain(String(L4.CHAOS_COST));
  });
  it('every allowlisted string still exists (the list does not go stale)', () => {
    const keys = new Set(playStrings().map(([k]) => k));
    for (const k of Object.keys(NOT_SETTINGS)) expect(keys.has(k), k).toBe(true);
  });
});
