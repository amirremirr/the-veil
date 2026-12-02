// V8 task 2 (measurement only): what puts an Episode 3 contestant into debt. Bots only.
//   npx tsx sim/v8-ep3-debt.ts --games 1000 --players 3 --difficulty NORMAL [--play '{"L3":{...}}'] [--seed v8e3]
// For every episode: does anyone end a round in debt (F-f)? For each contestant's first round in debt: was
// there a wheel hit, and were they covered (full cover, half cover under a mandate, or none, and why none:
// barred, turned away by a call, or did not apply)? Also cover uptake and hit rates per voluntary round.
// --play deep-merges PLAY overrides in memory only (no file changes). Mean ± SE (sd / sqrt(n)) over games.
import { createInitialState, step } from '../src/engine/engine';
import { PLAY } from '../src/engine/play/params';
import { currentRules } from '../src/engine/version';
import type { L3Round } from '../src/engine/levels/level3';
import type { Difficulty, GameState } from '../src/engine/types';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '1000'));
const n = Number(arg('players', '3')) as 2 | 3 | 4;
const difficulty = arg('difficulty', 'NORMAL') as Difficulty;
const seedBase = arg('seed', 'v8e3');
const overrides = JSON.parse(arg('play', '{}'));
function merge(a: Record<string, unknown>, b: Record<string, unknown>) {
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k] as Record<string, unknown>, v as Record<string, unknown>);
    else a[k] = v;
  }
}
merge(PLAY as unknown as Record<string, unknown>, overrides);

const causes: Record<string, number> = {};
let debtGames = 0;
let debtors = 0;
let seats = 0;
let volRounds = 0;
let covered = 0;
let hits = 0;
let uninsuredHits = 0;
let barredSeats = 0;
const firstRound: Record<number, number> = {};
for (let g = 0; g < games; g++) {
  const s: GameState = createInitialState({ mode: 'EPISODE', level: 3, ruleset: 'PLAY', nPlayers: n, difficulty, seed: `${seedBase}-${n}-${difficulty}-${g}`, allBots: true } as Parameters<typeof createInitialState>[0]);
  let guard = 0;
  while (s.phase.kind !== 'END' && guard++ < 20000) if (!step(s, { type: 'ADVANCE' })) throw new Error(`stuck ${s.phase.kind}`);
  const rounds = (s.levelState as { rounds: L3Round[] }).rounds;
  const hist = s.play!.bankHistory.filter((h) => h.level === 3);
  const ids = s.players.map((p) => p.id);
  let any = false;
  for (const id of ids) {
    seats++;
    const k = hist.findIndex((h) => h.banks[id] < 0);
    rounds.forEach((r, j) => {
      if (j === 0) return;
      volRounds++;
      if (r.regime !== 'VOL' || r.choices[id].buy) covered++;
      if (r.events[id]) {
        hits++;
        if (r.regime === 'VOL' && !r.choices[id].buy) uninsuredHits++;
      }
    });
    if (rounds.some((r) => r.bar?.barred.includes(id))) barredSeats++;
    if (k < 0) continue;
    any = true;
    debtors++;
    const r = rounds[hist[k].round - 1];
    firstRound[hist[k].round] = (firstRound[hist[k].round] ?? 0) + 1;
    let cause: string;
    if (!r.events[id]) cause = 'no hit (prices, gym and living cost)';
    else if (r.regime === 'M50') cause = 'hit, half covered by the mandate';
    else if (r.regime === 'M100' || r.choices[id].buy) cause = 'hit while covered';
    else if (r.bar?.barred.includes(id)) cause = 'hit, uninsured: barred';
    else if (r.applied?.[id]) cause = 'hit, uninsured: applied, turned away by a call';
    else cause = 'hit, uninsured: did not buy cover';
    causes[cause] = (causes[cause] ?? 0) + 1;
  }
  if (any) debtGames++;
}
const p = debtGames / games;
const out: string[] = [];
out.push(`### Episode 3 debt, ${n} seats, ${difficulty}, ${games} games; rules ${currentRules('PLAY').rules}; overrides ${JSON.stringify(overrides)}`);
out.push(`- F-f, some contestant ends a round in debt: ${(100 * p).toFixed(1)}% ± ${(100 * Math.sqrt((p * (1 - p)) / games)).toFixed(1)}`);
out.push(`- contestants who ever go into debt: ${((100 * debtors) / seats).toFixed(1)}% of seats; first debt by round: ${JSON.stringify(firstRound)}`);
out.push(`- cause of a contestant's first debt (share of ${debtors}): ${Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c} ${((100 * k) / Math.max(1, debtors)).toFixed(1)}%`).join('; ')}`);
out.push(`- voluntary rounds (2 to 4): covered ${((100 * covered) / volRounds).toFixed(1)}% of contestant-rounds; hit ${((100 * hits) / volRounds).toFixed(1)}%; uninsured hits ${((100 * uninsuredHits) / volRounds).toFixed(1)}%; contestants ever barred ${((100 * barredSeats) / seats).toFixed(1)}%`);
console.log(out.join('\n'));
