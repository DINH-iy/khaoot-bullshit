import type { ReactNode } from 'react';
import { along, arrival, FEW, hanging, PILE, pilesUnder, spread, type Scale } from '../measure.js';
import { at, f, Lines, More, Person, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

export interface LineSpec {
  /** Where somebody is on the scale; null: before the start (too early). */ spot: (entrant: Entrant) => number | null;
  label: (entrant: Entrant) => ReactNode; target: number; targetLabel: string; scale: Scale;
  /** The scale with many players, when it is not the same. */ scaleMany?: Scale;
  /** Cut the Line shows its own bar with the right share filled. */ bar?: boolean; /** Reaction: the line starts at GO!, in green. */ go?: boolean;
}
const TRACK = { from: 64, to: 1376 }; const BAR = { from: 120, to: 1320 }; const GO = { few: 368, many: 490 };

/** Closest wins: everyone hangs above the line, joined to the spot where they landed. From 13 the first three do, and the others pile up under it. */
export function LineResult({ entrants, spec }: { entrants: readonly Entrant[]; spec: LineSpec }) {
  return entrants.length <= FEW.line ? <Few entrants={entrants} spec={spec} /> : <Many entrants={entrants} spec={spec} />;
}

function Few({ entrants, spec }: { entrants: readonly Entrant[]; spec: LineSpec }) {
  const { bar, go } = spec; const sizes = hanging(entrants.length); const early = entrants.filter(entrant => spec.spot(entrant) === null);
  const range = bar ? BAR : go ? { from: GO.few, to: 1372 } : { from: 68, to: 1372 }; const xOf = (value: number) => along(value, spec.scale, range.from, range.to);
  const people = entrants.map((entrant, rank) => { const spot = spec.spot(entrant); return { entrant, rank, x: spot === null ? TRACK.from + (GO.few - TRACK.from) * (early.indexOf(entrant) + 1.05) / (early.length + 1) : xOf(spot) }; }).sort((a, b) => a.x - b.x);
  const half = Math.min(130, sizes.gap / 2 + 30); const columns = spread(people.map(person => person.x), sizes.gap, 114, 1326); const target = go ? GO.few : xOf(spec.target); const dot = bar ? 557 : 605;
  // From ten players a time (“4700 ms”) and its points do not fit beside each other.
  const stacked = sizes.gap < 130 && entrants.some(entrant => entrant.milli && String(spec.label(entrant)).length > 5);
  return <>
    {bar ? <><span className="res-card" style={{ ...at(120, 560, 1200, 92), borderRadius: u(20), background: 'color-mix(in srgb, var(--t) 13%, transparent)' }} />
      <span className="res-bar" style={{ ...at(120, 560, target - 120, 92), borderRadius: `${u(20)} 0 0 ${u(20)}`, background: 'color-mix(in srgb, color-mix(in srgb, var(--g) 70%, var(--t)) 55%, transparent)' }} /></> : null}
    <Lines>
      {!bar && <rect x="64" y="596" width="1312" height="20" rx="10" style={{ fill: 'var(--t)', fillOpacity: .16 }} />}
      {spec.targetLabel && <path d={`M${target} 538V674`} style={{ stroke: go ? 'var(--ok)' : 'var(--t)', strokeWidth: 7, strokeDasharray: '2 15' }} />}
      {people.map(({ entrant, x }, index) => <g key={entrant.key} className="res-fade" style={when(.9)}>
        <path d={bar ? `M${columns[index]} 442C${columns[index]} 500 ${x} 482 ${x} 552` : `M${columns[index]} 442C${columns[index]} 500 ${x} 530 ${x} 600`} style={entrant.winner ? { stroke: 'var(--ac)', strokeWidth: 7 } : { stroke: 'var(--t)', strokeOpacity: .38, strokeWidth: 4 }} />
        <circle cx={x} cy={dot} r={entrant.winner ? 12 : 8} style={entrant.winner ? { fill: 'var(--ac)' } : { fill: 'var(--t)', fillOpacity: .8 }} /></g>)}
    </Lines>
    {people.map(({ entrant, rank }, index) => { const out = spec.spot(entrant) === null; return <div key={entrant.key} className="res-hang res-in" style={{ ...at(columns[index]! - half, 190, half * 2, 244), ...when(arrival(rank, entrants.length)) }}>
      <Person entrant={entrant} out={out} stacked={stacked} width={Math.max(96, sizes.gap - 8)} value={spec.label(entrant)} sizes={{ face: sizes.face, winner: sizes.winner, crown: sizes.winner * .42, name: sizes.name, value: sizes.value, pill: sizes.pill }} /></div>; })}
    <div className={`res-target res-in${go ? ' is-go' : ''}`} style={{ ...at(Math.min(1376 - 260, Math.max(64 + 100, target)) - 260, 678, 520, 110), ...when(1.2) }}><b className="res-head" style={{ fontSize: f(70) }}>{spec.targetLabel}</b></div>
  </>;
}

function Many({ entrants, spec }: { entrants: readonly Entrant[]; spec: LineSpec }) {
  const { go } = spec; const scale = spec.scaleMany ?? spec.scale; const xOf = (value: number) => along(value, scale, go ? GO.many : PILE.left, PILE.right);
  const top = entrants.slice(0, 3).filter(entrant => spec.spot(entrant) !== null); const rest = entrants.slice(top.length);
  const heads = top.map((entrant, rank) => ({ entrant, rank, x: xOf(spec.spot(entrant)!) })).sort((a, b) => a.x - b.x); const columns = spread(heads.map(head => head.x), 250, 194, 1246);
  const target = go ? GO.many : xOf(spec.target); const early = rest.filter(entrant => spec.spot(entrant) === null);
  const { places, more } = pilesUnder(rest.map(entrant => { const spot = spec.spot(entrant); return spot === null ? 356 + early.indexOf(entrant) % 3 * PILE.column : xOf(spot); }));
  return <>
    <Lines>
      <rect x={PILE.left} y="508" width={PILE.right - PILE.left} height="16" rx="8" style={{ fill: 'var(--t)', fillOpacity: .18 }} />
      <path d={`M${target} 482V530`} style={{ stroke: go ? 'var(--ok)' : 'var(--ac)', strokeWidth: 9 }} />
      {heads.map(({ entrant, x }, index) => <path key={entrant.key} className="res-fade" d={`M${columns[index]} 424C${columns[index]} 470 ${x} 456 ${x} 506`}
        style={{ ...when(.9), ...(entrant.winner ? { stroke: 'var(--ac)', strokeWidth: 7 } : { stroke: 'var(--t)', strokeOpacity: .4, strokeWidth: 4 }) }} />)}
    </Lines>
    {heads.map(({ entrant, rank }, index) => <div key={entrant.key} className="res-hang res-in" style={{ ...at(columns[index]! - 130, 176, 260, 246), ...when(1.1 - rank * .2) }}>
      <Person entrant={entrant} width={244} value={spec.label(entrant)} sizes={{ face: rank < 2 ? 104 : 96, winner: 126, crown: 53, name: 24, value: 22, pill: 33 }} /></div>)}
    <div className={`res-target res-in${go ? ' is-go' : ''}`} style={{ ...at(64, 450, 230, 130), alignItems: 'center', justifyContent: 'flex-start', ...when(.2) }}><b className="res-head" data-fit="target" style={{ fontSize: `calc(64 * var(--qu) * var(--fit, 1))`, width: '100%' }}>{spec.targetLabel}</b></div>
    {rest.slice(0, places.length).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={PILE.face} out={spec.spot(entrant) === null} delay={arrival(index, places.length, .3)} style={{ position: 'absolute', left: u(places[index]!.x), top: u(places[index]!.y) }} />)}
    <More count={more} style={{ position: 'absolute', right: u(64), top: u(726) }} />
  </>;
}
