import type { CSSProperties } from 'react';
import type { NextSceneFit, NextSceneView, NextUp, RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { rowName } from '../room/host/running-order.js';
import { useTexts } from '../i18n/texts.js';
import { gameOf, scenePicture } from './scene-pictures.js';
import { NextScenePicture } from './small-picture.js';
import { nextSceneAbout, nextSceneName, nextSceneText } from './words.js';
import './host-card.css';

// The host's line about the way to the next scene (canvas page 66, board HostNext): on a result *Next up* with the
// animation that comes and Another; while it plays *Coming in* with how far it is. The host may see what comes; the
// scene goes by its name in the running order, never by its question.
function Tile({ fit, game, lookStyle }: { fit: NextSceneFit; game?: string | undefined; lookStyle?: CSSProperties | undefined }) {
  const { icon, color } = scenePicture(fit, game);
  return <span className="ns-card-tile" style={{ ...lookStyle, background: `var(--a${color})`, color: 'var(--a-text)' }} aria-hidden="true"><Icon name={icon} size={30} /></span>;
}
const facesOf = (state: RoomSnapshot) => state.players.slice(0, 4);

export function NextUpCard({ state, up, disabled, onAnother, lookStyle }: { state: RoomSnapshot; up: NextUp; disabled: boolean; onAnother: () => void; lookStyle?: CSSProperties | undefined }) {
  const t = useTexts('host-room'); const row = up.nodeKey ? state.runningOrder?.find(entry => entry.key === up.nodeKey) : undefined;
  const at = row ? state.runningOrder!.indexOf(row) + 1 : undefined;
  return <div className="ns-card" role="group" aria-label={nextSceneText('nextUp')}>
    <Tile fit={up.fit} game={gameOf(row)} lookStyle={lookStyle} />
    <span className="ns-card-what"><span>{nextSceneText('nextUp')}</span><b>{row ? rowName(row, t) : nextSceneText('awards')}</b></span>
    <span className="ns-card-how" title={nextSceneAbout(up.key)}><NextScenePicture name={up.key} players={facesOf(state)} {...(up.key === 'paint' ? { still: 60 } : {})} fit={up.fit} game={gameOf(row)} color={up.color} flip={up.flip} {...(at ? { number: at } : {})} lookStyle={lookStyle} />
      <span className="ns-card-name"><span>{nextSceneText('with')}</span><b>{nextSceneName(up.key)}</b></span></span>
    {up.another && <button type="button" className="hr-button ns-card-other" disabled={disabled} title={nextSceneText('anotherHint')} onClick={onAnother}><Icon name="shuffle" size={17} />{nextSceneText('another')}</button>}
  </div>;
}

export function ComingIn({ state, view, offset, lookStyle }: { state: RoomSnapshot; view: NextSceneView; offset: number; lookStyle?: CSSProperties | undefined }) {
  const t = useTexts('host-room'); const row = state.view.status === 'FINISHED' ? undefined : state.runningOrder?.find(entry => entry.state === 'now');
  const whole = Date.parse(view.until) - Date.parse(view.at); const gone = Math.max(0, Date.now() + offset - Date.parse(view.at));
  return <div className="ns-card" role="status">
    <Tile fit={view.fit} game={view.game} lookStyle={lookStyle} />
    <span className="ns-card-what"><span>{nextSceneText('comingIn')}</span><b>{row ? rowName(row, t) : nextSceneText('awards')}</b></span>
    <span className="ns-card-bar" aria-hidden="true"><i key={view.at} style={{ animationDuration: `${whole}ms`, animationDelay: `${-Math.round(gone)}ms` }} /></span>
  </div>;
}
