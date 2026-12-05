// V21 (D-300): "How claims work", said once before your first claim of the game, with what a claim means in this
// episode, what can check it, what a call costs and pays, and what a lie does to your record. In a life, each later
// episode's first claim gets the short version (what a claim means here and what can check it). Every number comes
// from the settings (calls.ts stakeOf, PLAY.CALL_STAKES, PLAY.CALL_BOTS_LIFE_FROM). Presentation only.
import type { ViewState } from '../../engine/types';
import { PLAY } from '../../engine/play/params';
import { t } from '../i18n';
import { BigButton, Stage } from './OnAir';

/** Which claims screen to show before this first claim of an episode: the full one, the short one (a life after Episode 1). */
export function claimsBeatKind(v: Pick<ViewState, 'mode' | 'levelIndex'>): 'full' | 'short' {
  return v.mode === 'LIFE' && v.levelIndex > 1 ? 'short' : 'full';
}

export function ClaimsBeat({ v, next }: { v: ViewState; next: () => void }) {
  const ep = v.levelIndex;
  const kind = claimsBeatKind(v);
  const botsLate = v.mode === 'LIFE' && PLAY.CALL_BOTS && ep < PLAY.CALL_BOTS_LIFE_FROM && v.players.some((p) => p.id !== v.viewer && !p.isHuman);
  const lines =
    kind === 'full'
      ? [t(`play.claimsx.what.${ep}`), t(`play.claimsx.clue.${ep}`), t('play.claimsx.believe'), t('play.claimsx.call'), t('play.claimsx.end'), botsLate ? t('play.claimsx.botsLate') : '']
      : [t(`play.claimsx.what.${ep}`), t(`play.claimsx.clue.${ep}`), t('play.claimsx.same')];
  return (
    <Stage v={v} footer={<BigButton beatNext onClick={next}>{t('play.claimsx.go')}</BigButton>}>
      <div className="my-auto space-y-2" data-claims-how={kind}>
        <h1 className="h-show text-title leading-tight">{t(kind === 'full' ? 'play.claimsx.title' : 'play.claimsx.titleShort')}</h1>
        {lines.filter(Boolean).map((x) => (
          <p key={x} className="text-small leading-snug">
            {x}
          </p>
        ))}
      </div>
    </Stage>
  );
}
