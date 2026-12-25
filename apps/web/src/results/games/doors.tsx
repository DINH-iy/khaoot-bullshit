import { formatPoints } from '../../room/results.js';
import { arrival, doors, fitFaces } from '../measure.js';
import { at, Lines, More, Person, Points, Small, u, when } from '../parts.js';
import type { Entrant, Result } from '../model.js';

/** Lucky doors: every door open with what was behind it, and everyone in front of the door they chose. */
export function DoorsResult({ result }: { result: Result }) {
  const amounts = result.answer.doorsMilli ?? []; const best = Math.max(...amounts.map(Number)); const choseDoor = (index: number) => result.entrants.filter(entrant => entrant.entry.value === index);
  const crowded = result.entrants.length > 6 || amounts.some((_, index) => choseDoor(index).length > 2) || amounts.length > 4; const fit = doors(amounts.length, crowded);
  return <>
    {amounts.map((milli, index) => { const won = Number(milli) === best && best > 0; return <div key={index} className={`res-door${won ? ' is-won' : ''}`} style={at(fit.lefts[index]!, fit.top, fit.width, fit.height)}>
      <span className="res-door-edge" style={{ width: u(fit.edge) }} />
      <b className="res-head" style={{ position: 'absolute', left: u(fit.edge), right: 0, top: u(crowded ? 26 : 40), textAlign: 'center', fontSize: `calc(${fit.number} * var(--qu) * var(--fit, 1))`, color: won ? 'var(--ac)' : Number(milli) === 0 ? 'var(--m)' : 'var(--t)' }}>{formatPoints(milli)}</b>
      <span className="res-door-leaf" style={when(0)} /></div>; })}
    <Lines><path d={`M67 ${crowded ? 656 : 583}H1373`} style={{ stroke: 'var(--t)', strokeOpacity: .26, strokeWidth: 6 }} /></Lines>
    {amounts.map((milli, index) => { const people = choseDoor(index); const out = Number(milli) === 0; const left = fit.lefts[index]!; return crowded ? <Crowd key={index} people={people} out={out} left={left} width={fit.width} />
      : <div key={index} className="res-faces" style={{ ...at(left - 20, 470, fit.width + 40, 230), alignContent: 'flex-start', alignItems: 'flex-start', gap: u(18), flexWrap: 'nowrap' }}>{people.map((entrant, rank) => {
        const won = Number(milli) === best && best > 0; return <Person key={entrant.key} entrant={{ ...entrant, winner: won }} out={out} width={people.length > 1 ? 150 : 300} delay={arrival(rank, people.length, won ? 1.1 : .7)} sizes={{ face: people.length > 1 ? 108 : 128, crown: 54, name: 26, pill: 33 }} />; })}</div>; })}
  </>;
}
function Crowd({ people, out, left, width }: { people: readonly Entrant[]; out: boolean; left: number; width: number }) {
  const fit = fitFaces(people.length, width - 16, 250, { largest: 82, gap: 6 }); const paid = people.find(entrant => entrant.milli)?.milli ?? null;
  return <><div className="res-pile" style={{ ...at(left + 8, 400, width - 16, 250), gap: u(6) }}>{people.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={{ ...entrant, winner: false }} size={fit.size} out={out} delay={arrival(people.length - 1 - index, people.length, .7)} />)}<More count={fit.more} /></div>
    <span className="res-in" style={{ ...at(left, 672, width, 45), display: 'flex', justifyContent: 'center', ...when(1.4) }}><Points milli={paid} size={30} /></span></>;
}
