// Three people in one room, each in their own browser context, against a local room server
// (`wrangler dev`, started by playwright.config.ts). The economics mode: one Level 1 round, two players vote,
// the third lets the 60-second timer run out; one player loses the connection and comes back.
// V14 (D-257 to D-261): a Play room, Episode 2 with a claim, a call and everyone's guesses, then "Same table again".
// V15 (D-265): chat in a Play room: two people send lines, each shows above its sender, the menu keeps the log,
// and a fourth line in one round is refused by the server.
// V22 (D-305): a Play room's Episode 5: two people propose, then each sees every change before choosing a payment,
// as the bots do. Solo and rooms run the same engine step (LOBBY).
import { expect, test, type Browser, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function newPlayer(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 760 } });
  const page = await ctx.newPage();
  return page;
}

async function noHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw);
}

test('three players: create, join by code, one round, a timeout, a dropped connection', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run is enough; every player already uses a 375 px phone viewport.');
  test.setTimeout(300_000);
  const [ana, ben, cai] = await Promise.all([newPlayer(browser), newPlayer(browser), newPlayer(browser)]);

  // Ana creates a room for Level 1.
  await ana.goto('/');
  await ana.getByRole('button', { name: 'Play with friends' }).click();
  await ana.getByLabel('Your name').fill('Ana');
  // V14 (D-257): Play is the first choice for a room; the economics mode is the second.
  await ana.getByRole('button', { name: /With the economics/ }).click();
  await ana.getByRole('button', { name: /One level/ }).click();
  await ana.getByRole('button', { name: /Behind the Veil/ }).click();
  await ana.getByRole('button', { name: 'Create room' }).click();
  const codeEl = ana.locator('[data-room-code]');
  await expect(codeEl).toHaveText(/^[A-Z]{4}$/);
  const code = (await codeEl.textContent())!;
  await expect(ana.getByRole('button', { name: 'Copy invite link' })).toBeVisible();
  await expect(ana.getByText('Computer player')).toHaveCount(3);
  await noHorizontalScroll(ana);

  // Ben joins with the share link (code filled in), Cai types the code.
  await ben.goto(`/?room=${code}`);
  await expect(ben.getByLabel('Room code')).toHaveValue(code);
  await ben.getByLabel('Your name').fill('Ben');
  await ben.getByRole('button', { name: 'Join room' }).click();
  await cai.goto('/');
  await cai.getByRole('button', { name: 'Play with friends' }).click();
  await cai.getByRole('button', { name: 'Join a room' }).click();
  await cai.getByLabel('Room code').fill(code.toLowerCase());
  await cai.getByLabel('Your name').fill('Cai');
  await cai.getByRole('button', { name: 'Join room' }).click();
  for (const p of [ana, ben, cai]) await expect(p.locator('[data-seats] li')).toHaveCount(4);
  await expect(ana.getByText('Computer player')).toHaveCount(1);
  await expect(ben.getByText('Waiting for Ana to start the game.')).toBeVisible();
  await expect(ben.getByRole('button', { name: 'Start the game' })).toHaveCount(0);

  await ana.getByRole('button', { name: 'Start the game' }).click();

  // Level intro: everyone presses Ready (V10, D-231: no values card screen).
  for (let screen = 0; screen < 1; screen++) {
    for (const p of [ana, ben, cai]) {
      await expect(p.locator('[data-countdown]')).toBeVisible();
      await p.getByRole('button', { name: 'Ready', exact: true }).click();
    }
  }

  // Round 1: Ana and Ben vote; Cai waits. The talk stays open for Cai.
  for (const p of [ana, ben, cai]) await expect(p.getByRole('heading', { name: 'What others said' })).toBeVisible();
  await ana.getByRole('button', { name: /Safety Net/ }).click();
  await ana.getByRole('button', { name: 'Vote', exact: true }).click();
  await expect(ana.locator('[data-locked-in]')).toContainText('locked in');
  await expect(ana.locator('[data-locked-in]')).toContainText('Waiting for 2 players');
  await expect(cai.getByText('Locked in', { exact: false }).first()).toBeVisible();
  // Cai can still talk after Ana locked in.
  await cai.getByRole('button', { name: 'Reply' }).first().click();
  await cai.getByRole('button', { name: 'Just chat' }).click();
  await cai.getByRole('button', { name: 'Send' }).click();
  await cai.getByRole('button', { name: 'Back to my choice' }).click();
  await expect(ana.getByText('Have you considered that I am right?').locator('visible=true').first()).toBeVisible();
  await ben.getByRole('button', { name: /No Tax/ }).click();
  await ben.getByRole('button', { name: 'Vote', exact: true }).click();
  await expect(ben.locator('[data-locked-in]')).toContainText('Waiting for 1 player');

  // Cai never votes: after 60 seconds the computer chooses, and everyone sees the results.
  for (const p of [ana, ben, cai]) await expect(p.getByText('Winning rule', { exact: false }).first()).toBeVisible({ timeout: 75_000 });
  await noHorizontalScroll(cai);

  // Results: Ana presses Ready and waits for the other two.
  await ana.getByRole('button', { name: 'Ready', exact: true }).click();
  await expect(ana.locator('[data-waiting]')).toHaveText('Waiting for 2 players');

  // Ben loses the connection for a few seconds, then comes back to the same seat.
  await ben.evaluate(() => (window as unknown as { __roomDrop: (ms: number) => void }).__roomDrop(4000));
  await expect(ben.locator('[data-connection="lost"]')).toBeVisible();
  await expect(ben.locator('[data-connection="restored"]')).toBeVisible({ timeout: 15_000 });
  await expect(ben.getByText('Winning rule', { exact: false }).first()).toBeVisible();

  // A reload also keeps the seat (the seat token is stored for this room).
  await cai.reload();
  await expect(cai.getByText('Winning rule', { exact: false }).first()).toBeVisible({ timeout: 15_000 });

  await ben.getByRole('button', { name: 'Ready', exact: true }).click();
  await cai.getByRole('button', { name: 'Ready', exact: true }).click();
  for (const p of [ana, ben, cai]) await expect(p.getByText('Round 2 of 3')).toBeVisible();
  await noHorizontalScroll(ana);

  // The game code (seed) is never on screen during online play.
  for (const p of [ana, ben, cai]) {
    await expect(p.locator('body')).not.toContainText(`room-${code}`);
    await expect(p.locator('[data-seed]')).toHaveCount(0);
  }

  // A slow answer from the server: "Thinking..." in the top bar, and the main button cannot be tapped twice.
  await ana.evaluate(() => (window as unknown as { __roomDelay: (ms: number) => void }).__roomDelay(1500));
  await ana.getByRole('button', { name: /Safety Net/ }).click();
  const vote = ana.getByRole('button', { name: 'Vote', exact: true });
  await vote.click();
  await expect(vote).toBeDisabled();
  await expect(ana.locator('header [data-thinking="on"]')).toHaveText('Thinking...');
  await expect(ana.getByRole('status').filter({ hasText: 'Thinking...' })).toHaveAttribute('aria-live', 'polite');
  await expect(ana.locator('[data-locked-in]')).toBeVisible({ timeout: 10_000 });
  await expect(ana.locator('[data-thinking="on"]')).toHaveCount(0);
  await ana.evaluate(() => (window as unknown as { __roomDelay: (ms: number) => void }).__roomDelay(0));

  // Finish the level: everyone votes in rounds 2 and 3 and presses Ready on the results.
  for (let round = 2; round <= 3; round++) {
    for (const p of round === 2 ? [ben, cai] : [ana, ben, cai]) {
      await p.getByRole('button', { name: /Limit the Gap/ }).click();
      await p.getByRole('button', { name: 'Vote', exact: true }).click();
    }
    for (const p of [ana, ben, cai]) await expect(p.getByText('Winning rule', { exact: false }).first()).toBeVisible();
    for (const p of [ana, ben, cai]) await p.getByRole('button', { name: 'Ready', exact: true }).click();
  }

  // The level summary is the last screen: every card is public, so the game code is shown.
  await expect(ana.locator('[data-debrief-actions]')).toBeVisible();
  await ana.getByRole('button', { name: 'Show details' }).click();
  await expect(ana.getByText(`Game code: room-${code}-`, { exact: false })).toBeVisible();
  // V13 (D-255): a room stores nothing about anyone across sessions: no player's device keeps a claim record.
  for (const p of [ana, ben, cai]) expect(await p.evaluate(() => localStorage.getItem('veil.play.lastRecord.v1'))).toBeNull();
});

type RoomView = {
  viewer: string;
  levelIndex: number;
  round: number;
  phase: { kind: string; step?: string };
  players: Array<{ id: string; isHuman: boolean; name: string }>;
  play?: {
    predictions?: Array<{ pid: string; pick: string; right?: boolean; truth?: string }>;
    guesses?: Record<string, { guessed: number; right: number }>;
    remembered?: Record<string, { made: number; kept: number }>;
    calls?: Array<{ caller: string; target: string; lie: boolean; stake?: number }>;
    chat?: Array<{ id: number; from: string; text: string; level: number; round: number }>;
    chatLeft?: number;
    record?: Record<string, { made: number; kept: number }>;
    trail?: unknown[];
  };
};
type RW = { __room: { getState(): { view: RoomView | null; yourSeat: string | null } }; __roomNext(script: Record<string, unknown>): string };
const roomView = (p: Page) => p.evaluate(() => (window as unknown as RW).__room.getState().view);

test('a Play room: three people play Episode 2 with a claim, a call and guesses, then the same table again', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run is enough; every player already uses a 375 px phone viewport.');
  test.setTimeout(300_000);
  const [ana, ben, cai] = await Promise.all([newPlayer(browser), newPlayer(browser), newPlayer(browser)]);

  // Ana creates a Play room: one episode (First Job), 4 seats, Normal. Play is already chosen.
  await ana.goto('/');
  await ana.getByRole('button', { name: 'Play with friends' }).click();
  await ana.getByLabel('Your name').fill('Ana');
  await expect(ana.locator('[data-room-game="PLAY"]')).toHaveAttribute('aria-pressed', 'true');
  await ana.locator('[data-room-mode="EPISODE"]').click();
  await ana.locator('[data-room-episode="2"]').click();
  await ana.locator('[data-room-seats="4"]').click();
  await noHorizontalScroll(ana);
  await ana.getByRole('button', { name: 'Create room' }).click();
  const codeEl = ana.locator('[data-room-code]');
  await expect(codeEl).toHaveText(/^[A-Z]{4}$/);
  const code = (await codeEl.textContent())!;
  await expect(ana.getByText('Episode 2: First Job', { exact: false })).toBeVisible();
  for (const [p, n] of [[ben, 'Ben'], [cai, 'Cai']] as const) {
    await p.goto(`/?room=${code}`);
    await p.getByLabel('Your name').fill(n);
    await p.getByRole('button', { name: 'Join room' }).click();
  }
  for (const p of [ana, ben, cai]) await expect(p.locator('[data-seats] li')).toHaveCount(4);
  await ana.getByRole('button', { name: 'Start the game' }).click();
  for (const p of [ana, ben, cai]) await expect.poll(async () => (await roomView(p))?.levelIndex).toBe(2);
  // The Play look, as in solo Play.
  for (const p of [ana, ben, cai]) await expect(p.locator('html')).toHaveAttribute('data-ruleset', 'play');
  const first = (await roomView(ana))!;
  const seats = first.players.map((x) => x.id);
  const bot = first.players.find((x) => !x.isHuman)!.id;
  expect(first.players.filter((x) => x.isHuman).map((x) => x.id)).toEqual(['p1', 'p2', 'p3']);

  // Scripted choices, sent through the store's act as the buttons send them. Ana (p1) works 1 hour and says
  // she worked a lot (a lie); Ben (p2) calls her on the prize vote with a large stake. Each person guesses who
  // earns the most on the first hours screen (the guess rides on that decision, as the guess row sends it).
  const effort = (claim: string) => ({ effort: claim === 'LOT' ? 1 : 5, claim, gift: null });
  const scripts: Array<[Page, Record<string, unknown>]> = [
    [ana, { TAX: 0.4, EFFORT: { __guess: 'p2', d: effort('LOT') }, PRIZE: bot }],
    [ben, { TAX: 0.2, EFFORT: { __guess: 'p1', d: effort('SOME') }, PRIZE: { vote: bot, call: 'p1#L' } }],
    [cai, { TAX: 0.4, EFFORT: { __guess: bot, d: effort('LOT') }, PRIZE: 'p1' }],
  ];
  // Rounds 2 and 3: the same choices without the guess (a guess is offered once).
  let done = false;
  // 1,500 steps: a whole Episode 2 needed about 612 in a local run; the test timeout still caps the loop.
  for (let k = 0; k < 1500 && !done; k++) {
    for (const [p, sc] of scripts) {
      const v = await roomView(p);
      // Stop at the summary (pressing Ready there would move past it).
      if (v && (v.phase.kind === 'LEVEL_DEBRIEF' || v.phase.kind === 'END')) continue;
      const plain = v && v.round > 1 ? { ...sc, EFFORT: (sc.EFFORT as { d: unknown }).d } : sc;
      await p.evaluate((x) => (window as unknown as RW).__roomNext(x), plain);
    }
    await ana.waitForTimeout(60);
    const vs = await Promise.all([ana, ben, cai].map(roomView));
    done = vs.every((v) => v && (v.phase.kind === 'LEVEL_DEBRIEF' || v.phase.kind === 'END'));
  }
  expect(done, 'the episode reached its summary on every device').toBe(true);

  // The claim and the call happened, and every seat sees the call (calls are public).
  const end = await Promise.all([ana, ben, cai].map(roomView));
  for (const v of end) expect(v!.play!.calls!.some((c) => c.caller === 'p2' && c.target === 'p1' && c.lie && c.stake === 20)).toBe(true);
  // Ana's record on her avatar: her claims, checked (Episode 2 claims are always checked).
  expect(end[1]!.play!.record!.p1.made).toBeGreaterThan(0);
  // D-258: after the result every player's guess is shown next to the outcome, and each record counts it.
  for (const v of end) {
    expect(v!.play!.predictions!.map((x) => x.pid).sort()).toEqual(['p1', 'p2', 'p3']);
    for (const x of v!.play!.predictions!) expect(typeof x.truth).toBe('string');
    expect(Object.keys(v!.play!.guesses!).sort()).toEqual(['p1', 'p2', 'p3']);
    for (const id of ['p1', 'p2', 'p3']) expect(v!.play!.guesses![id].guessed).toBe(1);
  }
  for (const p of [ana, ben, cai]) {
    const text = await p.evaluate(() => document.body.textContent ?? '');
    expect(text).toContain('Earned the most:');
    for (const n of ['Ana', 'Ben', 'Cai']) expect(text).toContain(n);
    await noHorizontalScroll(p);
  }
  // Private until marked: a guess from another seat never reached a device before the summary (the unit test
  // room-privacy.test.ts checks every message); here, each device holds only this seat's own trail.
  for (const [p, id] of [[ana, 'p1'], [ben, 'p2'], [cai, 'p3']] as const) expect((await roomView(p))!.viewer).toBe(id);

  // "Same table again": only the host has the button; the others see who can start it.
  await expect(ben.locator('[data-wait-host]')).toContainText('Ana');
  await expect(ben.locator('[data-same-table]')).toHaveCount(0);
  await ana.locator('[data-same-table]').click();
  for (const p of [ana, ben, cai]) await expect.poll(async () => (await roomView(p))?.phase.kind, { timeout: 15_000 }).not.toBe('LEVEL_DEBRIEF');
  const again = (await roomView(ben))!;
  expect(again.levelIndex).toBe(2);
  expect(again.players.map((x) => x.id)).toEqual(seats);
  // The bots remember Ana's record from the game just played; the guess records carry on in this room.
  expect(again.play!.remembered?.p1).toEqual(end[1]!.play!.record!.p1);
  expect(again.play!.guesses).toEqual(end[1]!.play!.guesses);
  // A room stores nothing about anyone on a device across sessions (D-255).
  for (const p of [ana, ben, cai]) expect(await p.evaluate(() => localStorage.getItem('veil.play.lastRecord.v1'))).toBeNull();
  // The game code (seed) is never on screen during online play.
  for (const p of [ana, ben, cai]) await expect(p.locator('body')).not.toContainText(`room-${code}`);
});

test('V22 a Play room finale: both people see every change before they choose a payment', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run is enough; every player already uses a 375 px phone viewport.');
  test.setTimeout(300_000);
  const [ana, ben] = await Promise.all([newPlayer(browser), newPlayer(browser)]);
  await ana.goto('/');
  await ana.getByRole('button', { name: 'Play with friends' }).click();
  await ana.getByLabel('Your name').fill('Ana');
  await ana.locator('[data-room-mode="EPISODE"]').click();
  await ana.locator('[data-room-episode="5"]').click();
  await ana.locator('[data-room-seats="3"]').click();
  await ana.getByRole('button', { name: 'Create room' }).click();
  const code = (await ana.locator('[data-room-code]').textContent())!;
  await ben.goto(`/?room=${code}`);
  await ben.getByLabel('Your name').fill('Ben');
  await ben.getByRole('button', { name: 'Join room' }).click();
  for (const p of [ana, ben]) await expect(p.locator('[data-seats] li')).toHaveCount(3);
  await ana.getByRole('button', { name: 'Start the game' }).click();
  for (const p of [ana, ben]) await expect.poll(async () => (await roomView(p))?.levelIndex).toBe(5);

  // Ana (p1) and Ben (p2) each propose a different change. A payment sent with a proposal would be refused by the
  // engine, so the proposal carries none.
  const props: Array<[Page, Record<string, unknown>]> = [
    [ana, { VEIL: { t: 0.3, F: 40 }, FAIR_2: { proposal: { t: 0.1, F: 25 } }, VOTES: { votes: { p1: true, p2: false } } }],
    [ben, { VEIL: { t: 0.3, F: 40 }, FAIR_2: { proposal: { t: 0.5, F: 55 } }, VOTES: { votes: { p1: false, p2: true } } }],
  ];
  const at = async (step: string) => (await Promise.all([ana, ben].map(roomView))).every((v) => v?.phase.kind === 'DECIDE' && v.phase.step === step);
  for (let k = 0; k < 400 && !(await at('LOBBY')); k++) {
    for (const [p, sc] of props) await p.evaluate((x) => (window as unknown as RW).__roomNext(x), sc);
    await ana.waitForTimeout(60);
  }
  expect(await at('LOBBY'), 'both reached the payment step').toBe(true);
  // The payment step comes after every proposal: each person sees the other's change, and the bot's, if any.
  await expect(ana.locator('[data-pay-ballot]')).toContainText('Ben 50%');
  await expect(ben.locator('[data-pay-ballot]')).toContainText('Ana 10%');
  for (const p of [ana, ben]) {
    await expect(p.locator('[data-pay]')).toBeVisible();
    await noHorizontalScroll(p);
    expect(await p.evaluate(() => document.getElementById('root')!.scrollHeight)).toBeLessThanOrEqual(760);
  }
  // The loop above sends in bursts; let the server's 5-messages-a-second limit (LIMITS.MESSAGES_PER_SECOND) pass.
  await ana.waitForTimeout(2500);
  // Ana pays Ben 20 on the screen; Ben pays nobody.
  await ana.locator('[data-pay] button', { hasText: 'Ben' }).click();
  await ana.getByRole('group', { name: 'Amount' }).getByRole('button', { name: '20', exact: true }).click();
  await ana.getByRole('button', { name: /^Pay Ben 20/ }).click();
  await ben.getByRole('button', { name: "Don't pay anyone" }).click();
  let done = false;
  let last: string[] = [];
  for (let k = 0; k < 600 && !done; k++) {
    last = [];
    for (const [p, sc] of props) {
      const v = await roomView(p);
      if (v && (v.phase.kind === 'LEVEL_DEBRIEF' || v.phase.kind === 'END')) continue;
      last.push(`${v?.phase.kind}:${v?.phase.step ?? ''} ${await p.evaluate((x) => (window as unknown as RW).__roomNext(x), sc)}`);
    }
    await ana.waitForTimeout(60);
    done = (await Promise.all([ana, ben].map(roomView))).every((v) => v && (v.phase.kind === 'LEVEL_DEBRIEF' || v.phase.kind === 'END'));
  }
  expect(done, `the finale reached its summary on both devices (last: ${last.join(' | ')})`).toBe(true);
  for (const p of [ana, ben]) {
    const lv = ((await roomView(p)) as unknown as { levelView: { lobby: Record<string, { donateTo: string | null; amount: number }> } }).levelView;
    expect(lv.lobby.p1).toMatchObject({ donateTo: 'p2', amount: 20 });
    expect(lv.lobby.p2.amount).toBe(0);
  }
});

/** Two people in a Play room (Episode 1, 3 seats), both on the first decision screen. */
async function chatRoom(browser: Browser): Promise<[Page, Page]> {
  const [ana, ben] = await Promise.all([newPlayer(browser), newPlayer(browser)]);
  await ana.goto('/');
  await ana.getByRole('button', { name: 'Play with friends' }).click();
  await ana.getByLabel('Your name').fill('Ana');
  await expect(ana.locator('[data-room-game="PLAY"]')).toHaveAttribute('aria-pressed', 'true');
  await ana.locator('[data-room-mode="EPISODE"]').click();
  await ana.locator('[data-room-episode="1"]').click();
  await ana.locator('[data-room-seats="3"]').click();
  await ana.getByRole('button', { name: 'Create room' }).click();
  const code = (await ana.locator('[data-room-code]').textContent())!;
  await ben.goto(`/?room=${code}`);
  await ben.getByLabel('Your name').fill('Ben');
  await ben.getByRole('button', { name: 'Join room' }).click();
  for (const p of [ana, ben]) await expect(p.locator('[data-seats] li')).toHaveCount(3);
  await ana.getByRole('button', { name: 'Start the game' }).click();
  // Both move on (Ready) to the first decision screen; nothing is decided there.
  for (let k = 0; k < 200; k++) {
    const vs = await Promise.all([ana, ben].map(roomView));
    if (vs.every((v) => v?.phase.kind === 'DECIDE')) break;
    for (const p of [ana, ben]) await p.evaluate(() => (window as unknown as RW).__roomNext({}));
    await ana.waitForTimeout(80);
  }
  for (const p of [ana, ben]) expect((await roomView(p))!.phase.kind).toBe('DECIDE');
  return [ana, ben];
}

test('a Play room chat: two people talk on a decision screen; a fourth line in a round is refused', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run is enough; every player already uses a 375 px phone viewport.');
  test.setTimeout(180_000);
  const [ana, ben] = await chatRoom(browser);
  const round = (await roomView(ana))!.round;

  const say = async (p: Page, text: string) => {
    await p.locator('[data-chat-open]').click();
    await p.locator('[data-chat-input]').fill(text);
    await p.locator('[data-chat-send]').click();
    await expect(p.locator('[data-chat-form]')).toHaveCount(0);
  };
  // Ana speaks: Ben sees it on the stage's chat strip.
  await expect(ana.locator('[data-chat-left]')).toHaveAttribute('data-chat-left', '3');
  await say(ana, 'Hello from Ana');
  await expect(ben.locator('[data-chat-bubble="p1"]')).toContainText('Hello from Ana');
  if (process.env.V15_SHOTS) await ben.screenshot({ path: `${process.env.V15_SHOTS}/chat-bubble-375.png` });
  // Ben answers: Ana sees it on the strip.
  await say(ben, 'Hi Ana, I vote fair');
  await expect(ana.locator('[data-chat-bubble="p2"]')).toContainText('Hi Ana, I vote fair');
  // At most 80 characters: the box takes no more.
  await ana.locator('[data-chat-open]').click();
  await ana.locator('[data-chat-input]').fill('x'.repeat(100));
  await expect(ana.locator('[data-chat-input]')).toHaveValue('x'.repeat(80));
  await ana.locator('[data-chat-input]').fill('Second line');
  await ana.locator('[data-chat-send]').click();
  await say(ana, 'Third line');
  // Three lines this round: the page offers no fourth.
  await expect(ana.locator('[data-chat-left]')).toHaveAttribute('data-chat-left', '0');
  await ana.locator('[data-chat-open]').click();
  await expect(ana.locator('[data-chat-none]')).toBeVisible();
  await expect(ana.locator('[data-chat-send]')).toHaveCount(0);
  await ana.keyboard.press('Escape');
  // A fourth line sent anyway (past the page's own limit) is refused by the server's engine. Wait past the
  // connection's rate limit (5 messages a second) first, so the refusal is the chat limit and not the rate limit.
  await ana.waitForTimeout(1200);
  await ana.evaluate(() => (window as unknown as { __room: { setState(x: object): void } }).__room.setState({ error: null }));
  await ana.evaluate(() => (window as unknown as { __roomChat(t: string): void }).__roomChat('Fourth line'));
  await expect.poll(() => ana.evaluate(() => (window as unknown as { __room: { getState(): { error: string | null } } }).__room.getState().error)).toBe('INVALID_ACTION');
  // V16 (D-268): the sheet says the line was not sent, and why.
  await ana.locator('[data-chat-open]').click();
  await expect(ana.locator('[data-chat-failed="NO_LINES"]')).toContainText('Not sent. Try again.');
  await expect(ana.locator('[data-chat-failed="NO_LINES"]')).toContainText('You used your 3 messages this round.');
  await ana.keyboard.press('Escape');
  for (const p of [ana, ben]) {
    const v = (await roomView(p))!;
    expect(v.round).toBe(round);
    expect(v.play!.chat!.filter((c) => c.from === 'p1').map((c) => c.text)).toEqual(['Hello from Ana', 'Second line', 'Third line']);
  }
  expect((await roomView(ben))!.play!.chatLeft).toBe(2);
  // The menu keeps the whole log.
  await ben.getByRole('button', { name: 'Menu', exact: true }).click();
  const log = ben.locator('[data-menu-chat]');
  for (const x of ['Hello from Ana', 'Hi Ana, I vote fair', 'Second line', 'Third line']) await expect(log).toContainText(x);
  await expect(log).not.toContainText('Fourth line');
  await noHorizontalScroll(ben);
  await ben.keyboard.press('Escape');
  // A bubble shows for a few seconds, then goes.
  await expect(ben.locator('[data-chat-bubble]')).toHaveCount(0, { timeout: 15_000 });
  await noHorizontalScroll(ana);
});

type RS = {
  __room: { getState(): { status: string; chatSend: { cid: string; state: string } | null; chatDraft: string; view: RoomView | null }; setState(x: object): void };
  __roomDrop(ms: number): void;
  __roomChat(t: string): boolean;
};
const linesFrom = async (p: Page, seat: string, text: string) => ((await roomView(p))!.play!.chat ?? []).filter((c) => c.from === seat && c.text === text).length;

test('V16 chat delivery: no connection keeps the draft; after reconnecting, a retry arrives exactly once', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One run is enough; every player already uses a 375 px phone viewport.');
  test.setTimeout(180_000);
  const [ana, ben] = await chatRoom(browser);
  const TEXT = 'Are you still there?';
  await ana.locator('[data-chat-open]').click();
  await ana.locator('[data-chat-input]').fill(TEXT);
  // The connection drops (and stays away for 4 seconds) before Ana presses Send.
  await ana.evaluate(() => (window as unknown as RS).__roomDrop(4000));
  await expect.poll(() => ana.evaluate(() => (window as unknown as RS).__room.getState().status)).toBe('lost');
  await ana.locator('[data-chat-send]').click();
  // Not sent: the sheet stays open, the draft stays, a short plain message says so.
  await expect(ana.locator('[data-chat-failed="OFFLINE"]')).toContainText('Not sent. Try again.');
  await expect(ana.locator('[data-chat-input]')).toHaveValue(TEXT);
  expect(await linesFrom(ben, 'p1', TEXT)).toBe(0);
  // The connection comes back; Ana presses Send again.
  await expect.poll(() => ana.evaluate(() => (window as unknown as RS).__room.getState().status), { timeout: 20_000 }).toBe('open');
  await expect.poll(async () => (await roomView(ana))?.phase.kind, { timeout: 10_000 }).toBe('DECIDE');
  await ana.locator('[data-chat-send]').click();
  // Confirmed by the server: the sheet closes and the draft is cleared.
  await expect(ana.locator('[data-chat-form]')).toHaveCount(0);
  expect(await ana.evaluate(() => (window as unknown as RS).__room.getState().chatDraft)).toBe('');
  await expect(ben.locator('[data-chat-bubble="p1"]')).toContainText(TEXT);
  await expect.poll(() => linesFrom(ben, 'p1', TEXT)).toBe(1);
  await ana.waitForTimeout(1500);
  for (const p of [ana, ben]) expect(await linesFrom(p, 'p1', TEXT)).toBe(1);
  expect((await roomView(ana))!.play!.chatLeft).toBe(2);

  // The server's answer is lost (as if the connection dropped right after the line arrived): the page thinks the
  // line was not sent and Ana retries. The retry carries the same id, so the line is still there once.
  const cid = ((await roomView(ana))!.play!.chat ?? []).find((c) => c.from === 'p1' && c.text === TEXT) as { cid?: string } | undefined;
  expect(cid?.cid).toBeTruthy();
  await ana.evaluate(([c, x]) => (window as unknown as RS).__room.setState({ chatSend: { cid: c, text: x, state: 'failed', reason: 'NO_ANSWER' }, chatDraft: x, chatOpen: true }), [cid!.cid!, TEXT] as const);
  await expect(ana.locator('[data-chat-failed="NO_ANSWER"]')).toBeVisible();
  await ana.waitForTimeout(1100);
  await ana.locator('[data-chat-send]').click();
  await expect(ana.locator('[data-chat-form]')).toHaveCount(0);
  await ana.waitForTimeout(1000);
  for (const p of [ana, ben]) expect(await linesFrom(p, 'p1', TEXT)).toBe(1);
  expect((await roomView(ana))!.play!.chatLeft).toBe(2);

  // V16 (D-269): Ben mutes Ana on his device: her next line is hidden on his screen only.
  await ben.locator('[data-chat-open]').click();
  await ben.locator('[data-chat-mute="p1"]').click();
  await expect(ben.locator('[data-chat-mute="p1"]')).toHaveAttribute('aria-pressed', 'true');
  await ben.keyboard.press('Escape');
  await ana.locator('[data-chat-open]').click();
  await ana.locator('[data-chat-input]').fill('Muted line');
  await ana.locator('[data-chat-send]').click();
  await expect(ana.locator('[data-chat-form]')).toHaveCount(0);
  await expect.poll(() => linesFrom(ben, 'p1', 'Muted line')).toBe(1);
  await ben.waitForTimeout(300);
  await expect(ben.locator('[data-chat-bubble="p1"]')).toHaveCount(0);
  await ben.locator('[data-chat-open]').click();
  await expect(ben.locator('[data-chat-hidden]')).toBeVisible();
  await expect(ben.getByRole('dialog')).not.toContainText('Muted line');
  await ben.keyboard.press('Escape');
  // Ana's screen still shows her own line; nothing tells her she is muted.
  await expect(ana.locator('[data-chat-bubble="p1"]')).toContainText('Muted line');

  // The host turns chat off for the room: the chat button goes on both screens, and a line is refused. (Ana's
  // dropped connection passed the host to Ben, as a drop always does, so the host is whoever the room says.)
  const hostSeat = await ana.evaluate(() => (window as unknown as { __room: { getState(): { host: string | null } } }).__room.getState().host);
  const [host, guest] = hostSeat === 'p1' ? [ana, ben] : [ben, ana];
  const guestSeat = hostSeat === 'p1' ? 'p2' : 'p1';
  await host.getByRole('button', { name: 'Menu', exact: true }).click();
  await host.locator('[data-chat-host="on"]').click();
  await expect(host.locator('[data-chat-off]')).toBeVisible();
  await host.keyboard.press('Escape');
  for (const p of [ana, ben]) await expect(p.locator('[data-chat-open]')).toHaveCount(0);
  await guest.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(guest.locator('[data-chat-off]')).toContainText('The host turned it off.');
  await expect(guest.locator('[data-chat-host]')).toHaveCount(0);
  await guest.keyboard.press('Escape');
  await guest.waitForTimeout(1100);
  await guest.evaluate(() => (window as unknown as RS).__roomChat('Sneaky line'));
  await expect.poll(() => guest.evaluate(() => (window as unknown as RS).__room.getState().chatSend?.state)).toBe('failed');
  expect(await linesFrom(host, guestSeat, 'Sneaky line')).toBe(0);
  // And back on.
  await host.getByRole('button', { name: 'Menu', exact: true }).click();
  await host.locator('[data-chat-host="off"]').click();
  await host.keyboard.press('Escape');
  for (const p of [ana, ben]) await expect(p.locator('[data-chat-open]')).toHaveCount(1);
});
