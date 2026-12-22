import { type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { clueLine } from './people.js';
import './geo.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The shared screen while guessing (board GEO “Shared screen · 1 the clue”): the clue (its picture big), and who has
 * locked in, as a count, a bar and faces. Never the pins: nobody copies.
 */
export function GeoScreenGuessing({ state, stage }: { state: RoomSnapshot; stage: Stage; offset: number }) {
  const g = useTexts('where-in-the-world');
  const picture = stage.media?.kind === 'image' ? stage.media : null;
  const answered = new Set(stage.answeredIds ?? []);
  const count = stage.answeredIds ? answered.size : stage.submittedCount; const total = stage.eligibleCount || state.players.length;
  const faces = [...state.players].sort((a, b) => Number(answered.has(b.id)) - Number(answered.has(a.id))).slice(0, 12);
  const line = clueLine(stage);
  return <div className={`geo-screen-clue${picture ? ' has-picture' : ''}`}>
    {picture && <img className="geo-screen-picture" src={picture.url} alt={picture.alt ?? ''} />}
    <div className="geo-screen-side">
      <p className="geo-screen-title">{stage.prompt}</p>
      <p className="geo-screen-how">{line && line !== g('cluePicture') ? `${line}. ` : ''}{g('screenHow')}</p>
      <div className="geo-screen-locked" role="status">
        <p className="geo-screen-locked-line"><strong>{g('lockedCount', { count, total })}</strong><span>{g('pinsHidden')}</span></p>
        <span className="geo-screen-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round(count / total * 100) : 0}%` }} /></span>
        <span className="geo-screen-faces" aria-hidden="true">{faces.map(player => <span key={player.id} className={answered.has(player.id) ? 'is-in' : undefined}><Avatar look={player.look} size={30} /></span>)}</span>
      </div>
    </div>
  </div>;
}
