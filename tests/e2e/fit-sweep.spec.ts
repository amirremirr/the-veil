// V12.1: every Play screen fits 360 x 760, swept over many seeds (D-250). A screen that only overflows on some
// seeds (a long carry box, an extra call line) is caught here, not only on the walkthrough's one seed.
// Each seed plays three lives (2, 3 and 4 seats) and all five single episodes, with the difficulty and seat
// count rotating with the seed so every combination is covered. FIT_SEEDS=n runs the first n seeds only.
import { expect, test } from '@playwright/test';

type W = {
  __veil: { getState(): { start(o: object): void; updateSettings(o: object): void; game: { phase: { kind: string; step?: string }; levelIndex: number; round: number } | null } };
  __autoplay(f: (g: unknown) => boolean): void;
};

const SEEDS = [
  'playtest-1', 'playtest-2', 'playtest-3', 'playtest-4', 'playtest-5', 'playtest-6', 'playtest-7', 'playtest-8', 'playtest-9', 'playtest-10',
  'daily-2026-12-01', 'daily-2026-12-02', 'daily-2026-12-03', 'daily-2026-12-04', 'daily-2026-12-05', 'daily-2026-12-06', 'daily-2026-12-07', 'daily-2026-12-08', 'daily-2026-12-09', 'daily-2026-12-10',
  'fit-a', 'fit-b', 'fit-c', 'fit-d', 'fit-e', 'fit-f', 'fit-g', 'fit-h', 'fit-i', 'fit-j',
].slice(0, Number(process.env.FIT_SEEDS || 30));
const DIFF = ['EASY', 'NORMAL', 'HARD'] as const;

type Cfg = { name: string; config: Record<string, unknown> };
function configs(i: number, seed: string): Cfg[] {
  const out: Cfg[] = [];
  for (const n of [2, 3, 4]) out.push({ name: `life ${n} seats ${DIFF[(i + n + 2) % 3]}`, config: { mode: 'LIFE', ruleset: 'PLAY', nPlayers: n, difficulty: DIFF[(i + n + 2) % 3], seed } });
  for (const ep of [1, 2, 3, 4, 5]) {
    const n = [2, 3, 4][(i + ep) % 3];
    out.push({ name: `episode ${ep} ${n} seats ${DIFF[(i + 2 * ep) % 3]}`, config: { mode: 'EPISODE', level: ep, ruleset: 'PLAY', nPlayers: n, difficulty: DIFF[(i + 2 * ep) % 3], seed } });
  }
  // V23 (D-307): the reactive finale (every flag on), alone on every seed and in a life on every third seed.
  const finale5 = { reactive: true, ballots: true, offers: true, calls: true };
  const n5 = [4, 3, 2][i % 3];
  out.push({ name: `reactive finale ${n5} seats ${DIFF[(i + 1) % 3]}`, config: { mode: 'EPISODE', level: 5, ruleset: 'PLAY', nPlayers: n5, difficulty: DIFF[(i + 1) % 3], seed, finale5 } });
  if (i % 3 === 0) out.push({ name: `reactive life ${n5} seats ${DIFF[i % 3]}`, config: { mode: 'LIFE', ruleset: 'PLAY', nPlayers: n5, difficulty: DIFF[i % 3], seed, finale5 } });
  return out;
}

test.describe.configure({ mode: 'parallel' });

SEEDS.forEach((seed, i) => {
  test(`fit sweep ${seed}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-360', 'The phone width is what is swept.');
    test.setTimeout(900_000);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(() => localStorage.setItem('veil.play.opening.seen', '1'));
    await page.reload();
    await page.waitForFunction(() => '__autoplay' in window);
    const tall: string[] = [];
    const screens: string[] = [];
    for (const c of configs(i, seed)) {
      await page.evaluate((config) => {
        const st = (window as unknown as W).__veil.getState();
        st.updateSettings({ reducedMotion: true });
        st.start(config);
      }, c.config);
      for (let k = 0; k < 2000; k++) {
        await page.waitForTimeout(25);
        const measure = () =>
          page.evaluate(() => {
            const g = (window as unknown as W).__veil.getState().game!;
            return { kind: g.phase.kind, step: g.phase.step ?? '', level: g.levelIndex, round: g.round, h: document.documentElement.scrollHeight, ih: window.innerHeight, next: !!document.querySelector('[data-beat-next]'), card: !!document.querySelector('[data-result-card]') };
          });
        let m = await measure();
        if (m.h > m.ih) {
          // The stage shrinks its characters after a render when a screen is full: measure again once it has.
          await page.waitForTimeout(300);
          m = await measure();
          if (m.h > m.ih) tall.push(`${c.name}: Ep${m.level} R${m.round} ${m.kind}:${m.step} ${m.h}px`);
        }
        if (m.kind === 'END' || m.card) {
          screens.push(`${c.name}: ${k + 1} screens, ended ${m.kind}`);
          break;
        }
        if (m.next) {
          await page.locator('[data-beat-next]').first().click();
          continue;
        }
        await page.evaluate(() => {
          const w = window as unknown as W;
          const g0 = w.__veil.getState().game;
          w.__autoplay((g) => g !== g0);
        });
      }
    }
    if (process.env.FIT_LOG) console.log(seed, screens);
    expect([...new Set(tall)]).toEqual([]);
  });
});
