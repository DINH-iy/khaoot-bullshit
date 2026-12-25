import { GRAPH_LEVEL, type GraphData } from '@party/contracts';
import { arrival, FEW, fitFaces, spread } from '../measure.js';
import { at, Crown, f, Face, Lines, More, Points, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

const LEFT = 100; const RIGHT = 1244; const TOP = 190; const COLORS = ['var(--ac)', '#5AA9FF', '#FF9F7A'];

/** Draw the Graph: the real line drawn over everyone's, the best beside the end of their own line. `sweep`: the line's playback, which the host controls. */
export function GraphResult({ entrants, graph, sweep }: { entrants: readonly Entrant[]; graph: GraphData; sweep: 'once' | 'playback' }) {
  const many = entrants.length > FEW.graph; const bottom = many ? 680 : 690; const split = LEFT + (graph.splitAt ?? .5) * (RIGHT - LEFT); const y = (value: number) => bottom - value / GRAPH_LEVEL * (bottom - TOP);
  const from = `M${split.toFixed(1)} ${y(graph.visible.at(-1)! * 10).toFixed(1)}`; const line = (values: readonly number[]) => values.map((value, index) => `L${(split + (index + 1) / values.length * (RIGHT - split)).toFixed(1)} ${y(value).toFixed(1)}`).join('');
  const shown = entrants.slice(0, many ? 3 : FEW.graph); const rest = entrants.slice(shown.length); const real = graph.hidden.map(value => value * 10); const end = (entrant: Entrant) => y(entrant.entry.graphLine?.at(-1) ?? 0);
  const order = shown.map((entrant, index) => ({ entrant, index })).sort((a, b) => end(a.entrant) - end(b.entrant)); const tops = spread(order.map(({ entrant }) => end(entrant) - 38), many ? 128 : 120, 200, bottom - 90);
  const color = (index: number) => shown[index]?.winner ? 'var(--ac)' : COLORS[index] ?? 'color-mix(in srgb, var(--t) 45%, var(--r-bg1))'; const row = fitFaces(rest.length, 1312, 60, { largest: 44, gap: 4 }); const clip = sweep === 'playback' ? 'res-graph-sweep' : 'res-draw';
  const labels: [number, string][] = [[LEFT, graph.startLabel ?? ''], [split, graph.splitLabel ?? ''], [RIGHT, graph.endLabel ?? '']];
  return <>
    <Lines>
      {(many ? [0, .5, 1] : [0, .25, .5, .75, 1]).map(share => <path key={share} d={`M${LEFT} ${bottom - share * (bottom - TOP)}H${RIGHT}`} style={{ stroke: 'var(--t)', strokeOpacity: .13, strokeWidth: 3 }} />)}
      <rect x={split} y={TOP} width={RIGHT - split} height={bottom - TOP} style={{ fill: 'var(--t)', fillOpacity: .05 }} />
      <path d={graph.visible.map((value, index) => `${index ? 'L' : 'M'}${(LEFT + index / (graph.visible.length - 1) * (split - LEFT)).toFixed(1)} ${y(value * 10).toFixed(1)}`).join('')} style={{ stroke: 'var(--t)', strokeWidth: 7 }} />
      <g className={sweep === 'playback' ? undefined : 'res-fade'} style={when(.9)}>
        {rest.map(entrant => entrant.entry.graphLine && <path key={entrant.key} d={from + line(entrant.entry.graphLine)} className={clip} pathLength={100} style={{ stroke: 'var(--t)', strokeOpacity: .15, strokeWidth: 4, strokeDasharray: 100 }} />)}
        {[...shown].reverse().map(entrant => { const index = shown.indexOf(entrant); return entrant.entry.graphLine && <path key={entrant.key} data-graph-trace={entrant.key} d={from + line(entrant.entry.graphLine)} className={clip} pathLength={100}
          style={{ stroke: color(index), strokeWidth: entrant.winner ? 8 : 5, strokeOpacity: entrant.winner ? 1 : .8, strokeDasharray: 100 }} />; })}</g>
      <path data-graph-answer="" className={clip} pathLength={100} d={from + line(real)} style={{ stroke: 'var(--t)', strokeWidth: 9, strokeDasharray: 100, ...when(.3) }} />
      <circle cx={split} cy={y(graph.visible.at(-1)! * 10)} r="13" style={{ fill: 'var(--t)' }} />
    </Lines>
    {labels.map(([x, text], index) => <span key={index} className="res-value res-cut" style={{ ...at(x - 110, many ? 684 : 700, 220, 30), textAlign: 'center', fontSize: f(22) }}>{text}</span>)}
    {order.map(({ entrant, index }, place) => <div key={entrant.key} className="res-in" style={{ ...at(1258, tops[place]!, 170), display: 'flex', alignItems: 'flex-start', gap: u(8), ...when(arrival(index, shown.length, .6)) }}>
      <span className="res-small"><Face entrant={entrant} size={many ? 78 : 76} />{entrant.winner && <Crown size={34} style={{ position: 'absolute', left: u(21), top: u(-24) }} />}</span>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: u(3), minWidth: 0 }}><b className="res-cut" style={{ maxWidth: u(86), fontSize: f(20) }}>{entrant.name}</b><Points milli={entrant.milli} size={20} /></span></div>)}
    {rest.length > 0 && <div className="res-faces" style={{ ...at(64, 712, 1312, 60), gap: u(4) }}>{rest.slice(0, row.shown).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={row.size} delay={arrival(index, row.shown, .4)} />)}<More count={row.more} /></div>}
    {/* Where the numbers come from: their makers ask to be named. */}
    {graph.source && <p className="res-value res-cut res-source" style={{ ...at(64, 774, 1312, 24), fontSize: f(17), textAlign: 'center' }}>{graph.source}</p>}
  </>;
}
