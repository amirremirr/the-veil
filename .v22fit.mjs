// Scratch: the Episode 5 proposal, payment, vote and finale screens at 360 x 760 (deleted after use).
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5199';
const out = '/tmp/claude-0/s/977110227542/scratchpad';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
let worst = 0;
for (const mode of ['EPISODE', 'LIFE']) for (const n of [2, 3, 4]) for (const seed of ['fit-a', 'v22-b']) {
  const p = await (await b.newContext({ viewport: { width: 360, height: 760 } })).newPage();
  await p.goto(base + '/');
  await p.waitForFunction(() => !!window.__veil);
  await p.evaluate(({ mode, n, seed }) => window.__veil.getState().start({ mode, level: mode === 'LIFE' ? 1 : 5, ruleset: 'PLAY', nPlayers: n, difficulty: 'NORMAL', seed }), { mode, n, seed });
  for (const stepId of ['FAIR_2', 'LOBBY', 'VOTES']) {
    const r = await p.evaluate((s) => window.__autoplay((g) => g.levelIndex === 5 && g.phase.kind === 'DECIDE' && g.phase.step === s), stepId);
    if (!r.includes(stepId)) { console.log(mode, n, seed, stepId, 'not reached', r); continue; }
    await p.waitForTimeout(300);
    const h = await p.evaluate(() => document.getElementById('root').scrollHeight);
    const txt = await p.evaluate(() => (document.querySelector('[data-content]') || document.querySelector('main')).innerText.replace(/\s+/g, ' ').slice(0, 400));
    worst = Math.max(worst, h);
    console.log(mode, n, seed, stepId, 'height', h, h > 760 ? 'OVER' : '');
    if (stepId === 'LOBBY') {
      console.log('   ', txt);
      await p.screenshot({ path: `${out}/v22-pay-${mode}-${n}-${seed}.png` });
      // Pick the first chip to show the amounts too.
      const chip = p.locator('[data-pay] button').first();
      if (await chip.count()) { await chip.click(); await p.waitForTimeout(100); const h2 = await p.evaluate(() => document.getElementById('root').scrollHeight); worst = Math.max(worst, h2); console.log('    with amounts', h2, h2 > 760 ? 'OVER' : ''); await chip.click(); }
    }
  }
  await p.close();
}
console.log('worst', worst);
await b.close();
