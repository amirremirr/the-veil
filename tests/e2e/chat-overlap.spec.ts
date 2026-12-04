// V16 (D-270): room chat lines never overlap each other, a name or an avatar. Without a room server: a dev hook
// plays a four-person room game in the page (roomPreview), then 2, 3 or 4 of the people send a long line at the
// same moment (roomPreviewChat, through the room's own engine), and the stage shows them as new lines. Checked on
// each episode's first decision screen at 360 x 760, and at 1280 x 800 and 1920 x 1080: every pair of chat lines,
// and every chat line against every avatar and every name on the stage, must not intersect; every line is inside
// the viewport. Any overlap fails the test.
import { expect, test, type Page } from '@playwright/test';

type W = { __roomPreview(config: object, seat: string, until: string): string; __roomPreviewChat(lines: Array<{ from: string; text: string }>): number };
const humans = [
  { id: 'p1', name: 'Anastasia' },
  { id: 'p2', name: 'Benedikt' },
  { id: 'p3', name: 'Caitlin' },
  { id: 'p4', name: 'Dmitri' },
];
// Long lines (the 80-character limit) are the worst case.
const LONG = [
  'I peeked and I am telling you now that I am voting for the fair plan this round!',
  'Nobody believe Ana, she said the same thing last round and then voted the other!',
  'I have no idea what the others are doing but I will call the first lie I see.',
  'Short one.',
];

type Box = { x: number; y: number; w: number; h: number };
const hit = (a: Box, b: Box) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

async function boxes(page: Page, sel: string): Promise<Array<Box & { id: string }>> {
  return page.locator(sel).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, id: (e as HTMLElement).dataset.chatBubble ?? (e as HTMLElement).dataset.avatar ?? e.textContent ?? '' };
    }),
  );
}

async function check(page: Page, level: number, senders: number, what: string) {
  const r = await page.evaluate(
    ([c, s]) => (window as unknown as W).__roomPreview(c, s as string, 'DECIDE'),
    [{ mode: 'EPISODE', level, ruleset: 'PLAY', nPlayers: 4, difficulty: 'NORMAL', seed: `v16-overlap-${level}-${senders}-${page.viewportSize()!.width}`, botSamples: 30, skipCounterfactual: true, humans }, 'p1'] as const,
  );
  expect(r, r).toMatch(/^DECIDE/);
  await expect(page.locator('[data-cast-stage]')).toBeVisible();
  await page.waitForTimeout(200);
  const sent = await page.evaluate((lines) => (window as unknown as W).__roomPreviewChat(lines), humans.slice(0, senders).map((h, i) => ({ from: h.id, text: LONG[i] })));
  expect(sent, `${what}: lines taken`).toBe(senders);
  await expect(page.locator('[data-chat-bubble]'), what).toHaveCount(senders);
  await page.waitForTimeout(150);
  const lines = await boxes(page, '[data-chat-bubble]');
  const avatars = await boxes(page, '[data-avatar]');
  const names = await boxes(page, '[data-podium-name]');
  const vw = page.viewportSize()!.width;
  const vh = page.viewportSize()!.height;
  expect(avatars.length, `${what}: avatars`).toBe(4);
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i];
    expect(a.x >= -0.5 && a.x + a.w <= vw + 0.5 && a.y >= -0.5 && a.y + a.h <= vh + 0.5, `${what}: line ${a.id} inside the viewport ${JSON.stringify(a)}`).toBe(true);
    for (let j = i + 1; j < lines.length; j++) expect(hit(a, lines[j]), `${what}: lines ${a.id} and ${lines[j].id} overlap`).toBe(false);
    for (const b of avatars) expect(hit(a, b), `${what}: line ${a.id} over avatar ${b.id}`).toBe(false);
    for (const b of names) expect(hit(a, b), `${what}: line ${a.id} over name ${b.id}`).toBe(false);
  }
  const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(d.sw, `${what}: no horizontal scroll`).toBeLessThanOrEqual(d.cw);
}

for (const size of [
  { width: 360, height: 760 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
]) {
  test(`chat lines from 2, 3 and 4 people at once never overlap at ${size.width} x ${size.height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'Each size is set here; one project is enough.');
    test.setTimeout(240_000);
    await page.setViewportSize(size);
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('veil.play.opening.seen', '1');
    });
    await page.reload();
    await page.waitForFunction(() => '__roomPreviewChat' in window);
    await page.evaluate(() => (window as unknown as { __veil: { getState(): { updateSettings(o: object): void } } }).__veil.getState().updateSettings({ reducedMotion: true }));
    for (const level of size.width === 360 ? [1, 2, 3, 4, 5] : [1, 3])
      for (const n of [2, 3, 4]) {
        await check(page, level, n, `${size.width}x${size.height} Episode ${level}, ${n} senders`);
        if (process.env.V16_SHOTS && n === 4 && (level === 1 || level === 3)) await page.screenshot({ path: `${process.env.V16_SHOTS}/chat-strip-ep${level}-${size.width}x${size.height}.png` });
      }
  });
}
