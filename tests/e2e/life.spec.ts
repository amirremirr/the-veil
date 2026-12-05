// Play LIFE and Daily Life (RUNPLAN T6, T8): a whole life through the UI, every screen fits, ending on the
// result card with the rival line; Daily Life starts the shared seed of the Istanbul day.
import { expect, test, type Page } from '@playwright/test';

/** User review fix 1 and 2: no raw copy key ("play.x.y") on screen, and no stamp wider than its podium. */
async function cleanScreen(page: Page) {
  const text = await page.locator('body').innerText();
  expect(text, text.slice(0, 200)).not.toMatch(/\bplay\.[a-zA-Z]+/);
  // V5: no unfilled {placeholder} on screen either.
  expect(text, text.slice(0, 200)).not.toMatch(/\{[a-zA-Z]+\}/);
  const over = await page.evaluate(() =>
    [...document.querySelectorAll('[data-cast-stamp]')]
      .map((el) => {
        const pod = el.closest('[data-podium]') as HTMLElement | null;
        const r = el.getBoundingClientRect();
        return pod && r.width > pod.getBoundingClientRect().width + 1 ? `${el.textContent} ${Math.round(r.width)}>${Math.round(pod.getBoundingClientRect().width)}` : '';
      })
      .filter(Boolean),
  );
  expect(over).toEqual([]);
  // Fix 2: a stamp never covers its podium's name.
  const onName = await page.evaluate(() =>
    [...document.querySelectorAll('[data-cast-stamp]')]
      .map((el) => {
        const name = el.closest('[data-podium]')?.querySelector('[data-podium-name]');
        if (!name) return '';
        const a = el.getBoundingClientRect();
        const b = name.getBoundingClientRect();
        return a.bottom > b.top + 1 && a.top < b.bottom && a.right > b.left && a.left < b.right ? `${el.textContent} over ${name.textContent}` : '';
      })
      .filter(Boolean),
  );
  expect(onName).toEqual([]);
}


type Veil = { __veil: { getState(): { updateSettings(p: object): void; go(s: string): void; game: { mode: string; seed: string; phase: { kind: string } } | null } }; __autoplay(stop: (g: unknown) => boolean): string };

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(() => localStorage.setItem('veil.play.opening.seen', '1'));
  await page.reload();
  await page.waitForFunction(() => '__veil' in window);
  await page.evaluate(() => (window as unknown as Veil).__veil.getState().updateSettings({ reducedMotion: true }));
});

test('Daily Life starts a life on the day seed and reaches the result card', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-360', 'One phone run is enough.');
  await page.evaluate(() => (window as unknown as Veil).__veil.getState().go('playMode'));
  await page.locator('[data-daily]').click();
  const g = await page.evaluate(() => (window as unknown as Veil).__veil.getState().game);
  expect(g?.mode).toBe('LIFE');
  expect(g?.seed).toMatch(/^daily-\d{4}-\d{2}-\d{2}$/);
  let ledgerSeen = false;
  const seenHowto = new Set<number>();
  const seenBridge = new Set<number>();
  let didSeen = 0;
  let playedSeen = false;
  let e4Screens = 0;
  let challengeTaken = false;
  let ep1Claim = false;
  for (let i = 0; i < 400; i++) {
    await page.waitForTimeout(30);
    const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
    expect(d.sw).toBeLessThanOrEqual(d.cw);
    expect(d.sh).toBeLessThanOrEqual(d.ih);
    await cleanScreen(page);
    if (await page.locator('[data-result-card]').count()) break;
    // V5 N1: no missions anywhere in a life, and the end shows "You played like..." with the fair-tax line.
    expect(await page.locator('body').innerText()).not.toMatch(/mission/i);
    if (await page.locator('[data-played-like]').count()) {
      await expect(page.getByRole('heading', { name: /^You played like (Chet|Marigold|Ugo|Dot)\.$/ })).toBeVisible();
      await expect(page.locator('[data-played-example]')).not.toBeEmpty();
      await expect(page.locator('[data-fair-line]')).toContainText('was fair');
      playedSeen = true;
    }
    // V15 (D-264): claims and Call it are on from Episode 1 in a life too (UI V4 unlocked them in Episodes 2
    // and 3). Give stays off (D-227). Every episode opens with its "How this episode works" card.
    const st = await page.evaluate(() => {
      const x = (window as unknown as { __veil: { getState(): { game: { levelIndex: number; phase: { kind: string; step?: string } } } } }).__veil.getState().game;
      return { level: x.levelIndex, kind: x.phase.kind, step: x.phase.step ?? '' };
    });
    if (st.level === 1 && (await page.getByRole('button', { name: 'Say it' }).count())) ep1Claim = true;
    // D-227: Give is off for human players in every episode.
    expect(await page.locator('[data-gift-bar]').count()).toBe(0);
    // V5 N3: the episode summary is at most 50 words, Episode 4's pay screen at most 45.
    const contentWords = () => page.locator('[data-content]').evaluate((el) => (el as HTMLElement).innerText.trim().split(/\s+/).filter(Boolean).length);
    if (await page.locator('[data-summary]').count()) expect(await contentWords(), `summary Ep${st.level} ${st.kind}: ${await page.locator('[data-content]').innerText()}`).toBeLessThanOrEqual(50);
    if (st.level === 4 && st.kind === 'REVEAL' && (await page.locator('[data-outcome]').count())) expect(await contentWords()).toBeLessThanOrEqual(45);
    // V6 (D-218): an Episode 4 decision screen has at most 30 words of its own (the carried result counted apart).
    if (st.level === 4 && st.kind === 'DECIDE' && !(await page.locator('[data-beat-next]').count())) {
      const own = await page.locator('[data-content]').evaluate((el) => {
        const wc = (x: Element | null) => ((x as HTMLElement | null)?.innerText ?? '').trim().split(/\s+/).filter(Boolean).length;
        return wc(el) - [...el.querySelectorAll('[data-carry]')].reduce((a, x) => a + wc(x), 0);
      });
      expect(own, `Ep4 ${st.step}`).toBeLessThanOrEqual(30);
      e4Screens++;
    }
    // UI V4 (V3): "What your choices did" adds up to the bank change it shows, to the coin.
    if (await page.locator('[data-choices-did]').count()) {
      const sums = await page.locator('[data-choices-did]').evaluate((el) => {
        const num = (x: string) => Number(x.replace('−', '-').replace('+', '')) || 0;
        const rows = [...el.querySelectorAll('[data-did] > span:last-child')].map((x) => num(x.textContent ?? '0'));
        const total = num(el.querySelector('[data-did-total] > span:last-child')?.textContent ?? '0');
        const m = /Bank (-?\d+) to (-?\d+)/.exec(el.querySelector('[data-did-total]')?.textContent ?? '');
        return { rows: rows.reduce((a, b) => a + b, 0), total, change: m ? Number(m[2]) - Number(m[1]) : NaN };
      });
      expect(sums.rows).toBe(sums.total);
      expect(sums.total).toBe(sums.change);
      didSeen++;
    }
    // V17 (D-276): Episodes 2 to 5 open with "Your life so far" before the rules card.
    if (st.kind === 'INTRO' && (await page.locator('[data-bridge]').count())) {
      seenBridge.add(st.level);
      await expect(page.locator('[data-bridge-line="bank"]')).toBeVisible();
      await expect(page.locator('[data-bridge-line="score"]')).toBeVisible();
    } else if ((st.kind === 'INTRO' || st.kind === 'VALUES_REVEAL') && !(await page.locator('[data-challenge-offer]').count())) {
      seenHowto.add(st.level);
      await expect(page.locator(`[data-howto="${st.level}"]`)).toBeVisible();
    }
    // UI V4 (V1): no pop-ups in Play: no dialog, and nothing fixed on top that takes taps.
    expect(await page.locator('[role="dialog"], [data-call-confirm]').count()).toBe(0);
    const fixedOnTop = await page.evaluate(() =>
      [...document.querySelectorAll('body *')].filter((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return (cs.position === 'fixed' || cs.position === 'absolute') && cs.pointerEvents !== 'none' && Number(cs.zIndex) >= 20 && r.width > 0 && r.height > 0;
      }).length,
    );
    expect(fixedOnTop).toBe(0);
    // G1: the first "See the money" link opens the ledger in place (UI V4 V1), its lines listed, then closes.
    if (!ledgerSeen && (await page.locator('[data-ledger]').count())) {
      await page.locator('[data-ledger]').first().click();
      await expect(page.locator('[data-panel]')).toBeVisible();
      await expect(page.locator('[data-panel]')).toContainText('Living costs');
      expect(await page.locator('[role="dialog"]').count()).toBe(0);
      const p = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
      expect(p.sh).toBeLessThanOrEqual(p.ih);
      await page.locator('[data-panel-close]').click();
      await expect(page.locator('[data-panel]')).toHaveCount(0);
      ledgerSeen = true;
    }
    // V6 (D-220): the life opens with three optional challenges; take the first, and it shows at the end.
    if (await page.locator('[data-challenge-offer]').count()) {
      expect(await page.locator('[data-challenge]').count()).toBe(3);
      await page.locator('[data-challenge]').first().click();
      await page.getByRole('button', { name: 'Take it' }).click();
      challengeTaken = true;
      continue;
    }
    if (await page.locator('[data-played-like]').count()) expect(await page.locator('[data-challenge-end]').count()).toBe(1);
    if (await page.locator('[data-beat-next]').count()) {
      await page.locator('[data-beat-next]').first().click();
      continue;
    }
    const kind = await page.evaluate(() => (window as unknown as Veil).__veil.getState().game?.phase.kind);
    if (kind === 'RUN_DEBRIEF' || kind === 'END') {
      expect(ledgerSeen).toBe(true);
      await page.getByRole('button', { name: /Skip|See how you played/ }).click();
      continue;
    }
    await page.evaluate(() => {
      const w = window as unknown as Veil;
      const g0 = w.__veil.getState().game;
      w.__autoplay((g) => g !== g0);
    });
  }
  await expect(page.locator('[data-result-card]')).toBeVisible();
  expect([...seenHowto].sort()).toEqual([1, 2, 3, 4, 5]);
  expect([...seenBridge].sort()).toEqual([2, 3, 4, 5]);
  expect(didSeen).toBeGreaterThanOrEqual(10);
  expect(playedSeen).toBe(true);
  // V15 (D-264): Episode 1 of a life asks what you tell the table.
  expect(ep1Claim).toBe(true);
  expect(e4Screens).toBeGreaterThan(0);
  expect(challengeTaken).toBe(true);
  await expect(page.locator('[data-result-card]')).toContainText(/Challenge: .+\. (Done|Not done)\./);
  await expect(page.getByText('Just for fun. Not a diagnosis.')).toBeVisible();
  await expect(page.locator('[data-rival]')).toContainText('Rematch with the same seed?');
});
