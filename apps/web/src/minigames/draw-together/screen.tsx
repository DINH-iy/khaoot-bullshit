import type { CSSProperties } from 'react';
import type { DrawShown, DrawTogetherView, RoomSnapshot } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { gameName } from '../../presentation/game-names.js';
import { withRound } from '../../room/question-stage.js';
import { FilmButtons, Paper, useFilm, useScenes } from './paper.js';
import { TeamLetter } from './phone-parts.js';
import { say as d, type Stage } from './words.js';
import './draw-together.css';
import './screen.css';

/** The game's name at the top. */
const Head = ({ stage }: { stage: Stage }) => <div className="dt-tv-head"><span className="dt-tv-chip"><Icon name="brush" /><span>{withRound(stage, stage.prompt.trim() || gameName('draw-together'))}</span></span></div>;
/** A drawing on the big screen: as a film strip, or (one still drawing) as a plain sheet. */
function FilmStrip({ sessionId, scenes: stored, size }: { sessionId: string; scenes: DrawShown['scenes']; size: number }) {
  const scenes = useScenes(sessionId, stored); const film = useFilm(scenes); const style = { '--film': size } as CSSProperties;
  const paper = <><Paper scenes={scenes} film={film} label={d('theDrawing')} /><FilmButtons film={film} /></>;
  return film.moving ? <div className="dt-strip" style={style}><i /><div>{paper}</div><i /></div> : <div className="dt-sheet" style={style}>{paper}</div>;
}

/** All drawings side by side at the end (20), each with its idea, its team and what the round brought the team. */
export function TogetherEnd({ state, stage, view }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView }) {
  const count = view.answers.length; const size = count <= 2 ? 400 : count === 3 ? 330 : count <= 4 ? 230 : 190;
  return <div className="dt-screen is-end"><Head stage={stage} /><h2 className="dt-tv-title is-result">{translate('result-screen', 'together')}</h2>
    <div className="dt-tv-all" data-count={Math.min(count, 8)}>{view.answers.slice(0, 8).map(answer => { const team = view.teams.find(entry => entry.teamId === answer.teamId);
      return <figure key={answer.teamId}><FilmStrip sessionId={state.view.sessionId} scenes={answer.scenes} size={size} /><figcaption><b>{answer.idea}</b><span><TeamLetter stage={stage} teamId={answer.teamId} />{team?.name}{(team?.earned ?? 0) > 0 && <strong>+{team!.earned}</strong>}
        {typeof answer.lines === 'number' && <small>{answer.lines}% {d('linesUp')}</small>}</span></figcaption></figure>; })}</div></div>;
}
