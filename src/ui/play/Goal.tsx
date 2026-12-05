// V17 (D-274): what you play for, said one way everywhere. Presentation only. Every line states a rule the engine
// applies (src/engine/play/rules.ts playScore and bankBase; ep4.ts the Second Chance; claims.ts the record).
import type { ViewState } from '../../engine/types';
import { PLAY } from '../../engine/play/params';
import { t } from '../i18n';

/** The one scoring explanation (D-274), as lines. `mode` picks the episode or the life version. */
export function goalLines(mode: 'LIFE' | 'EPISODE'): string[] {
  const life = mode === 'LIFE';
  return [
    t('play.goal.score'),
    t(life && PLAY.LIFE_BANK_FROM === 'EP1_END' ? 'play.goal.life' : 'play.goal.episode'),
    t('play.goal.debt'),
    ...(life ? [t('play.goal.second')] : []),
    t('play.goal.calls'),
    t('play.goal.record'),
    t('play.goal.place'),
    t('play.goal.extras'),
  ];
}

/** "How you win", in the menu of every Play game. */
export function GoalMenu({ v }: { v: ViewState }) {
  return (
    <details className="rounded-2xl bg-card px-3" data-goal-menu>
      <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">{t('play.goal.menu')}</summary>
      <ul className="space-y-1 pb-3 text-small leading-snug">
        {goalLines(v.mode === 'LIFE' ? 'LIFE' : 'EPISODE').map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </details>
  );
}

/** The viewer's place at the end of episode `level` (from the public bank history), or null. */
export function placeAfter(v: ViewState, level: number): number | null {
  const rec = v.play!.bankHistory.filter((h) => h.level === level).slice(-1)[0];
  return rec?.ranks?.[v.viewer] ?? null;
}

