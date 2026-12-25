import { around, arrival, FEW, insideArc } from '../measure.js';
import { at, f, Lines, More, Person, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

/** Match the Angle: everyone's own angle on a half circle, with the right one dashed. */
export function AngleResult({ entrants, target, label }: { entrants: readonly Entrant[]; /** In tenths of a degree. */ target: number; label: (entrant: Entrant) => string }) {
  const many = entrants.length > FEW.angle; const shown = many ? entrants.slice(0, 3) : entrants; const rest = entrants.slice(shown.length); const y = many ? 740 : 716; const r = many ? 400 : 390;
  const angle = (entrant: Entrant) => (entrant.entry.angle ?? 0) / 10; const point = (degrees: number, radius: number): [number, number] => [720 + radius * Math.cos(degrees * Math.PI / 180), y - radius * Math.sin(degrees * Math.PI / 180)];
  const line = (degrees: number, radius = r) => `M720 ${y}L${point(degrees, radius).map(value => value.toFixed(1)).join(' ')}`; const boxes = around(shown.map(angle)); const inside = insideArc(rest.map(angle)); const [ax, ay] = point(target / 10, 130);
  return <>
    <Lines>
      <path d={`M${many ? 240 : 270} ${y}H${many ? 1200 : 1170}`} style={{ stroke: 'var(--t)', strokeWidth: 8 }} />
      <path d={`M${720 + r} ${y}A${r} ${r} 0 0 0 ${720 - r} ${y}`} style={{ stroke: 'var(--t)', strokeOpacity: .18, strokeWidth: 6 }} />
      {shown.map(entrant => <path key={entrant.key} className="res-fade" d={line(angle(entrant))} style={{ ...when(.9), ...(entrant.winner ? { stroke: 'var(--ac)', strokeWidth: 8 } : { stroke: 'var(--t)', strokeOpacity: .4, strokeWidth: 4 }) }} />)}
      <path d={line(target / 10, r + 4)} style={{ stroke: 'var(--t)', strokeWidth: 8, strokeDasharray: '2 16' }} />
      {!many && <path className="res-fade" d={`M850 ${y}A130 130 0 0 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`} style={{ stroke: 'var(--ac)', strokeWidth: 8, ...when(.3) }} />}
    </Lines>
    {rest.slice(0, inside.places.length).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={46} delay={arrival(index, inside.places.length, .3)} style={{ position: 'absolute', left: u(inside.places[index]!.x - 23), top: u(inside.places[index]!.y - 23) }} />)}
    {shown.map((entrant, index) => <div key={entrant.key} className="res-faces res-in" style={{ ...at(boxes[index]!.x - 120, boxes[index]!.y - (many ? 100 : 95), 240, many ? 200 : 190), ...when(arrival(index, shown.length, many ? .8 : .4)) }}>
      <Person entrant={entrant} width={236} value={label(entrant)} sizes={{ face: many ? 94 : 92, winner: many ? 118 : 112, crown: many ? 50 : 47, name: 24, value: 22, pill: 30 }} /></div>)}
    <b className="res-head res-in" style={{ ...(many ? at(64, 180, 400) : at(870, 592, 300)), color: 'var(--ac)', fontSize: f(66), ...when(many ? .2 : 1.2) }}>{(target / 10).toLocaleString()}°</b>
    <More count={inside.more} style={{ position: 'absolute', right: u(64), top: u(726) }} />
  </>;
}
