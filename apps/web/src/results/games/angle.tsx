import { around, arrival, besideDial, DIAL, FEW, insideArc, insideDial } from '../measure.js';
import { at, Crown, f, Face, Lines, More, Person, Points, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

interface Props { entrants: readonly Entrant[]; /** In tenths of a degree. */ target: number; label: (entrant: Entrant) => string }
/** Match the Angle: everyone's own angle on a half circle, with the right one dashed; on a whole circle when an angle is past 180°. */
export function AngleResult(props: Props) {
  return props.target > 1800 || props.entrants.some(entrant => (entrant.entry.angle ?? 0) > 1800) ? <Whole {...props} /> : <Half {...props} />;
}

function Half({ entrants, target, label }: Props) {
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

function Whole({ entrants, target, label }: Props) {
  const many = entrants.length > FEW.angle; const shown = many ? entrants.slice(0, 3) : entrants; const rest = entrants.slice(shown.length); const { x, y, r } = DIAL;
  const angle = (entrant: Entrant) => (entrant.entry.angle ?? 0) / 10; const point = (degrees: number, radius: number) => [x + radius * Math.cos(degrees * Math.PI / 180), y - radius * Math.sin(degrees * Math.PI / 180)].map(value => value.toFixed(1)).join(' ');
  const boxes = besideDial(shown.map(angle)); const inside = insideDial(rest.map(angle));
  return <>
    <Lines>
      <circle cx={x} cy={y} r={r} style={{ stroke: 'var(--t)', strokeOpacity: .18, strokeWidth: 6 }} />
      <path d={`M${x} ${y}H${x + r}`} style={{ stroke: 'var(--t)', strokeWidth: 8 }} />
      {shown.map((entrant, index) => { const box = boxes[index]!; const edge = box.x + (box.x < x ? 54 : -54);
        return <path key={entrant.key} className="res-fade" d={`M${x} ${y}L${point(angle(entrant), r)}Q${point(angle(entrant), r + 24)} ${edge} ${box.y.toFixed(1)}`} style={{ ...when(.9), ...(entrant.winner ? { stroke: 'var(--ac)', strokeWidth: 8 } : { stroke: 'var(--t)', strokeOpacity: .4, strokeWidth: 4 }) }} />; })}
      <path d={`M${x} ${y}L${point(target / 10, r + 4)}`} style={{ stroke: 'var(--t)', strokeWidth: 8, strokeDasharray: '2 16' }} />
      {!many && <path className="res-fade" d={`M${x + 80} ${y}A80 80 0 ${target > 1800 ? 1 : 0} 0 ${point(target / 10, 80)}`} style={{ stroke: 'var(--ac)', strokeWidth: 8, ...when(.3) }} />}
    </Lines>
    {rest.slice(0, inside.places.length).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={44} delay={arrival(index, inside.places.length, .3)} style={{ position: 'absolute', left: u(inside.places[index]!.x - 22), top: u(inside.places[index]!.y - 22) }} />)}
    {shown.map((entrant, index) => { const box = boxes[index]!; const left = box.x < x; const size = entrant.winner ? 92 : 78;
      return <div key={entrant.key} className={`res-beside res-in${left ? ' is-left' : ''}`} style={{ ...at(left ? 64 : box.x - 46, box.y - 50, left ? box.x + 46 - 64 : 1376 - box.x + 46, 100), ...when(arrival(index, shown.length, many ? .8 : .4)) }}>
        <span className="res-beside-face"><Face entrant={entrant} size={size} />{entrant.winner && <Crown size={34} style={{ position: 'absolute', left: u(size / 2 - 17), top: u(-26) }} />}</span>
        <span className="res-beside-words"><b className="res-cut" style={{ fontSize: f(28) }}>{entrant.name}</b><span><span className="res-value" style={{ fontSize: f(24) }}>{label(entrant)}</span><Points milli={entrant.milli} size={20} /></span></span></div>; })}
    <b className="res-head res-in" style={{ ...at(520, 682, 400), textAlign: 'center', color: 'var(--ac)', fontSize: f(66), ...when(many ? .2 : 1.2) }}>{(target / 10).toLocaleString()}°</b>
    <More count={inside.more} style={{ position: 'absolute', left: u(880), top: u(714) }} />
  </>;
}
