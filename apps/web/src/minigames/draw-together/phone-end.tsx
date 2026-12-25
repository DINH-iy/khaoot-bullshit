import type { DrawTogetherView, RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { PlaceCard } from '../../room/place-card.js';
import { formatPoints } from '../../room/results.js';
import { PlayedDrawing } from './paper.js';
import { say as d, type Stage } from './words.js';
import './draw-together.css';

/** The round is over: your team's drawing plays once more, what the round brought you, and your place. */
export function TogetherPhoneResult({ state, stage, view, offset, awardMilli }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number; awardMilli?: string | undefined }) {
  const answer = view.answers.find(entry => entry.teamId === view.own?.teamId) ?? view.answers[0]; const earned = awardMilli && Number(awardMilli) > 0 ? awardMilli : null;
  return <div className="dt-phone is-answer"><div className="dt-body is-centred">
    {answer && <><PlayedDrawing className="is-250" sessionId={state.view.sessionId} scenes={answer.scenes} offset={offset} label={d('theDrawing')} />
      <div className="dt-card"><span><Icon name="brush" size={18} />{d('idea')}</span><b>{answer.idea}</b></div></>}
    {earned && <b className="dt-points" role="status">+{formatPoints(earned)}</b>}
  </div><div className="dt-foot"><PlaceCard state={state} stage={stage} /></div></div>;
}
