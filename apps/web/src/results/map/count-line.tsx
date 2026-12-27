import type { GeoScale } from '@party/contracts';
import { at, Crown, f, Face, Lines, Points, Small, u } from '../parts.js';
import type { Entrant } from '../model.js';
import { countPlaces, numberSpots, SMALL_FACE, TRACK } from './count-scale.js';

export interface Counted { entrant: Entrant; number: number }
/** Where and how many: everybody's number on one line, the real one in the accent. `people`: best first. */
export function CountLine({ people, real, scale, write, shown }: { people: readonly Counted[]; real: number; scale: GeoScale; write: (value: number) => string; shown: number }) {
  const line = numberSpots(people.map(person => person.number), real, scale); const { named, small, more } = countPlaces(line.spots); const many = small.length > 0;
  return <div className="mr-count" style={{ opacity: shown, transform: `translateY(${u(40 * (1 - shown))})` }} aria-hidden="true">
    <span className="mr-panel" style={at(64, 560, 1312, 214)} />
    <span className="mr-track" style={at(TRACK.from, 690, TRACK.to - TRACK.from, 14)} />
    <Lines>{people.map(({ entrant }, index) => index < named.length && Math.abs(named[index]! - line.spots[index]!) > 60 && <path key={entrant.key} d={`M${named[index]} 664L${line.spots[index]} 688`} style={{ stroke: 'var(--t)', strokeOpacity: .4, strokeWidth: 3 }} />)}
      <rect x={line.real - 4} y="650" width="8" height="64" rx="4" style={{ fill: 'var(--ac)' }} />
      {people.map(({ entrant }, index) => <circle key={entrant.key} cx={line.spots[index]} cy="697" r="9" style={{ fill: entrant.winner ? 'var(--ac)' : 'var(--t)' }} />).reverse()}</Lines>
    {named.map((x, index) => { const { entrant, number } = people[index]!; const words = write(number);
      return <span key={entrant.key} className="mr-said" style={at(x - 104, 566, 208, 116)}>
        <span className="res-person-face"><Face entrant={entrant} size={72} />{entrant.winner && <Crown size={34} style={{ position: 'absolute', left: u(19), top: u(-20) }} />}</span>
        <span className="mr-words" style={{ maxWidth: u(208 - 84) }}><span className="mr-line" data-fit={`said${index}`}><b style={{ fontSize: `calc(${f(23)} * var(--less, 1))` }}>{words}</b></span><Points milli={entrant.milli} size={20} /></span></span>; })}
    {many ? <>{small.map((x, index) => { const { entrant } = people[named.length + index]!; return <Small key={entrant.key} entrant={entrant} size={SMALL_FACE} delay={0} style={{ position: 'absolute', left: u(x - SMALL_FACE / 2), top: u(722) }} />; })}
      {more > 0 && <b className="res-more" style={{ position: 'absolute', left: u(1262), top: u(726) }}>+{more}</b>}</>
      : <b className="mr-real res-head" style={{ ...at(Math.max(64, Math.min(976, line.real - 200)), 716, 400), fontSize: f(38) }}>{write(real)}</b>}
  </div>;
}
