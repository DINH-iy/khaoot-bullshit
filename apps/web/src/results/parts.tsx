import { useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { useReducedMotion } from '../how-it-works/timeline.js';
import { useFit } from '../how-it-works/fit.js';
import { useText } from '../presentation/look.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { translate } from '../i18n/texts.js';
import { signed, useResultTexts } from './words.js';
import { fitText } from './measure.js';
import { useWalkIn } from './walk.js';
import type { Entrant } from './model.js';
import './results.css';

// The parts every result screen is made of (page 60). Places and sizes are in board units: `u` for a place or a picture,
// `f` for letters (they also follow the room's text size, and shrink inside a `data-fit` line that would not fit, up to 1.3 times, so everybody keeps fitting).
export const u = (value: number) => `calc(${Math.round(value * 100) / 100} * var(--qu))`;
export const f = (value: number) => `calc(${Math.round(value * 100) / 100} * var(--rf) * var(--fit, 1))`;
export const at = (left: number, top: number, width: number, height?: number): CSSProperties => ({ position: 'absolute', left: u(left), top: u(top), width: u(width), ...(height === undefined ? {} : { height: u(height) }) });
/** When something comes in, in seconds after the answer. */
export const when = (seconds: number) => ({ '--at': `${seconds}s` }) as CSSProperties;

export interface TitleLook { top: number; size: number; left?: boolean }
/**
 * One result screen: the game's name small at the top left, the title, and everyone in the game. `wait`: how long the
 * answer takes before anybody comes in (a coin in the air, the wheel); `ranking`: everyone, for a screen reader.
 */
export function ResultScreen({ icon, name, title, look, fresh, paused, wait = 0, tint, ranking, children, under, hand, className = '' }: { icon: IconName; name: string; title: ReactNode; look?: TitleLook | undefined; fresh: boolean; paused: boolean; wait?: number;
  tint: CSSProperties; ranking: ReactNode; children?: ReactNode; /** What fills the whole screen behind the board (a map), and what a hand on it does. */ under?: ReactNode; hand?: HTMLAttributes<HTMLElement>; className?: string }) {
  const root = useRef<HTMLDivElement>(null); const reduced = useReducedMotion(); useFit(root, typeof title === 'string' ? title : name); useWalkIn(root, fresh && !reduced);
  return <section ref={root} className={`res${fresh && !reduced ? ' is-moving' : ''}${paused ? ' is-paused' : ''}${className ? ` ${className}` : ''}`} style={{ ...tint, '--wait': `${wait}s` } as CSSProperties} aria-label={translate('play', 'roundResults')} {...hand}>
    {under}
    <div className="res-board">
      <p className="res-name"><Icon name={icon} size={28} /><span>{name}</span></p>
      {title !== null && look && <h2 key={typeof title === 'string' ? title : 'title'} className={`res-title res-in${look.left ? ' is-left' : ''}`} data-fit="title" style={{ top: u(look.top), '--size': look.size, ...when(0) } as CSSProperties}>{title}</h2>}
      {children}
    </div>
    <div className="visually-hidden" role="status">{ranking}</div>
  </section>;
}

export const Crown = ({ size, style }: { size: number; style?: CSSProperties }) => <svg className="res-crown" viewBox="0 0 24 24" aria-hidden="true" style={{ width: u(size), height: u(size), ...style }}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.8 10H4.8z" /></svg>;
/** Words that keep inside their box over as many lines as it takes: as big as `largest`, bigger with the room's text size only while they still fit. */
export function Words({ text, width, height, largest, smallest = 16, left = false, line = 1.2, children }: { text: string; width: number; height: number; largest: number; smallest?: number; left?: boolean; line?: number; children?: ReactNode }) {
  const most = fitText(text, width, height, largest * 1.3, smallest);
  return <b className={`res-words${left ? ' is-left' : ''}`} style={{ fontSize: `min(${u(most)}, calc(${Math.max(smallest, largest)} * var(--rf)))`, lineHeight: line, WebkitLineClamp: Math.max(1, Math.floor(height / (most * line) + .05)) }}>{children ?? text}</b>;
}
/** Height, padding and letters of the points pill, by its letters. */
const PILL: Record<number, [number, number]> = { 16: [24, 9], 19: [28, 10], 20: [30, 11], 22: [33, 12], 24: [36, 13], 26: [39, 14], 28: [42, 15], 30: [45, 16], 32: [48, 18] };
/** The points: a pill for points won, red with a minus for points lost, nothing for none. */
export function Points({ milli, size }: { milli: string | null; size: number }) {
  if (!milli) return null; const [height, pad] = PILL[size] ?? [size * 1.5, size * .54];
  return milli.startsWith('-') ? <b className="res-loss" style={{ fontSize: f(size) }}>{signed(milli)}</b> : <b className="res-pill" style={{ height: f(height), padding: `0 ${f(pad)}`, fontSize: f(size) }}>{signed(milli)}</b>;
}
/** The letters of the pill of a height (the layouts work with heights). */
export const pillLetters = (height: number) => Math.round(height * 2 / 3);

/** A player's face, or a team as a tile in its colour with its players on it (more than four: three and a number). */
export function Face({ entrant, size, out = false }: { entrant: Pick<Entrant, 'person' | 'team'>; size: number; out?: boolean }) {
  const { person, team } = entrant; const box: CSSProperties = { width: u(size), height: u(size) };
  if (person) return <span className={`res-face${out ? ' is-out' : ''}`} data-face={person.id} style={box}><Avatar look={person.look} size={size} /></span>;
  if (!team) return null;
  const shown = team.members.slice(0, team.members.length > 4 ? 3 : 4); const more = team.members.length - shown.length;
  return <span className={`res-face res-team${out ? ' is-out' : ''}`} data-face={team.id} style={{ ...box, background: team.color, fontSize: u(size * .5), '--in': u(shown.length + (more ? 1 : 0) > 1 ? size * .42 : size * .78) } as CSSProperties}>
    {size < 60 || !shown.length ? team.mark : <>{shown.map(member => <Avatar key={member.id} look={member.look} size={size * .42} />)}{more > 0 && <i style={{ fontSize: u(size * .24) }}>+{more}</i>}</>}</span>;
}

export interface PersonSizes { face: number; winner?: number; crown?: number; name: number; value?: number; pill: number }
/** Somebody standing somewhere: the face (a winner bigger, with a crown), the name, the value and the points. */
export function Person({ entrant, sizes, value, out = false, width, stacked = false, points = true, delay, mask, tilt, style }: { entrant: Entrant; sizes: PersonSizes; value?: ReactNode; out?: boolean; width?: number; /** The points under the value, where they do not fit beside it; everybody keeps the room for them, so the faces stay in one line. */ stacked?: boolean; points?: boolean; delay?: number; mask?: ReactNode; /** The face leans, in degrees. */ tilt?: number; style?: CSSProperties }) {
  const size = entrant.winner && !out ? sizes.winner ?? sizes.face : sizes.face; const crown = entrant.winner && !out ? sizes.crown ?? 0 : 0;
  return <span className={`res-person${delay === undefined ? '' : ' res-in'}`} style={{ ...(width ? { maxWidth: u(width) } : {}), ...(delay === undefined ? {} : when(delay)), ...style }}>
    {crown > 0 && <Crown size={crown} style={{ marginBottom: u(-Math.max(6, crown * .14)) }} />}
    <span className="res-person-face" style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}><Face entrant={entrant} size={size} out={out} />{mask}</span>
    <b className={`res-person-name${out ? ' is-out' : ''}`} style={{ fontSize: f(sizes.name) }}>{entrant.name}</b>
    {((value !== undefined && value !== null) || (points && entrant.milli)) && <span className="res-person-line" style={stacked ? { flexDirection: 'column', gap: u(3), minHeight: f((sizes.value ?? sizes.name) * 1.2 + 3 + sizes.pill) } : undefined} {...(width ? { 'data-fit': `line${Math.round(width / 40)}` } : {})}>{value !== undefined && value !== null && <span className="res-value" style={{ fontSize: f(sizes.value ?? sizes.name) }}>{value}</span>}
      {points && <Points milli={entrant.milli} size={pillLetters(sizes.pill)} />}</span>}
  </span>;
}

/** A small face in a pile, a row or a wall. */
export function Small({ entrant, size, out = false, delay, style }: { entrant: Entrant; size: number; out?: boolean; delay: number; style?: CSSProperties }) {
  return <span className="res-small res-in" style={{ ...when(delay), ...style }}><Face entrant={entrant} size={size} out={out} />{entrant.winner && !out && <Crown size={size * .5} style={{ position: 'absolute', left: '50%', top: u(-size * .34), marginLeft: u(-size * .25) }} />}</span>;
}
/** “and 12 more”, at the end of what did not fit. */
export function More({ count, style }: { count: number; style?: CSSProperties }) { const words = useResultTexts(); return count > 0 ? <span className="res-more" style={style}>{words('labelAndMore', { count })}</span> : null; }

/** Everyone, in words: place, name, value and points (the pictures are for the eyes). */
export function Ranking({ entrants, value }: { entrants: readonly Entrant[]; value: (entrant: Entrant) => string }) {
  const words = useResultTexts(); const text = useText();
  return <ol aria-label={text('minigame.places')}>{entrants.map(entrant => <li key={entrant.key}>{[entrant.place === null ? entrant.name : words('labelPlace', { place: entrant.place, name: entrant.name }), value(entrant), entrant.milli ? words('labelPoints', { points: signed(entrant.milli) }) : ''].filter(Boolean).join(', ')}</li>)}</ol>;
}
/** An svg over the whole board, in its own numbers. */
export const Lines = ({ children }: { children: ReactNode }) => <svg className="res-lines" viewBox="0 0 1440 810" aria-hidden="true">{children}</svg>;
