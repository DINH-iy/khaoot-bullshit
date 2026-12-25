import type { ReactNode } from 'react';
import { arrival, piles, rows } from '../measure.js';
import { at, Crown, f, Face, More, Points, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

/** Step by step: a row each, with every step. */
export function RowsResult({ entrants, steps, label }: { entrants: readonly Entrant[]; steps: (entrant: Entrant, scale: number) => ReactNode; label: (entrant: Entrant) => ReactNode }) {
  const fit = rows(entrants.length); const face = Math.round(98 * fit.scale);
  return <>{entrants.map((entrant, index) => <div key={entrant.key} className={`res-card res-row res-in${entrant.winner ? ' is-won' : ''}`} style={{ ...at(180, fit.tops[index]!, 1080, fit.height), padding: `0 ${u(26)} 0 ${u(24)}`, gap: u(26), ...when(arrival(index, entrants.length)) }}>
    <span className="res-small"><Face entrant={entrant} size={face} />{entrant.winner && <Crown size={face * .45} style={{ position: 'absolute', left: u(face * .27), top: u(-face * .31) }} />}</span>
    <b className="res-cut" style={{ width: u(170), flex: 'none', fontSize: f(32) }}>{entrant.name}</b>
    <span className="res-row-steps">{steps(entrant, fit.scale)}</span>
    <b style={{ flex: 'none', fontSize: f(36), fontWeight: 700 }}>{label(entrant)}</b>
    <span style={{ minWidth: u(92), display: 'flex', justifyContent: 'flex-end' }}><Points milli={entrant.milli} size={28} /></span></div>)}</>;
}

export interface Pile { key: string; entrants: Entrant[]; label: ReactNode; won: boolean; out?: boolean }
/** From six: everyone with the same result together, all faces the same size. */
export function PilesResult({ list, top }: { list: readonly Pile[]; top?: number }) {
  const fit = piles(list.map(pile => pile.entrants.length), top); const total = Math.max(...list.map(pile => pile.entrants.length));
  return <>{list.map((pile, index) => { const column = fit.columns[index]!; const same = [...new Set(pile.entrants.map(entrant => entrant.milli))];
    return <div key={pile.key}><div className="res-pile" style={{ ...at(column.x, fit.top, fit.width, fit.height), padding: `0 ${u(12)}`, gap: u(4) }}>
      {pile.entrants.slice(0, column.shown).map((entrant, at) => <Small key={entrant.key} entrant={{ ...entrant, winner: false }} size={fit.size} out={pile.out ?? false} delay={arrival(total - 1 - at, total, .3)} />)}<More count={column.more} /></div>
      <div className={`res-pile-label${pile.won ? ' is-won' : ''}`} style={at(column.x + 8, 650, fit.width - 16, 112)}>{pile.label}{same.length === 1 && <Points milli={same[0]!} size={24} />}</div></div>; })}</>;
}
