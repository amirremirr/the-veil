// Phone-width walkthrough of a full run, one human screen at a time.
// Usage: npm run walkthrough -- [--width 375] [--seed playtest-1] [--save walkthrough-after.txt]
//        npm run walkthrough -- --ruleset PLAY --episode 3   (a Play episode; P1 has Episode 3 only)
// Uses an installed browser via PW_CHANNEL (default msedge) when Playwright's bundled Chromium is missing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const width = Number(arg('width', '375'));
const height = Number(arg('height', '760'));
const seed = arg('seed', 'playtest-1');
const save = arg('save', '');
const ruleset = arg('ruleset', 'STUDY');
const episode = Number(arg('episode', '3'));
// --mode LIFE plays a whole Play life (D-155).
const playMode = arg('mode', 'EPISODE');
// D-141, D-145: Play tables of 2 to 4 seats, at any difficulty, with an optional stage name (D-146).
const players = Number(arg('players', '4'));
const difficulty = arg('difficulty', 'NORMAL');
const humanName = arg('name', '');
// V23 (D-307): the finale's version: old (main's), ballots, offers (ballots and offers), new (all three).
const finale = arg('finale', '');
const FINALE = { old: null, ballots: { reactive: true, ballots: true, offers: false, calls: false }, offers: { reactive: true, ballots: true, offers: true, calls: false }, new: { reactive: true, ballots: true, offers: true, calls: true } };
const outDir = ruleset === 'PLAY' ? (arg('mode', 'EPISODE') === 'LIFE' ? 'walkthrough-out/life' : 'walkthrough-out/play') : 'walkthrough-out';
mkdirSync(outDir, { recursive: true });

const server = await createServer({ server: { port: 5188, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];

async function launch() {
  const channel = process.env.PW_CHANNEL;
  try {
    if (process.env.PW_EXECUTABLE) return await chromium.launch({ executablePath: process.env.PW_EXECUTABLE });
    return await chromium.launch(channel ? { channel } : {});
  } catch {
    return await chromium.launch({ channel: 'msedge' });
  }
}
const browser = await launch();
const page = await browser.newPage({ viewport: { width, height } });
await page.goto(url);
await page.evaluate(() => localStorage.clear());
// --hints on: a first-time player's screens, with the first-time hint lines (UI V4 V1).
if (arg('hints', '') === 'on') await page.evaluate(() => localStorage.setItem('veil.play.coach', '1'));
await page.reload();
await page.waitForFunction(() => '__autoplay' in window);
// Play's opening cards (D-139): --opening fresh shows them as a first-time player would, --opening seen
// marks them seen first and checks they stay away. Without the flag the walkthrough starts the game directly.
const opening = arg('opening', '');
const openingLines = [];
if (ruleset === 'PLAY' && opening) {
  if (opening === 'seen') await page.evaluate(() => localStorage.setItem('veil.play.opening.seen', '1'));
  await page.evaluate(() => {
    const st = window.__veil.getState();
    st.updateSettings({ reducedMotion: true });
    st.go('playMode');
  });
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(200);
    const o = await page.evaluate(() => {
      const el = document.querySelector('[data-opening]');
      const root = el || document.getElementById('root');
      return {
        card: el ? el.getAttribute('data-opening') : null,
        words: (root.innerText || '').trim().split(/\s+/).filter(Boolean).length,
        // The cards are a fixed overlay: measure the card itself, not the page behind it.
        height: el ? el.scrollHeight : document.documentElement.scrollHeight,
        tall: el ? el.scrollHeight > window.innerHeight : document.documentElement.scrollHeight > window.innerHeight,
        title: document.querySelector('h1')?.innerText ?? '',
      };
    });
    if (!o.card) {
      openingLines.push(`Open  ${opening === 'seen' ? 'no cards (already seen); ' : ''}screen "${o.title}"`);
      break;
    }
    await page.screenshot({ path: `${outDir}/000-opening-${o.card}.png` });
    openingLines.push(`Open  card ${o.card}  words=${String(o.words).padStart(3)} height=${o.height}${o.tall ? ' TALLER THAN VIEWPORT' : ''}`);
    await page.click('[data-opening-next]');
  }
}
await page.evaluate(
  ([s, rs, ep, np, df, nm, md, f5]) => {
    const st = window.__veil.getState();
    st.updateSettings({ reducedMotion: true });
    if (rs === 'PLAY') st.start({ ...(md === 'LIFE' ? { mode: 'LIFE' } : { mode: 'EPISODE', level: ep }), ruleset: 'PLAY', nPlayers: np, difficulty: df, seed: s, humanName: nm || undefined, ...(f5 ? { finale5: f5 } : {}) });
    else st.start({ mode: 'FULL_RUN', nPlayers: 4, difficulty: 'NORMAL', seed: s });
  },
  [seed, ruleset, episode, players, difficulty, humanName, playMode, FINALE[finale] ?? null],
);

/** Measure the current screen. Runs in the page. */
function measure() {
  const g = window.__veil.getState().game;
  // Play screens: the top bar is part of the screen, so count the whole page (D-108).
  const root = (g.play ? document.getElementById('root') : document.querySelector('main')) || document.getElementById('root');
  const beat = ['data-mycards', 'data-vote', 'data-event', 'data-claims', 'data-bar', 'data-outcome', 'data-price', 'data-cards', 'data-ranking', 'data-played-like']
    .map((a) => (document.querySelector(`[${a}]`) ? a.slice(5) : ''))
    .find(Boolean) || (document.querySelector('[data-beat-next]') ? 'beat' : '');
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  };
  const words = (root.innerText || '').trim().split(/\s+/).filter(Boolean).length;
  // UI V4: the words a player reads on the screen itself, not counting the top bar, the cast (names, banks,
  // bubbles) or the bottom button. Decision screens must stay at 45 or fewer.
  const content = document.querySelector('[data-content]') || document.querySelector('main [data-cast-stage]')?.parentElement?.querySelector(':scope > div.flex-1') || document.querySelector('main');
  const wc = (el) => ((el && el.innerText) || '').trim().split(/\s+/).filter(Boolean).length;
  // V5 N3: last round's result carried to the top of a decision screen ([data-carry]) is counted apart.
  const carry = content ? [...content.querySelectorAll('[data-carry]')].reduce((a, el) => a + wc(el), 0) : 0;
  const cwords = content ? wc(content) - carry : 0;
  const ctext = content ? (content.innerText || '').trim().replace(/\s+/g, ' ') : '';
  const buttons = [...document.querySelectorAll('button')].filter(isVisible).length;
  // Overlap: content is hidden if a bottom bar or floating button still covers it when the page is
  // scrolled to the bottom, or if a floating (not full-width) element covers it at first view.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const overlaysNow = () =>
    [...document.querySelectorAll('body *')].filter((el) => {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
      if (!isVisible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.top > vh / 2 && r.height < vh / 2;
    });
  const candidates = [...root.querySelectorAll('button, .choice, p, li, td, th, h1, h2, h3, label, dt, dd')].filter(isVisible);
  const label = (el) => (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 60);
  const covered = (onlyFloating) => {
    const out = [];
    const overlays = overlaysNow().filter((o) => !onlyFloating || o.getBoundingClientRect().width < vw * 0.8);
    for (const el of candidates) {
      if (overlays.some((o) => o.contains(el) || el.contains(o))) continue;
      const r = el.getBoundingClientRect();
      for (const o of overlays) {
        const q = o.getBoundingClientRect();
        const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (ix > 4 && iy > 4) {
          out.push(label(el));
          break;
        }
      }
    }
    return out;
  };
  window.scrollTo(0, 0);
  const atTop = covered(true);
  window.scrollTo(0, document.documentElement.scrollHeight);
  const atBottom = covered(false);
  const overlaps = [...atTop, ...atBottom];
  window.scrollTo(0, 0);
  return {
    level: g.levelIndex,
    round: g.round,
    kind: g.phase.kind,
    step: g.phase.step ?? '',
    beat,
    beatNext: !!document.querySelector('[data-beat-next]'),
    // UI V3 (U3): a beat that moves on by itself (its hold in ms); it costs no tap.
    auto: Number(document.querySelector('[data-auto]')?.getAttribute('data-auto') || 0),
    tall: document.documentElement.scrollHeight > window.innerHeight,
    words,
    cwords,
    carry,
    ctext,
    buttons,
    height: document.documentElement.scrollHeight,
    hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    overlaps: [...new Set(overlaps)],
    logLen: g.log.length,
  };
}

const rows = [];
const seen = new Set();
const lines = [];
for (let i = 0; i < 1000; i++) {
  await page.waitForTimeout(120);
  const m = await page.evaluate(measure);
  if (m.kind === 'END') break;
  const group = ruleset === 'PLAY' ? `Ep${m.level}` : ['VALUES_REVEAL', 'GUESS', 'RUN_DEBRIEF'].includes(m.kind) ? 'Run' : `L${m.level}`;
  const key = `${group}-${m.kind}-${m.step || 'x'}${m.beat ? `-${m.beat}` : ''}`;
  // A screen that does not fit is always captured (V5), even when its kind was seen before.
  if (ruleset === 'PLAY' && m.tall) await page.screenshot({ path: `${outDir}/tall-${key}-r${m.round}.png`, fullPage: true });
  if (!seen.has(key)) {
    seen.add(key);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${outDir}/${String(seen.size).padStart(3, '0')}-${key}.png`, fullPage: true });
  }
  lines.push(
    `${group.padEnd(4)} R${m.round} ${`${m.kind}:${m.step}${m.beat ? ` (${m.beat})` : ''}${m.auto ? ' auto' : ''}`.padEnd(32)} words=${String(m.words).padStart(4)} content=${String(m.cwords).padStart(3)}${m.carry ? ` +carry ${m.carry}` : ''} buttons=${String(m.buttons).padStart(2)} height=${String(m.height).padStart(5)}${m.hscroll ? ' HSCROLL' : ''}${ruleset === 'PLAY' && m.tall ? ' TALLER THAN VIEWPORT' : ''}`,
  );
  for (const o of m.overlaps) lines.push(`     OVERLAP: ${o}`);
  // --text: the screen's own words (UI V4), to check the copy limits.
  if (process.argv.includes('--text')) lines.push(`     TEXT: ${m.ctext}`);
  // Play beats inside one engine screen: tap to the next beat (presentation only, no engine step).
  if (ruleset === 'PLAY' && m.beatNext) {
    rows.push({ ...m, group, decisions: 0 });
    await page.click('[data-beat-next]');
    continue;
  }
  // One human screen forward. Record which human submissions it produced.
  const added = await page.evaluate(() => {
    const before = window.__veil.getState().game.log.length;
    const g0 = window.__veil.getState().game;
    window.__autoplay((g) => g !== g0);
    return window.__veil.getState().game.log.slice(before).map((x) => x.action.type);
  });
  const decisions = added.filter((x) => x === 'SUBMIT_DECISION' || x === 'SUBMIT_GUESSES').length;
  rows.push({ ...m, group, decisions });
}

// RUNPLAN B.8 realistic pace: 3 s per claim screen, 8 s per other decision screen, 4 s per beat or result
// screen (the reveal limit), 20 s for the Receipts.
// UI V3 (U3): a beat that moves on by itself takes its own hold (plus its animation), not 4 s.
const paceOf = (r) => (r.kind === 'RUN_DEBRIEF' ? 20 : r.decisions ? (r.step === 'CLAIM' ? 3 : 8) : r.auto ? Math.max(r.auto, 2200) / 1000 : 4);
const groups = [...new Set(rows.map((r) => r.group))];
const table = [];
table.push(`Walkthrough: seed ${seed}, ${width}x${height}, ${ruleset === 'PLAY' ? (playMode === 'LIFE' ? 'PLAY LIFE' : `PLAY EPISODE ${episode}`) : 'FULL_RUN'}, ${ruleset === 'PLAY' ? players : 4} players, ${ruleset === 'PLAY' ? difficulty : 'NORMAL'}${humanName ? `, name ${humanName}` : ''}${finale ? `, finale ${finale}` : ''}`);
table.push('');
table.push('Group  Screens  Taps  Decisions  Words  Tallest(px)  Overlaps  HScroll');
let tot = { s: 0, d: 0, w: 0, o: 0, h: 0, tp: 0 };
for (const gname of groups) {
  const rs = rows.filter((r) => r.group === gname);
  const s = rs.length;
  const tp = rs.filter((r) => !r.auto).length;
  const d = rs.reduce((a, r) => a + r.decisions, 0);
  const w = rs.reduce((a, r) => a + r.words, 0);
  const tall = Math.max(...rs.map((r) => r.height));
  const o = rs.reduce((a, r) => a + r.overlaps.length, 0);
  const h = rs.filter((r) => r.hscroll).length;
  tot = { s: tot.s + s, d: tot.d + d, w: tot.w + w, o: tot.o + o, h: tot.h + h, tp: tot.tp + tp };
  table.push(`${gname.padEnd(6)} ${String(s).padStart(7)}  ${String(tp).padStart(4)}  ${String(d).padStart(9)}  ${String(w).padStart(5)}  ${String(tall).padStart(11)}  ${String(o).padStart(8)}  ${String(h).padStart(7)}`);
}
for (const gname of groups) table.push(`Pace ${gname}: ${(rows.filter((r) => r.group === gname).reduce((a, r) => a + paceOf(r), 0) / 60).toFixed(1)} min`);
table.push(`Pace total: ${(rows.reduce((a, r) => a + paceOf(r), 0) / 60).toFixed(1)} min`);
table.push(`${'Total'.padEnd(6)} ${String(tot.s).padStart(7)}  ${String(tot.tp).padStart(4)}  ${String(tot.d).padStart(9)}  ${String(tot.w).padStart(5)}  ${''.padStart(11)}  ${String(tot.o).padStart(8)}  ${String(tot.h).padStart(7)}`);
// UI V4 (V2): words on decision screens (content only), at most 45.
if (ruleset === 'PLAY') {
  const ds = rows.filter((r) => r.decisions);
  const over = ds.filter((r) => r.cwords > 45);
  table.push(`Decision screens: ${ds.length}, content words max ${Math.max(0, ...ds.map((r) => r.cwords))}, mean ${(ds.reduce((a, r) => a + r.cwords, 0) / Math.max(1, ds.length)).toFixed(1)}, over 45: ${over.length}`);
}
// Play screens must fit the viewport: one big element per screen, nothing to scroll (D-108).
const tall = ruleset === 'PLAY' ? rows.filter((r) => r.tall).length : 0;
if (ruleset === 'PLAY') table.push('', tall ? `FAIL: ${tall} Play screen(s) taller than ${width}x${height}.` : `PASS: every Play screen fits ${width}x${height}.`);
const text = [...table, ...(openingLines.length ? ['', 'Opening (D-139):', ...openingLines] : []), '', 'Screens:', ...lines].join('\n');
console.log(text);
if (save) writeFileSync(save, text);
if (tall) process.exitCode = 1;
await browser.close();
await server.close();
