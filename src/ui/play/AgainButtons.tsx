// The end-of-game buttons (V13 D-253, V14 D-259). Solo: Play again, Same table again, Main menu. In a room:
// the host gets "Same table again" (a new game in this room with the same people and bots), everyone gets
// "Leave the room"; guests see who can start the next game.
import { useStore } from '../store';
import { useRoom } from '../room';
import { t } from '../i18n';
import { onTap } from '../playtest';
import { BigButton } from './OnAir';

export function AgainButtons({ onMenu }: { onMenu: () => void }) {
  const { replay, sameTable, online, leaveOnline } = useStore();
  const host = useRoom((r) => r.host);
  const mine = useRoom((r) => r.yourSeat);
  const pending = useRoom((r) => r.pendingSince !== null);
  const hostName = useRoom((r) => r.seats.find((s) => s.seat === r.host)?.name ?? '');
  const side = 'min-h-[52px] flex-1 rounded-full bg-card text-small font-bold leading-tight';
  if (online) {
    const isHost = !!mine && host === mine;
    return (
      <div className="space-y-1">
        {!isHost && hostName && (
          <p className="text-center text-small text-soft" data-wait-host>
            {t('play.summary.waitHost', { name: hostName })}
          </p>
        )}
        <div className="flex gap-2">
          {isHost && (
            <button type="button" className={side} disabled={pending} onClick={() => { onTap('again'); sameTable(); }} data-same-table>
              {t('play.summary.sameTable')}
            </button>
          )}
          <div className="flex-1">
            <BigButton onClick={leaveOnline} small={isHost}>{t('room.leave')}</BigButton>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <button type="button" className="min-h-[52px] flex-1 rounded-full bg-card text-small font-bold" onClick={() => { onTap('again'); replay(false); }}>
        {t('play.summary.again')}
      </button>
      <button type="button" className={side} onClick={() => { onTap('again'); sameTable(); }} data-same-table>
        {t('play.summary.sameTable')}
      </button>
      <div className="flex-1">
        <BigButton onClick={onMenu} small>{t('play.summary.menu')}</BigButton>
      </div>
    </div>
  );
}
