// V15 (D-265): chat in Play rooms. A chat button in the top bar on every decision screen of a room with two or
// more humans; it opens a small composer (80 characters, 3 lines per round, public to the table). A new line shows
// for a few seconds as a speech bubble above its sender on the stage; the full log is in the menu. Solo Play has
// no chat at all. The engine enforces every limit (src/engine/play/chat.ts); this page only mirrors them.
// V16: the line stays in the box until the server confirms it (D-268); a shared strip above the avatars instead of
// one bubble per sender (D-270); the whole round in the sheet, scrollable; the host can turn chat off for the room,
// and anyone can mute another player on their own device (D-269).
import { useEffect, useRef, useState } from 'react';
import type { ViewState } from '../../engine/types';
import type { ChatLine } from '../../engine/play/types';
import { PLAY } from '../../engine/play/params';
import { t } from '../i18n';
import { shortName } from '../game';
import { sendRoomChat, setRoomChat, toggleMute, useRoom } from '../room';
import { Sheet } from '../components/TableParts';
import { sfx } from './sound';

/** True when this view has chat (a Play room with two or more humans). */
export const hasChat = (v: ViewState): boolean => !!v.play?.chat;

// When this page first saw each chat line (by line id, within the current game). Lines already there when the page
// first sees a game (a reload, a reconnect) count as old: they never pop up on the stage. V16 (D-270): a room's
// views hide the seed, so a new game ("Same table again") is spotted from the log itself: when the log is shorter
// than before or an earlier line differs, it is another game and every line is new again.
const seen = new Map<number, number>();
let known: ChatLine[] | null = null;
const same = (a: ChatLine, b: ChatLine) => a.id === b.id && a.from === b.from && a.text === b.text && a.level === b.level && a.round === b.round;

function noteLines(v: ViewState, now: number): void {
  const chat = v.play?.chat;
  if (!chat) return;
  const first = known === null;
  if (known && (chat.length < known.length || known.some((c, i) => !same(c, chat[i])))) seen.clear();
  known = chat.slice();
  for (const c of chat) if (!seen.has(c.id)) seen.set(c.id, first ? 0 : now);
}

// V16 (D-270): lines are noted when a view arrives from the room, not when the stage first renders, so a stage
// that mounts a moment later (a screen change) still shows lines that arrived with it.
useRoom.subscribe((r) => {
  if (r.view) noteLines(r.view, Date.now());
});

/** One line on the stage's chat strip. */
export interface StripLine {
  id: number;
  from: string;
  text: string;
}

/**
 * V16 (D-270): the lines to show on the stage's chat strip: each sender's newest line from the last
 * PLAY.CHAT.BUBBLE_MS, oldest first, at most one per player; none when the host turned chat off, and none from a
 * player this device muted. Re-renders as they expire.
 */
export function useChatBubbles(v: ViewState): StripLine[] {
  const [now, setNow] = useState(() => Date.now());
  const chatOff = useRoom((r) => r.chatOff);
  const muted = useRoom((r) => r.muted);
  noteLines(v, Date.now());
  const newest: Record<string, { c: ChatLine; at: number }> = {};
  let next = Infinity;
  for (const c of v.play?.chat ?? []) {
    const at = seen.get(c.id) ?? 0;
    const until = at + PLAY.CHAT.BUBBLE_MS;
    if (at && until > now && !muted.includes(c.from)) {
      newest[c.from] = { c, at };
      next = Math.min(next, until);
    }
  }
  const n = v.play?.chat?.length ?? 0;
  useEffect(() => {
    // A new line arrived: look again now (its line starts), and again when the first shown line ends.
    setNow(Date.now());
  }, [n]);
  useEffect(() => {
    if (next === Infinity) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(50, next - Date.now()));
    return () => clearTimeout(id);
  }, [next]);
  if (chatOff) return [];
  return Object.values(newest)
    .sort((a, b) => a.at - b.at || a.c.id - b.c.id)
    .map(({ c }) => ({ id: c.id, from: c.from, text: c.text }));
}

/** The top bar's chat button (decision screens of a room only, while chat is on), and the sheet it opens. */
export function ChatButton({ v }: { v: ViewState }) {
  const open = useRoom((r) => r.chatOpen);
  const chatOff = useRoom((r) => r.chatOff);
  const failed = useRoom((r) => r.chatSend?.state === 'failed');
  if (!hasChat(v) || v.phase.kind !== 'DECIDE' || chatOff) return null;
  const left = v.play!.chatLeft ?? 0;
  return (
    <>
      <button
        type="button"
        className="relative grid h-11 min-w-11 place-items-center rounded-full bg-card px-2 text-small font-bold"
        aria-label={t(failed ? 'play.chat.openFailedA11y' : 'play.chat.openA11y', { n: left })}
        onClick={() => useRoom.setState({ chatOpen: true })}
        data-chat-open
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 5h16v11H9l-5 4z" />
        </svg>
        <span
          className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[12px] leading-none ${failed ? 'bg-stamp text-white' : left ? 'bg-spot text-onspot' : 'bg-line text-soft'}`}
          data-chat-left={left}
        >
          {failed ? '!' : left}
        </span>
      </button>
      {open && <ChatSheet v={v} onClose={() => useRoom.setState({ chatOpen: false })} />}
    </>
  );
}

function ChatSheet({ v, onClose }: { v: ViewState; onClose: () => void }) {
  const text = useRoom((r) => r.chatDraft);
  const sending = useRoom((r) => r.chatSend);
  const muted = useRoom((r) => r.muted);
  const left = v.play!.chatLeft ?? 0;
  const max = PLAY.CHAT.MAX_CHARS;
  const clean = text.replace(/\s+/g, ' ').trim();
  const busy = sending?.state === 'sending' && sending.text === clean;
  const can = left > 0 && clean.length > 0 && [...clean].length <= max && !busy;
  // V16 (D-270): every line of this round (at most PER_ROUND per player), not only the last few.
  const round = (v.play!.chat ?? []).filter((c) => c.level === v.levelIndex && c.round === v.round);
  const send = () => {
    if (!can) return;
    sfx('lock');
    // The draft stays (and the sheet stays open) until the server confirms the line.
    sendRoomChat(clean);
  };
  return (
    <Sheet title={t('play.chat.title')} closeLabel={t('play.stage.menuClose')} onClose={onClose}>
      <ChatLines v={v} lines={round} muted={muted} scroll />
      {sending?.state === 'failed' && <NotSent reason={sending.reason} />}
      {left > 0 ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          data-chat-form
        >
          <div className="flex gap-2">
            <input
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border-2 border-line bg-white px-3 text-body text-onspot"
              value={text}
              maxLength={max}
              onChange={(e) => useRoom.setState({ chatDraft: e.target.value })}
              placeholder={t('play.chat.placeholder')}
              aria-label={t('play.chat.placeholder')}
              autoFocus
              data-chat-input
            />
            <button type="submit" disabled={!can} className="min-h-[48px] rounded-full bg-action px-4 font-bold text-onaction disabled:opacity-40" data-chat-send>
              {t(busy ? 'play.chat.sending' : 'play.chat.send')}
            </button>
          </div>
          <p className="flex justify-between gap-2 text-small text-soft">
            <span>{t('play.chat.left', { n: left })}</span>
            <span data-chat-count>{t('play.chat.counter', { n: [...text].length, max })}</span>
          </p>
        </form>
      ) : (
        <p className="text-small font-semibold" data-chat-none>
          {t('play.chat.none', { max: PLAY.CHAT.PER_ROUND })}
        </p>
      )}
      <ChatPeople v={v} />
    </Sheet>
  );
}

/** V16 (D-268): "Not sent. Try again." and why, in the chat sheet. */
function NotSent({ reason }: { reason?: string }) {
  return (
    <p className="rounded-xl border-2 border-stamp bg-white px-3 py-2 text-small font-semibold text-onspot" role="alert" data-chat-failed={reason ?? ''}>
      {t('play.chat.notSent')} {reason && <span data-chat-why>{t(`play.chat.why.${reason}`, { max: reason === 'TOO_LONG' ? PLAY.CHAT.MAX_CHARS : PLAY.CHAT.PER_ROUND })}</span>}
    </p>
  );
}

/**
 * V16 (D-269): mute another player on this device (their lines are hidden here only; nobody is told), and, for
 * the host, chat on or off for the whole room.
 */
function ChatPeople({ v }: { v: ViewState }) {
  const muted = useRoom((r) => r.muted);
  const host = useRoom((r) => r.host);
  const chatOff = useRoom((r) => r.chatOff);
  const others = v.players.filter((p) => p.isHuman && p.id !== v.viewer);
  return (
    <div className="space-y-2" data-chat-people>
      {others.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            {others.map((p) => {
              const on = muted.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  className={`min-h-[44px] rounded-full border-2 px-3 text-small font-bold ${on ? 'border-stamp bg-white text-onspot' : 'border-line bg-card'}`}
                  onClick={() => toggleMute(p.id)}
                  data-chat-mute={p.id}
                >
                  {t(on ? 'play.chat.unmute' : 'play.chat.mute', { name: shortName(v, p.id) })}
                </button>
              );
            })}
          </div>
          <p className="text-small text-soft">{t('play.chat.muteNote')}</p>
        </>
      )}
      {host === v.viewer && (
        <button type="button" className="min-h-[44px] rounded-full border-2 border-line bg-card px-3 text-small font-bold" onClick={() => setRoomChat(chatOff)} data-chat-host={chatOff ? 'off' : 'on'}>
          {t(chatOff ? 'play.chat.hostOn' : 'play.chat.hostOff')}
        </button>
      )}
    </div>
  );
}

/** Chat lines as "Name: text" (yours as "You"). Lines from a muted player are left out, with a count. */
function ChatLines({ v, lines, muted, scroll = false }: { v: ViewState; lines: ChatLine[]; muted: string[]; scroll?: boolean }) {
  const end = useRef<HTMLLIElement>(null);
  const shown = lines.filter((c) => !muted.includes(c.from));
  const hidden = lines.length - shown.length;
  useEffect(() => {
    if (scroll) end.current?.scrollIntoView({ block: 'nearest' });
  }, [scroll, shown.length]);
  return (
    <>
      {shown.length === 0 ? (
        <p className="text-small text-soft">{t('play.chat.empty')}</p>
      ) : (
        <ul className={`space-y-1 ${scroll ? 'max-h-[40vh] overflow-y-auto overscroll-contain pr-1' : ''}`} data-chat-log tabIndex={scroll ? 0 : undefined} aria-label={scroll ? t('play.chat.title') : undefined}>
          {shown.map((c, i) => (
            <li key={c.id} ref={i === shown.length - 1 ? end : undefined} className="break-words text-small leading-snug" data-chat-line={c.from}>
              <span className="font-bold">{c.from === v.viewer ? t('play.chat.you') : shortName(v, c.from)}:</span> {c.text}
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && <p className="text-small text-soft" data-chat-hidden={hidden}>{t('play.chat.hidden', { n: hidden })}</p>}
    </>
  );
}

/** The menu's full chat log, by episode and round (rooms only; solo Play has no chat section). */
export function ChatLog({ v }: { v: ViewState }) {
  const chatOff = useRoom((r) => r.chatOff);
  const muted = useRoom((r) => r.muted);
  const chat = v.play?.chat ?? [];
  const groups: Array<{ e: number; r: number; lines: ChatLine[] }> = [];
  for (const c of chat) {
    const g = groups[groups.length - 1];
    if (g && g.e === c.level && g.r === c.round) g.lines.push(c);
    else groups.push({ e: c.level, r: c.round, lines: [c] });
  }
  return (
    <section aria-labelledby="menu-chat" data-menu-chat>
      <h2 id="menu-chat" className="label mb-2">
        {t('play.chat.title')}
      </h2>
      {chatOff ? (
        <p className="text-small font-semibold" data-chat-off>
          {t('play.chat.off')}
        </p>
      ) : groups.length === 0 ? (
        <p className="text-small text-soft">{t('play.chat.empty')}</p>
      ) : (
        <div className="space-y-2">
          {groups.map((g) => (
            <div key={`${g.e}-${g.r}`}>
              <p className="text-small uppercase tracking-wider text-soft">{t('play.chat.where', { e: g.e, r: g.r })}</p>
              <ChatLines v={v} lines={g.lines} muted={muted} />
            </div>
          ))}
        </div>
      )}
      {!chatOff && v.phase.kind !== 'DECIDE' && <p className="mt-1 text-small text-soft">{t('play.chat.closed')}</p>}
      <div className="mt-2">
        <ChatPeople v={v} />
      </div>
    </section>
  );
}
