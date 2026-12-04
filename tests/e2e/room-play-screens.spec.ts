// V14 (D-257, D-258, D-259): how Play looks in a room, without a room server. A dev hook plays a three-person
// room game in the page and shows one seat's view exactly as a room sends it (visibleState for that seat), with
// p1 as the host. Checked at 375 x 760: every episode's first decision screen and summary, and a life's end:
// no overflow, no raw copy key, everyone's guess beside the outcome, each record's guess count, and the
// end buttons (the host's "Same table again", the guests' line naming the host). The real room, with the
// server, is tests/e2e/multiplayer.spec.ts.
import { expect, test, type Page } from '@playwright/test';

type W = { __roomPreview(config: object, seat: string, until: string): string };
const humans = [
  { id: 'p1', name: 'Ana' },
  { id: 'p2', name: 'Ben' },
  { id: 'p3', name: 'Cai' },
];
const ANSWER: Record<number, string> = { 1: 'Peeked:', 2: 'Earned the most:', 3: 'Lied about their risk:', 4: 'Lied about training:', 5: 'Finished first:' };

async function preview(page: Page, config: object, seat: string, until: string) {
  const r = await page.evaluate(([c, s, u]) => (window as unknown as W).__roomPreview(c, s as string, u as string), [config, seat, until] as const);
  expect(r, r).not.toMatch(/^stuck/);
  return r;
}

async function fits(page: Page, what: string) {
  const text = await page.locator('body').innerText();
  expect(text, `${what}: ${text.slice(0, 200)}`).not.toMatch(/\b(play|room)\.[a-zA-Z]+\.[a-zA-Z]/);
  expect(text, `${what}: ${text.slice(0, 200)}`).not.toMatch(/\{[a-zA-Z]+\}/);
  await page.waitForTimeout(250);
  const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
  expect(d.sw, `${what}: width`).toBeLessThanOrEqual(d.cw);
  expect(d.sh, `${what}: height`).toBeLessThanOrEqual(d.ih);
}

/** Tap through the summary's own beats (client-side only) until its end buttons show. */
async function toFooter(page: Page) {
  for (let k = 0; k < 15; k++) {
    if ((await page.locator('[data-same-table], [data-wait-host]').count()) > 0) return;
    const next = page.locator('[data-beat-next]');
    if (await next.count()) await next.first().click();
    await page.waitForTimeout(150);
  }
}

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run at the phone size is enough.');
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('veil.play.opening.seen', '1');
  });
  await page.reload();
  await page.waitForFunction(() => '__roomPreview' in window);
  await page.evaluate(() => (window as unknown as { __veil: { getState(): { updateSettings(o: object): void } } }).__veil.getState().updateSettings({ reducedMotion: true }));
});

for (const level of [1, 2, 3, 4, 5]) {
  test(`room, Episode ${level}: a decision screen, and the summary for the host and a guest`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const config = { mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: `v14-room-${level}`, humans, skipCounterfactual: true };
    // A guest's first decision screen.
    await preview(page, config, 'p2', 'DECIDE');
    await fits(page, `Episode ${level} decision`);
    if (process.env.V14_SHOTS) await page.screenshot({ path: `${process.env.V14_SHOTS}/ep${level}-decide.png` });
    // The host's summary.
    await preview(page, config, 'p1', 'LEVEL_DEBRIEF');
    await toFooter(page);
    await expect(page.locator('[data-same-table]')).toBeVisible();
    await expect(page.locator('[data-wait-host]')).toHaveCount(0);
    const text = await page.evaluate(() => document.body.textContent ?? '');
    expect(text).toContain(ANSWER[level]);
    for (const n of ['Ana', 'Ben', 'Cai']) expect(text).toMatch(new RegExp(`${n}, [^:]+: (right|wrong)\\.`));
    await fits(page, `Episode ${level} host summary`);
    if (process.env.V14_SHOTS) await page.screenshot({ path: `${process.env.V14_SHOTS}/ep${level}-summary-host.png` });
    // A guest's summary: no button, a line naming the host.
    await preview(page, config, 'p3', 'LEVEL_DEBRIEF');
    await toFooter(page);
    await expect(page.locator('[data-wait-host]')).toContainText('Ana');
    await expect(page.locator('[data-same-table]')).toHaveCount(0);
    await fits(page, `Episode ${level} guest summary`);
    if (process.env.V14_SHOTS) await page.screenshot({ path: `${process.env.V14_SHOTS}/ep${level}-summary-guest.png` });
    // No device keeps a record from a room (D-255).
    expect(await page.evaluate(() => localStorage.getItem('veil.play.lastRecord.v1'))).toBeNull();
    expect(errors).toEqual([]);
  });
}

test('room, a whole life: the record under each podium counts guesses, and the end card has the room buttons', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const config = { mode: 'LIFE', ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: 'v14-room-life', humans, skipCounterfactual: true };
  // Episode 2's first decision: Episode 1's guesses are marked, so each person's record shows them.
  await preview(page, config, 'p2', 'DECIDE:TAX');
  const rec = page.locator('[data-record-guess]');
  for (let k = 0; k < 15 && !(await rec.count()); k++) {
    if (await page.locator('[data-beat-next]').count()) await page.locator('[data-beat-next]').first().click();
    await page.waitForTimeout(120);
  }
  await expect(rec.first()).toHaveAttribute('data-record-guess', /^[01]\/1$/);
  await fits(page, 'life, Episode 2 with guess records');
  if (process.env.V14_SHOTS) await page.screenshot({ path: `${process.env.V14_SHOTS}/life-records.png` });
  await preview(page, config, 'p1', 'END');
  await toFooter(page);
  await expect(page.locator('[data-same-table]')).toBeVisible();
  await expect(page.locator('[data-rematch]')).toHaveCount(0);
  if (process.env.V14_SHOTS) await page.screenshot({ path: `${process.env.V14_SHOTS}/life-end-host.png` });
  expect(errors).toEqual([]);
});
