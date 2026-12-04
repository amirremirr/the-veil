// V15 (D-265): chat in Play rooms. A chat button in the top bar on every decision screen of a room with two or
// more humans; it opens a small composer (80 characters, 3 lines per round, public to the table). A new line shows
// for a few seconds as a speech bubble above its sender on the stage; the full log is in the menu. Solo Play has
// no chat at all. The engine enforces every limit (src/engine/play/chat.ts); this page only mirrors them.
import { useEffect, useState } from 'react';
import type { ViewState } from '../../engine/types';
import type { ChatLine } from '../../engine/play/types';
import { PLAY } from '../../engine/play/params';
import { t } from '../i18n';
import { shortName } from '../game';
import { sendRoomChat } from '../room';
import { Sheet } from '../components/TableParts';
import { sfx } from './sound';

/** True when this view has chat (a Play room with two or more humans). */
export const hasChat = (v: ViewState): boolean => !!v.play?.chat;

// When this page first saw each chat line (by game seed and line id). Lines already there when the page
// first sees a game (a reload, a reconnect) count as old: they never pop up as bubbles.
const seen = new Map<string, number>();
const primed = new Set<string>();
const lineKey = (seed: string, c: ChatLine) => `${seed}#${c.id}`;

function noteLines(v: ViewState, now: number): void {
  const chat = v.play?.chat;
  if (!chat) return;
  const first = !primed.has(v.seed);
  primed.add(v.seed);
  for (const c of chat) if (!seen.has(lineKey(v.seed, c))) seen.set(lineKey(v.seed, c), first ? 0 : now);
}

/** Each sender's newest line from the last PLAY.CHAT.BUBBLE_MS, to show above them; re-renders as they expire. */
export function useChatBubbles(v: ViewState): Record<string, string> {
  const [now, setNow] = useState(() => Date.now());
  noteLines(v, Date.now());
  const out: Record<string, string> = {};
  let next = Infinity;
  for (const c of v.play?.chat ?? []) {
    const at = seen.get(lineKey(v.seed, c)) ?? 0;
    const until = at + PLAY.CHAT.BUBBLE_MS;
    if (at && until > now) {
      out[c.from] = c.text;
      next = Math.min(next, until);
    }
  }
  const n = v.play?.chat?.length ?? 0;
  useEffect(() => {
    // A new line arrived: look again now (its bubble starts), and again when the first shown bubble ends.
    setNow(Date.now());
  }, [n]);
  useEffect(() => {
    if (next === Infinity) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(50, next - Date.now()));
    return () => clearTimeout(id);
  }, [next]);
  return out;
}

/** The top bar's chat button (decision screens of a room only), and the composer it opens. */
export function ChatButton({ v }: { v: ViewState }) {
  const [open, setOpen] = useState(false);
  if (!hasChat(v) || v.phase.kind !== 'DECIDE') return null;
  const left = v.play!.chatLeft ?? 0;
  return (
    <>
      <button
        type="button"
        className="relative grid h-11 min-w-11 place-items-center rounded-full bg-card px-2 text-small font-bold"
        aria-label={t('play.chat.openA11y', { n: left })}
        onClick={() => setOpen(true)}
        data-chat-open
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 5h16v11H9l-5 4z" />
        </svg>
        <span className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[12px] leading-none ${left ? 'bg-spot text-onspot' : 'bg-line text-soft'}`} data-chat-left={left}>
          {left}
        </span>
      </button>
      {open && <ChatSheet v={v} onClose={() => setOpen(false)} />}
    </>
  );
}

function ChatSheet({ v, onClose }: { v: ViewState; onClose: () => void }) {
  const [text, setText] = useState('');
  const left = v.play!.chatLeft ?? 0;
  const max = PLAY.CHAT.MAX_CHARS;
  const clean = text.replace(/\s+/g, ' ').trim();
  const can = left > 0 && clean.length > 0 && [...clean].length <= max;
  const round = (v.play!.chat ?? []).filter((c) => c.level === v.levelIndex && c.round === v.round);
  const send = () => {
    if (!can) return;
    sfx('lock');
    sendRoomChat(clean);
    setText('');
    onClose();
  };
  return (
    <Sheet title={t('play.chat.title')} closeLabel={t('play.stage.menuClose')} onClose={onClose}>
      <ChatLines v={v} lines={round.slice(-6)} />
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
              onChange={(e) => setText(e.target.value)}
              placeholder={t('play.chat.placeholder')}
              aria-label={t('play.chat.placeholder')}
              autoFocus
              data-chat-input
            />
            <button type="submit" disabled={!can} className="min-h-[48px] rounded-full bg-action px-4 font-bold text-onaction disabled:opacity-40" data-chat-send>
              {t('play.chat.send')}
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
    </Sheet>
  );
}

/** Chat lines as "Name: text" (yours as "You"). */
function ChatLines({ v, lines }: { v: ViewState; lines: ChatLine[] }) {
  if (!lines.length) return <p className="text-small text-soft">{t('play.chat.empty')}</p>;
  return (
    <ul className="space-y-1" data-chat-log>
      {lines.map((c) => (
        <li key={c.id} className="break-words text-small leading-snug" data-chat-line={c.from}>
          <span className="font-bold">{c.from === v.viewer ? t('play.chat.you') : shortName(v, c.from)}:</span> {c.text}
        </li>
      ))}
    </ul>
  );
}

/** The menu's full chat log, by episode and round (rooms only; solo Play has no chat section). */
export function ChatLog({ v }: { v: ViewState }) {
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
      {groups.length === 0 ? (
        <p className="text-small text-soft">{t('play.chat.empty')}</p>
      ) : (
        <div className="space-y-2">
          {groups.map((g) => (
            <div key={`${g.e}-${g.r}`}>
              <p className="text-small uppercase tracking-wider text-soft">{t('play.chat.where', { e: g.e, r: g.r })}</p>
              <ChatLines v={v} lines={g.lines} />
            </div>
          ))}
        </div>
      )}
      {v.phase.kind !== 'DECIDE' && <p className="mt-1 text-small text-soft">{t('play.chat.closed')}</p>}
    </section>
  );
}
