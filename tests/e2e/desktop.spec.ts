// V15 (D-263): Play on a desktop screen. From 1024 px wide a Play screen is two columns (the stage on the left,
// the content and its action on the right). Walked at 1280 x 800 and 1920 x 1080 through all five single
// episodes and a whole life, every screen is checked for: no horizontal scroll; the main button (the screen's
// bottom action) on screen without scrolling; nothing stretched wider than it reads (the action column at most
// 30rem, no paragraph wider than 42rem); and, where there is a stage, the two columns side by side.
// Below 1024 px nothing changed: the phone layout is the fit sweep's (tests/e2e/fit-sweep.spec.ts).
import { expect, test, type Page } from '@playwright/test';

type W = {
  __veil: { getState(): { start(o: object): void; updateSettings(o: object): void; game: { phase: { kind: string; step?: string }; levelIndex: number; round: number } | null } };
  __autoplay(f: (g: unknown) => boolean): void;
  __roomPreview(config: object, seat: string, until: string): string;
};

const SIZES = [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];
const ACTION_MAX = 480; // 30rem
const TEXT_MAX = 672; // 42rem

const CONFIGS = [
  ...[1, 2, 3, 4, 5].map((ep) => ({ name: `Episode ${ep}`, config: { mode: 'EPISODE', level: ep, ruleset: 'PLAY', nPlayers: [3, 4, 2, 3, 4][ep - 1], difficulty: 'NORMAL', seed: `v15-desk-${ep}` } })),
  { name: 'life 4 seats', config: { mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'v15-desk-life' } },
];

/** What a desktop screen gets wrong, as short lines (empty when it is fine). */
async function problems(page: Page, where: string): Promise<string[]> {
  const m = await page.evaluate(
    ([actionMax, textMax]) => {
      const out: string[] = [];
      const de = document.documentElement;
      if (de.scrollWidth > de.clientWidth) out.push(`horizontal scroll ${de.scrollWidth} > ${de.clientWidth}`);
      const footer = document.querySelector('[data-footer]');
      const buttons = footer ? [...footer.querySelectorAll('button')] : [];
      const main = buttons[buttons.length - 1];
      if (main) {
        const r = main.getBoundingClientRect();
        if (r.bottom > window.innerHeight + 1 || r.top < 0) out.push(`main button off screen (${Math.round(r.top)}..${Math.round(r.bottom)} of ${window.innerHeight})`);
      }
      const layout = document.querySelector('main')?.getAttribute('data-layout');
      if (layout === 'stage') {
        const stage = document.querySelector('[data-stage-col]')!.getBoundingClientRect();
        const action = document.querySelector('[data-action-col]')!.getBoundingClientRect();
        if (action.width > actionMax) out.push(`action column ${Math.round(action.width)}px wide`);
        if (!(stage.right <= action.left + 1)) out.push(`columns not side by side (stage right ${Math.round(stage.right)}, action left ${Math.round(action.left)})`);
      }
      for (const p of document.querySelectorAll('main p, main li')) {
        const w = p.getBoundingClientRect().width;
        if (w > textMax) out.push(`text ${Math.round(w)}px wide: ${(p.textContent ?? '').slice(0, 40)}`);
      }
      return out;
    },
    [ACTION_MAX, TEXT_MAX] as const,
  );
  return m.map((x) => `${where}: ${x}`);
}

for (const size of SIZES) {
  test(`desktop ${size.width} x ${size.height}: every Play screen, five episodes and a life`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A desktop size is set here; one project is enough.');
    test.setTimeout(600_000);
    await page.setViewportSize(size);
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('veil.play.opening.seen', '1');
    });
    await page.reload();
    await page.waitForFunction(() => '__autoplay' in window);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const bad: string[] = [];
    let stageScreens = 0;
    for (const c of CONFIGS) {
      await page.evaluate((config) => {
        const st = (window as unknown as W).__veil.getState();
        st.updateSettings({ reducedMotion: true });
        st.start(config);
      }, c.config);
      let ended = false;
      for (let k = 0; k < 2000; k++) {
        await page.waitForTimeout(25);
        const s = await page.evaluate(() => {
          const g = (window as unknown as W).__veil.getState().game!;
          return { kind: g.phase.kind, step: g.phase.step ?? '', level: g.levelIndex, round: g.round, next: !!document.querySelector('[data-beat-next]'), card: !!document.querySelector('[data-result-card]'), stage: document.querySelector('main')?.getAttribute('data-layout') === 'stage' };
        });
        if (s.stage) stageScreens++;
        bad.push(...(await problems(page, `${c.name} Ep${s.level} R${s.round} ${s.kind}:${s.step}`)));
        if (s.kind === 'END' || s.card) {
          ended = true;
          break;
        }
        if (s.next) {
          await page.locator('[data-beat-next]').first().click();
          continue;
        }
        await page.evaluate(() => {
          const w = window as unknown as W;
          const g0 = w.__veil.getState().game;
          w.__autoplay((g) => g !== g0);
        });
      }
      expect(ended, `${c.name} reached its end`).toBe(true);
      if (process.env.DESK_LOG) console.log(c.name, stageScreens);
    }
    expect(stageScreens).toBeGreaterThan(20);
    expect([...new Set(bad)]).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`desktop ${size.width} x ${size.height}: a room's decision screens`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A desktop size is set here; one project is enough.');
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('veil.play.opening.seen', '1');
    });
    await page.reload();
    await page.waitForFunction(() => '__roomPreview' in window);
    const humans = [
      { id: 'p1', name: 'Ana' },
      { id: 'p2', name: 'Ben' },
      { id: 'p3', name: 'Cai' },
    ];
    const bad: string[] = [];
    for (const level of [1, 2, 3, 4, 5]) {
      const config = { mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: `v15-desk-room-${level}`, humans, skipCounterfactual: true };
      const r = await page.evaluate(([c]) => (window as unknown as W).__roomPreview(c, 'p2', 'DECIDE'), [config] as const);
      expect(r, r).not.toMatch(/^stuck/);
      await page.waitForTimeout(250);
      await expect(page.locator('main[data-layout="stage"]')).toHaveCount(1);
      bad.push(...(await problems(page, `room Episode ${level} decision`)));
    }
    expect(bad).toEqual([]);
  });
}
