import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { useRef, type ReactNode } from 'react';
import { useFit } from '../how-it-works/fit.js';
import { Icon } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { u } from '../results/parts.js';
import { PlayClock, PlayersTop, topEnd, topWidth } from './head.js';
import { Ask } from './parts.js';
import { playingPeople } from './status.js';
import { playText as t } from './words.js';
import './while-playing.css';

/** Territory while a team chooses which country it goes for (canvas page 64). Nobody is done: only that team decides. */
export function TerritoryPick({ state, stage, team, remaining, map }: { state: RoomSnapshot; stage: Stage; team: string; remaining: number | null; map: ReactNode }) {
  const root = useRef<HTMLDivElement>(null); const clock = remaining !== null && stage.status === 'ACTIVE'; const right = topEnd(clock); const title = t('territoryPick', { team }); useFit(root, title);
  const people = playingPeople(state, stage).map(({ entrant, out }) => ({ entrant, out }));
  return <div ref={root} className={`res be play has-map${state.view.status === 'PAUSED' ? ' is-paused' : ''}`}><div className="play-map-layer"><div className="play-map">{map}</div><i className="play-fade" /></div><div className="res-board"><p className="res-name" style={{ maxWidth: u(right - topWidth(people) - 88) }}><Icon name="swords" size={28} /><span>{translate('territory', 'hostTitle')}</span></p>
    <PlayersTop people={people} right={right} />{clock && <PlayClock stage={stage} remaining={remaining} />}<Ask text={title} box={[64, 100, 1312, 96]} size={60} /></div></div>;
}
