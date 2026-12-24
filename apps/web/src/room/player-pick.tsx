import type { PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import './player-pick.css';

/** How many faces get big tiles; with more, the faces get smaller and the list scrolls (page 53, 33). */
const BIG = 6;

/**
 * Phone: pick one player by their face (board 53/33): faces with names as tiles, two across; past six, smaller faces three
 * across in a list that scrolls. `fill`: the tiles share the screen's height (nothing else to show above them).
 */
export function PlayerPick({ people, choice, onChoice, disabled, legend, name, fill = false }: {
  people: readonly { id: string; name: string; look: PlayerLook }[]; choice: string | null; onChoice: (id: string) => void; disabled: boolean;
  legend: string; name: string; fill?: boolean;
}) {
  const many = people.length > BIG;
  return <fieldset className={`player-pick${many ? ' is-many' : ''}${fill && !many ? ' is-fill' : ''}`}>
    <legend className="visually-hidden">{legend}</legend>
    {/* (The grid is a box inside the fieldset: a fieldset does not stretch its rows to the height it is given.) */}
    <div className="pp-grid">{people.map(person => <label key={person.id} className="pp-tile" data-on={choice === person.id || undefined}>
      <input type="radio" name={name} value={person.id} checked={choice === person.id} disabled={disabled} onChange={() => onChoice(person.id)} />
      <span className="pp-face" aria-hidden="true"><Avatar look={person.look} size={many ? 48 : fill ? 84 : 64} /></span>
      <span className="pp-name">{person.name}</span>
    </label>)}</div>
  </fieldset>;
}
