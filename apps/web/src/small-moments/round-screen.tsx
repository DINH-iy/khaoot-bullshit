import type { Stage } from '../results/model.js';
import { at } from '../results/parts.js';
import { FullCrown, Line, Moment, Rays } from './parts.js';
import { momentText as t } from './words.js';

/** A new round, for a round without a graphic of its own (board round, roundlast): its number and name, or that it is the last one. */
export function RoundMoment({ round, game }: { round: NonNullable<Stage['round']>; game: string }) {
  const title = round.final ? t('lastRound') : `${t('round')} ${round.number}`;
  return <Moment icon="party-popper" name={game} words={`${title} ${round.name ?? ''}`} role="status" aria-label={round.name ? `${title} · ${round.name}` : title}>
    <Rays />
    {round.final ? <><span className="sm-middle" style={at(560, 90, 320, 300)}><span className="sm-pop"><span className="sm-pulse"><FullCrown size={290} /></span></span></span>
      <Line top={440} size={130}>{t('lastRound')}</Line>{round.name && <Line top={620} size={64} className="is-accent">{round.name}</Line>}</>
    : <><Line top={round.name ? 96 : 136} size={72}>{t('round')}</Line>
      <span className="sm-middle" style={at(220, round.name ? 170 : 230, 1000, 380)}><span className="sm-pop"><b className={`sm-number sm-pulse${round.number > 99 ? ' is-long' : ''}`}>{round.number}</b></span></span>
      {round.name && <Line top={590} size={116}>{round.name}</Line>}</>}
  </Moment>;
}
