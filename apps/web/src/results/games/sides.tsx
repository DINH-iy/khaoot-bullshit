import type { CSSProperties, ReactNode } from 'react';
import { arrival, fitFaces, fitNamed } from '../measure.js';
import { at, f, More, Person, Points, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

/** One side of a choice with everyone who took it: with names and points while they fit, else faces, the points beside the word. */
export function SidePanel({ box, kind, entrants, head, word, size = 44, headHeight, gap = 34, mask, largest = 150, delay = 0, crowd = 88, crowded }: { box: [number, number, number, number]; kind: 'won' | 'plain' | 'bad'; entrants: readonly Entrant[]; head?: ReactNode; word: ReactNode; size?: number;
  /** How much of the side its picture and words take. */ headHeight: number; gap?: number; mask?: (size: number) => ReactNode; /** The biggest face (an impostor's, with a mask). */ largest?: number; delay?: number; /** The biggest face in a crowd. */ crowd?: number; /** Both sides of a screen look alike: faces only. */ crowded: boolean }) {
  const [x, y, width, height] = box; const out = kind === 'plain'; const room = height - headHeight - 60; const inner = width - 56; const same = [...new Set(entrants.map(entrant => entrant.milli))]; const together = same.length === 1 ? same[0]! : null;
  const named = crowded ? null : fitNamed(entrants.length, inner, room, entrants.some(entrant => entrant.milli), largest); const fit = fitFaces(entrants.length, inner, room, { largest: crowd, gap: 8 });
  const perRow = named ? Math.max(1, Math.min(entrants.length, Math.floor((inner + named.gap) / (named.face + named.gap)))) : 1; const across = entrants.length > 2 ? named?.gap ?? 0 : gap;
  return <div className={`res-side${kind === 'won' ? ' is-won' : kind === 'bad' ? ' is-bad' : ''} res-in`} style={{ ...at(x, y, width, height), ...when(delay) }}>
    {head}<span className="res-side-word" style={{ fontSize: f(size) }}>{word}{!named && kind !== 'bad' && <Points milli={together} size={30} />}</span>
    {named ? <span className="res-faces" style={{ gap: `${u(18)} ${u(entrants.length > 2 ? named.gap : gap)}`, marginTop: u(26), width: u(inner) }}>{entrants.map((entrant, index) => <Person key={entrant.key} entrant={{ ...entrant, winner: false }} out={out} width={Math.min(named.face + 30, (inner - across * (perRow - 1)) / perRow)} delay={delay + arrival(index, entrants.length, .1)}
      sizes={{ face: named.face, name: named.name, pill: named.pill }} mask={mask?.(named.face)} {...(mask && entrants.length === 1 ? { tilt: -7 } : {})} />)}</span>
      : <span className="res-faces" style={{ gap: u(8), marginTop: u(22), width: u(inner) }}>{entrants.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={{ ...entrant, winner: false }} size={fit.size} out={out} delay={delay + arrival(index, fit.shown, .1)} />)}<More count={fit.more} /></span>}
  </div>;
}
/** The mask of an impostor (Undercover), over the face. */
export const Mask = ({ size }: { size: number }) => <svg aria-hidden="true" viewBox="0 0 160 70" style={{ position: 'absolute', left: u(size * .12), top: u(size * .24), width: u(size * .76), height: u(size * .33), overflow: 'visible' } as CSSProperties}>
  <path fill="#1c1626" d="M4 16Q40 -4 80 14Q120 -4 156 16Q158 62 112 62Q90 60 80 44Q70 60 48 62Q2 62 4 16z" />{[46, 114].map((x, index) => <g key={x}><ellipse cx={x} cy="32" rx="17" ry="11" fill="#fff" /><circle cx={index ? 110 : 50} cy="33" r="6" fill="#1c1626" /></g>)}</svg>;
