// V10 item 5: plain English for players who are not native speakers (target CEFR B1), in both modes.
// Every string in the player copy is checked: no banned hard word or show-business idiom, and no sentence over
// 15 words. Placeholders like {name} are not words a player reads, so they count as one word and are not checked
// against the word list. The scan covers src/ui/copy/en.json (the minimum) and the other copy files the screens
// read. Text written inside components and text the scanner cannot reach are listed in docs/V10_REPORT.md.
import { describe, expect, it } from 'vitest';
import en from '../../src/ui/copy/en.json';
import events from '../../src/ui/copy/events.json';
import voices from '../../src/ui/copy/bots/voices.json';
import confessionals from '../../src/ui/copy/play/confessionals.json';
import wheel from '../../src/ui/copy/play/wheel.json';

/** Hard words (the owner's list and their forms) and the names V10 replaced (D-233). */
const BANNED_WORDS = [
  'amendment', 'amendments', 'levy', 'levies', 'premium', 'premiums', 'quota', 'quotas', 'median', 'redistribution',
  'subsidy', 'subsidies', 'subsidised', 'subsidized', 'threshold', 'thresholds', 'exposed', 'recipient', 'recipients',
  'ledger', 'ledgers', 'donate', 'donated', 'donation', 'donations', 'donor', 'donors', 'floor', 'contestant', 'contestants',
  'hustle', 'hustled', 'mandate',
];
/** Idioms and show-business slang. */
const BANNED_PHRASES = ['no refunds', 'the lobby', 'landing', 'landed', 'on air', 'go live', 'roll the cameras', 'showtime', 'fine print'];

/**
 * Listed exceptions to the 15-word limit, each with its reason. Nothing is exempt from the word lists.
 * Keys are matched exactly or, when they end in ".*", by prefix.
 */
const LONG_OK: Record<string, string> = {
  'levels.1.formulas': 'Study\'s formula page: exact equations; symbols and numbers are not prose.',
  'levels.2.formulas': 'Study\'s formula page: exact equations; symbols and numbers are not prose.',
  'levels.3.formulas': 'Study\'s formula page: exact equations; symbols and numbers are not prose.',
  'levels.4.formulas': 'Study\'s formula page: exact equations; symbols and numbers are not prose.',
  'levels.5.formulas': 'Study\'s formula page: exact equations; symbols and numbers are not prose.',
  'levels.2.reveal.yourBreakdown': 'A sum written out ("base 20 + 4 x talent ..."), not a sentence.',
  'summary.money.*': 'Money sums written out ("income - tax + share = money"), not sentences.',
};

const exempt = (path: string) => Object.keys(LONG_OK).some((k) => (k.endsWith('.*') ? path.startsWith(k.slice(0, -1)) : path === k));

function strings(o: unknown, path: string, out: Array<[string, string]>) {
  if (typeof o === 'string') out.push([path, o]);
  else if (Array.isArray(o)) o.forEach((x, i) => strings(x, `${path}[${i}]`, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!k.startsWith('_')) strings(v, path ? `${path}.${k}` : k, out);
}

/** Sentences of a string: split after . ! ? and at line breaks; placeholders count as one word. */
export function sentences(s: string): string[] {
  return s
    .replace(/\{[^}]*\}/g, 'X')
    .split(/(?<=[.!?])\s+|\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const FILES: Array<[string, unknown]> = [
  ['en.json', en],
  ['events.json', events],
  ['bots/voices.json', voices],
  ['play/confessionals.json', confessionals],
  ['play/wheel.json', wheel],
];

describe('plain English (V10, CEFR B1)', () => {
  for (const [name, data] of FILES) {
    const all: Array<[string, string]> = [];
    strings(data, '', all);
    it(`${name}: no banned word or idiom`, () => {
      const bad: string[] = [];
      for (const [path, s] of all) {
        const text = s.replace(/\{[^}]*\}/g, 'X');
        for (const w of BANNED_WORDS) if (new RegExp(`\\b${w}\\b`, 'i').test(text)) bad.push(`${path}: "${w}" in "${s}"`);
        for (const p of BANNED_PHRASES) if (new RegExp(`\\b${p}\\b`, 'i').test(text)) bad.push(`${path}: "${p}" in "${s}"`);
      }
      expect(bad).toEqual([]);
    });
    it(`${name}: no sentence over 15 words (listed exceptions only)`, () => {
      const bad: string[] = [];
      for (const [path, s] of all) {
        if (name === 'en.json' && exempt(path)) continue;
        for (const x of sentences(s)) if (words(x) > 15) bad.push(`${path} (${words(x)} words): ${x}`);
      }
      expect(bad).toEqual([]);
    });
  }

  it('every exception has a reason and still exists in en.json', () => {
    const all: Array<[string, string]> = [];
    strings(en, '', all);
    for (const [k, why] of Object.entries(LONG_OK)) {
      expect(why.length, k).toBeGreaterThan(20);
      expect(all.some(([p]) => (k.endsWith('.*') ? p.startsWith(k.slice(0, -1)) : p === k)), k).toBe(true);
    }
  });

  it('the scanner itself catches a long sentence and a banned word', () => {
    expect(sentences('One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen.')[0].split(' ').length).toBe(16);
    expect(new RegExp('\\bamendment\\b', 'i').test('An Amendment passed.')).toBe(true);
  });
});
