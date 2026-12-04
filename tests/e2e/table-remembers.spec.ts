// V13 (D-253, D-254): "Same table again" and the record bots remember, through the real UI.
import { expect, test, type Page } from '@playwright/test';

type G = { phase: { kind: string }; seed: string; config: { seed: string; remembered?: Record<string, { made: number; kept: number }> }; players: Array<{ id: string; isHuman: boolean }> };
type W = { __veil: { getState(): { start(o: object): void; updateSettings(o: object): void; game: G | null } }; __autoplay(f: (g: unknown) => boolean): void };

const KEY = 'veil.play.lastRecord.v1';

async function finish(page: Page) {
  for (let k = 0; k < 400; k++) {
    const done = await page.evaluate(() => {
      const g = (window as unknown as W).__veil.getState().game!;
      return g.phase.kind === 'LEVEL_DEBRIEF' || g.phase.kind === 'END';
    });
    if (done) return;
    if (await page.locator('[data-beat-next]').count()) await page.locator('[data-beat-next]').first().click();
    else
      await page.evaluate(() => {
        const w = window as unknown as W;
        const g0 = w.__veil.getState().game;
        w.__autoplay((g) => g !== g0);
      });
    await page.waitForTimeout(20);
  }
  throw new Error('the episode did not end');
}

async function fitsNow(page: Page) {
  // No raw copy key or unfilled placeholder on screen (as in play-mode.spec.ts).
  const text = await page.locator('body').innerText();
  expect(text, text.slice(0, 200)).not.toMatch(/\bplay\.[a-zA-Z]+/);
  expect(text, text.slice(0, 200)).not.toMatch(/\{[a-zA-Z]+\}/);
  await page.waitForTimeout(300);
  const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
  expect(d.sw).toBeLessThanOrEqual(d.cw);
  expect(d.sh).toBeLessThanOrEqual(d.ih);
}

test('solo: the record is kept on this device, "Same table again" keeps the bots with a new seed, and the podium shows the last record', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-360', 'The phone width is what is checked.');
  test.setTimeout(240_000);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(() => localStorage.setItem('veil.play.opening.seen', '1'));
  await page.reload();
  await page.waitForFunction(() => '__autoplay' in window);
  await page.evaluate(() => {
    const st = (window as unknown as W).__veil.getState();
    st.updateSettings({ reducedMotion: true });
    st.start({ mode: 'EPISODE', level: 2, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'v13-e2e' });
  });
  // No earlier game on this device: nothing remembered.
  expect(await page.evaluate(() => (window as unknown as W).__veil.getState().game!.config.remembered)).toBeUndefined();
  await finish(page);
  const first = await page.evaluate(() => {
    const g = (window as unknown as W).__veil.getState().game!;
    return { bots: g.players.filter((p) => !p.isHuman).map((p) => p.id), seed: g.config.seed };
  });
  const saved = await page.evaluate((k) => localStorage.getItem(k), KEY);
  expect(saved, 'Episode 2 always has checked claims').not.toBeNull();
  const rec = JSON.parse(saved!) as { made: number; kept: number };
  // Only the human's own record: two numbers, nothing about the bots.
  expect(Object.keys(rec).sort()).toEqual(['kept', 'made']);
  // The summary with its three buttons fits the phone.
  await expect(page.locator('[data-same-table]')).toBeVisible();
  await fitsNow(page);
  if (process.env.V13_SHOTS) await page.screenshot({ path: `${process.env.V13_SHOTS}/summary.png` });
  await page.locator('[data-same-table]').click();
  const second = await page.evaluate(() => {
    const g = (window as unknown as W).__veil.getState().game!;
    return { bots: g.players.filter((p) => !p.isHuman).map((p) => p.id), seed: g.config.seed, remembered: g.config.remembered };
  });
  expect(second.bots).toEqual(first.bots);
  expect(second.seed).not.toBe(first.seed);
  expect(second.remembered).toEqual({ you: rec });
  // The human's podium shows the remembered record ("last k/m") on the first screen with the cast.
  for (let k = 0; k < 20 && !(await page.locator('[data-record-prev]').count()); k++) {
    if (await page.locator('[data-beat-next]').count()) await page.locator('[data-beat-next]').first().click();
    await page.waitForTimeout(100);
  }
  await expect(page.locator('[data-record="you"] [data-record-prev]')).toHaveAttribute('data-record-prev', `${rec.kept}/${rec.made}`);
  await expect(page.locator('[data-record="you"]')).toContainText(`last ${rec.kept}/${rec.made}`);
  await fitsNow(page);
  if (process.env.V13_SHOTS) await page.screenshot({ path: `${process.env.V13_SHOTS}/podium.png` });
});

test('the Daily Life does not use the remembered record (everyone plays the same game)', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-360', 'Once is enough.');
  await page.goto('/');
  await page.evaluate((k) => {
    localStorage.clear();
    localStorage.setItem('veil.play.opening.seen', '1');
    localStorage.setItem(k, JSON.stringify({ made: 4, kept: 1 }));
  }, KEY);
  await page.reload();
  await page.waitForFunction(() => '__autoplay' in window);
  const r = await page.evaluate(() => {
    const w = window as unknown as W;
    w.__veil.getState().start({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'daily-2026-12-03' });
    const a = w.__veil.getState().game!.config.remembered;
    (window as unknown as W).__veil.getState().start({ mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'v13-not-daily' });
    return { daily: a ?? null, other: (window as unknown as W).__veil.getState().game!.config.remembered ?? null };
  });
  expect(r.daily).toBeNull();
  expect(r.other).toEqual({ you: { made: 4, kept: 1 } });
});
