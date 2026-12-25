import type { RoomSnapshot } from '@party/contracts';
import { useMemo } from 'react';
import { labelFor } from './labels.js';
import { resultOf, type Answer, type Entrant, type Stage } from './model.js';
import { Crown, Face, More, Points, Ranking, Small, u } from './parts.js';
import { minigameTitle } from './titles.js';
import { clapBeatCount } from '@party/contracts';
import './results.css';

/** The most faces a phone shows under the first three. */
const MOST = 40;
/** Who had the same, together; everybody in one pile when nearly all are different. */
export function phonePiles(rest: readonly Entrant[], label: (entrant: Entrant) => string): { label: string; people: Entrant[] }[] {
  const piles = new Map<string, Entrant[]>(); for (const entrant of rest) piles.set(label(entrant), [...piles.get(label(entrant)) ?? [], entrant]);
  return piles.size <= 6 && piles.size < Math.max(2, rest.length) ? [...piles].map(([name, people]) => ({ label: name, people })) : rest.length ? [{ label: '', people: [...rest] }] : [];
}

/** Everyone's result on a phone when no shared screen shows it (page 60): what happened, the first three with their name, and the others in piles. */
export function PhoneEveryone({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: Answer }) {
  const result = useMemo(() => resultOf(state, stage, answer), [state, stage, answer]); // The doors have no places: whoever opened the best one comes first.
  const entrants = result.game === 'lucky-doors' ? [...result.entrants].sort((one, other) => Number(other.milli) - Number(one.milli)) : result.entrants; if (!entrants.length) return null;
  const label = labelFor(result); const top = entrants.slice(0, 3); const rest = entrants.slice(3); const shown = rest.slice(0, MOST); const title = minigameTitle(result, clapBeatCount(result.settings));
  return <section className="res-phone" aria-label={title}>
    <h3 aria-hidden="true">{title}</h3>
    <div className="res-phone-top" aria-hidden="true">{top.map(entrant => <span key={entrant.key} className="res-person">{entrant.winner && <Crown size={34} style={{ marginBottom: u(-7) }} />}<Face entrant={entrant} size={entrant.winner ? 78 : 62} out={entrant.entry.value === null && !entrant.milli} />
      <b className="res-person-name">{entrant.name}</b><span className="res-value">{label(entrant)}</span><Points milli={entrant.milli} size={16} /></span>)}</div>
    {phonePiles(shown, label).map(pile => <div key={pile.label} className="res-phone-pile" aria-hidden="true">{pile.label && <span className="res-value">{pile.label}</span>}<span className="res-faces" style={{ justifyContent: 'flex-start' }}>{pile.people.map(entrant => <Small key={entrant.key} entrant={entrant} size={40} out={entrant.entry.value === null && !entrant.milli} delay={0} />)}</span></div>)}
    <More count={rest.length - shown.length} />
    <div className="visually-hidden"><Ranking entrants={entrants} value={label} /></div>
  </section>;
}
