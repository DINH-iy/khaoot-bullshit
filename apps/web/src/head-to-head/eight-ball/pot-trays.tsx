import type { CSSProperties } from 'react';
import { useTexts } from '../../i18n/texts.js';
import { poolBallColor } from './table.js';

/** Time left on the shooter's clock: shown as a shrinking bar on their tray. */
export type ShotClockShown = { fraction: number; seconds: number };

export function PotTrays({ names, pots, turn, clock }: {
  names: [string, string]; pots: readonly [readonly number[], readonly number[]]; turn: number | null; clock?: ShotClockShown | undefined;
}) {
  const t = useTexts('pool-pots');
  return <div className="pool-pot-trays" role="group" aria-label={t('pots')}>
    {([0, 1] as const).map(seat => <div className="pool-pot-tray" data-turn={turn === seat} key={seat}>
      <strong>{names[seat]}</strong>
      {clock && turn === seat && <span className="pool-shot-clock" data-low={clock.seconds <= 5}
        style={{ '--clock-left': `${Math.round(clock.fraction * 1000) / 10}%` } as CSSProperties}>
        <span aria-hidden="true" /><small>{t('left', { seconds: clock.seconds })}</small>
      </span>}
      <div className="pool-potted">
        {pots[seat].length ? pots[seat].map(id => <span key={id} className="pool-potted-ball" data-stripe={id > 8}
          aria-label={t('ball', { number: id })} role="img" style={{ '--ball-color': poolBallColor(id) } as CSSProperties}><span aria-hidden="true">{id}</span></span>)
          : <span className="pool-no-pots">{t('none')}</span>}
      </div>
    </div>)}
  </div>;
}
