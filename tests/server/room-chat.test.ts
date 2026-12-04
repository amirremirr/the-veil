// V15 (D-265): chat in Play rooms. The engine enforces every limit: Play only, two or more humans, humans only
// (bots never chat), decision screens only, at most PLAY.CHAT.MAX_CHARS characters, at most PLAY.CHAT.PER_ROUND
// lines per player per round. A line changes no screen (held decisions stay), and every seat sees every line.
import { describe, expect, it } from 'vitest';
import { reduce, HUMAN_ID } from '../../src/engine/engine';
import { autoDecision } from '../../src/engine/auto';
import { PLAY } from '../../src/engine/play/params';
import { chatHas, chatRefusal, cleanChat } from '../../src/engine/play/chat';
import { newTable, pendingHumans, screenKind, tableStep, type Table } from '../../src/shared/flow';
import { parseClientMessage, stateMessage } from '../../server/src/protocol';
import type { GameState, SetupConfig } from '../../src/engine/types';

const HUMANS = ['p1', 'p2'];

function start(cfg: Partial<SetupConfig> = {}): Table {
  const config = {
    mode: 'EPISODE',
    level: 2,
    ruleset: 'PLAY',
    nPlayers: 3,
    difficulty: 'NORMAL',
    seed: 'v15-chat',
    botSamples: 30,
    skipCounterfactual: true,
    humans: HUMANS.map((id, i) => ({ id, name: `Person ${i + 1}` })),
    ...cfg,
  } as SetupConfig;
  return newTable(reduce(null as unknown as GameState, { type: 'START_RUN', config }));
}

/** Move the table on (Ready, or every pending person's timeout decision) until it shows a decision screen. */
function toDecision(t: Table, skipFirst = false): Table {
  let skipped = !skipFirst;
  for (let i = 0; i < 200; i++) {
    const k = screenKind(t.game);
    if (k === 'decision' && skipped) return t;
    if (k === 'decision') {
      skipped = true;
      for (const id of pendingHumans(t)) t = tableStep(t, { type: 'DECIDE', from: id, decision: autoDecision(t.game, id) }, HUMANS) ?? t;
      continue;
    }
    const next = k === 'info' ? HUMANS.reduce<Table>((x, id) => tableStep(x, { type: 'READY', from: id }, HUMANS) ?? x, t) : tableStep(t, { type: 'TIMEOUT' }, HUMANS);
    if (!next) throw new Error(`stuck on ${k} ${t.game.phase.kind}`);
    t = next;
  }
  throw new Error('no decision screen');
}

const chat = (t: Table, from: string, text: string) => tableStep(t, { type: 'CHAT', from, text }, HUMANS);
const bot = (t: Table) => t.game.players.find((p) => !p.isHuman)!.id;

describe('V15 chat in Play rooms (D-265)', () => {
  it('three lines per person per round; the fourth is refused, the other person still has three', () => {
    let t = toDecision(start());
    expect(t.game.phase.kind).toBe('DECIDE');
    for (let k = 1; k <= PLAY.CHAT.PER_ROUND; k++) {
      const n = chat(t, 'p1', `line ${k}`);
      expect(n, `line ${k}`).not.toBeNull();
      t = n!;
    }
    expect(chat(t, 'p1', 'line 4')).toBeNull();
    expect(t.game.play!.chat!.map((c) => c.text)).toEqual(['line 1', 'line 2', 'line 3']);
    const v1 = stateMessage(t, 'p1', null, 0).view;
    const v2 = stateMessage(t, 'p2', null, 0).view;
    expect(v1.play!.chatLeft).toBe(0);
    expect(v2.play!.chatLeft).toBe(PLAY.CHAT.PER_ROUND);
    // Public: the other person sees every line.
    expect(v2.play!.chat!.map((c) => c.text)).toEqual(['line 1', 'line 2', 'line 3']);
    t = chat(t, 'p2', 'hello')!;
    expect(t).not.toBeNull();
  });

  it('the count starts again next round', () => {
    let t = toDecision(start());
    const r = t.game.round;
    for (let k = 0; k < PLAY.CHAT.PER_ROUND; k++) t = chat(t, 'p1', `x${k}`)!;
    expect(chat(t, 'p1', 'one more')).toBeNull();
    for (let i = 0; i < 20 && t.game.round === r; i++) t = toDecision(t, true);
    expect(t.game.round).toBeGreaterThan(r);
    expect(chat(t, 'p1', 'new round')).not.toBeNull();
  });

  it('80 characters pass; 81, empty and white space do not; text is trimmed and control characters go', () => {
    const t = toDecision(start());
    expect(chat(t, 'p1', 'a'.repeat(PLAY.CHAT.MAX_CHARS))).not.toBeNull();
    expect(chat(t, 'p1', 'a'.repeat(PLAY.CHAT.MAX_CHARS + 1))).toBeNull();
    expect(chat(t, 'p1', '')).toBeNull();
    expect(chat(t, 'p1', '   \n\t ')).toBeNull();
    expect(cleanChat('  hi\u0000 \n there  ')).toBe('hi there');
    expect(cleanChat(42)).toBeNull();
  });

  it('bots never chat, and a seat that is not at the table cannot', () => {
    const t = toDecision(start());
    expect(reduce(t.game, { type: 'CHAT', from: bot(t), text: 'beep' })).toBe(t.game);
    expect(chat(t, 'nobody', 'hi')).toBeNull();
  });

  it('only on a decision screen', () => {
    let t = start();
    while (screenKind(t.game) !== 'info') t = tableStep(t, { type: 'TIMEOUT' }, HUMANS) ?? t;
    expect(t.game.phase.kind).not.toBe('DECIDE');
    expect(chat(t, 'p1', 'too early')).toBeNull();
  });

  it('a chat line keeps decisions already locked in, and the screen', () => {
    let t = toDecision(start());
    t = tableStep(t, { type: 'DECIDE', from: 'p1', decision: autoDecision(t.game, 'p1') }, HUMANS)!;
    const before = { phase: t.game.phase, pending: Object.keys(t.game.pending) };
    t = chat(t, 'p2', 'take your time')!;
    expect(t.game.phase).toEqual(before.phase);
    expect(Object.keys(t.game.pending)).toEqual(before.pending);
  });

  it('solo Play has no chat: refused, and not in the view', () => {
    const g = reduce(null as unknown as GameState, {
      type: 'START_RUN',
      config: { mode: 'EPISODE', level: 1, ruleset: 'PLAY', nPlayers: 3, difficulty: 'NORMAL', seed: 'v15-solo', skipCounterfactual: true } as SetupConfig,
    });
    let s = g;
    for (let i = 0; i < 50 && s.phase.kind !== 'DECIDE'; i++) s = reduce(s, { type: 'ADVANCE' });
    expect(s.phase.kind).toBe('DECIDE');
    expect(reduce(s, { type: 'CHAT', from: HUMAN_ID, text: 'anyone?' })).toBe(s);
    const t = newTable(s);
    expect(stateMessage(t, HUMAN_ID, null, 0).view.play!.chat).toBeUndefined();
  });

  it('the protocol passes a chat line on (shape only) and refuses odd shapes', () => {
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi' }))).toEqual({ v: 1, type: 'CHAT', text: 'hi' });
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 5 }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi', from: 'p2' }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'x'.repeat(401) }))).toHaveProperty('error');
  });
});

// V16 (D-268, D-269): a line carries the page's own id; the same id twice is one line; refusals say why.
describe('V16 chat delivery (D-268)', () => {
  const chatId = (t: Table, from: string, text: string, cid: string) => tableStep(t, { type: 'CHAT', from, text, cid }, HUMANS);

  it('a line sent twice with the same id is kept once; another id is another line', () => {
    let t = toDecision(start());
    t = chatId(t, 'p1', 'hello', 'c1')!;
    expect(chatHas(t.game, 'p1', 'c1')).toBe(true);
    expect(chatId(t, 'p1', 'hello', 'c1')).toBeNull();
    // The same id from someone else is their own line.
    expect(chatHas(t.game, 'p2', 'c1')).toBe(false);
    t = chatId(t, 'p2', 'hello', 'c1')!;
    t = chatId(t, 'p1', 'hello', 'c2')!;
    expect(t.game.play!.chat!.map((c) => [c.from, c.cid])).toEqual([
      ['p1', 'c1'],
      ['p2', 'c1'],
      ['p1', 'c2'],
    ]);
  });

  it('only the sender sees a line\'s id', () => {
    let t = toDecision(start());
    t = chatId(t, 'p1', 'mine', 'abc')!;
    expect(stateMessage(t, 'p1', null, 0).view.play!.chat![0].cid).toBe('abc');
    expect(stateMessage(t, 'p2', null, 0).view.play!.chat![0]).not.toHaveProperty('cid');
  });

  it('a refusal says why: no lines left, not now, empty, too long, no chat', () => {
    let t = toDecision(start());
    expect(chatRefusal(t.game, 'p1', 'fine')).toBeNull();
    expect(chatRefusal(t.game, 'p1', '   ')).toBe('EMPTY');
    expect(chatRefusal(t.game, 'p1', 'x'.repeat(PLAY.CHAT.MAX_CHARS + 1))).toBe('TOO_LONG');
    expect(chatRefusal(t.game, bot(t), 'beep')).toBe('NO_CHAT');
    for (let k = 1; k <= PLAY.CHAT.PER_ROUND; k++) t = chat(t, 'p1', `line ${k}`)!;
    expect(chatRefusal(t.game, 'p1', 'fourth')).toBe('NO_LINES');
    let u = t;
    for (const id of pendingHumans(u)) u = tableStep(u, { type: 'DECIDE', from: id, decision: autoDecision(u.game, id) }, HUMANS) ?? u;
    if (u.game.phase.kind !== 'DECIDE') expect(chatRefusal(u.game, 'p2', 'late')).toBe('NOT_NOW');
  });

  it('the protocol takes a line id and the host\'s chat switch, and refuses odd shapes', () => {
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi', cid: 'c1-x_2' }))).toEqual({ v: 1, type: 'CHAT', text: 'hi', cid: 'c1-x_2' });
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi', cid: 'has space' }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi', cid: 'x'.repeat(25) }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'CHAT', text: 'hi', cid: 7 }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'SET_CHAT', on: false }))).toEqual({ v: 1, type: 'SET_CHAT', on: false });
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'SET_CHAT', on: 'no' }))).toHaveProperty('error');
    expect(parseClientMessage(JSON.stringify({ v: 1, type: 'SET_CHAT', on: true, seat: 'p2' }))).toHaveProperty('error');
  });
});
