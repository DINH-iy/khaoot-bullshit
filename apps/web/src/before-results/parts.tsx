import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { at, f, Face, More, u, Words } from '../results/parts.js';
import { resultText } from '../results/words.js';
import type { Entrant } from '../results/model.js';
import { closedCards, crowd, lanesOf } from './layout.js';

/** Somebody waiting for the result. `out`: they did not answer. */
export interface Waiting { entrant: Entrant; out: boolean; /** While people play (page 64): their answer is in, so they stand still with a tick; in a team, each member's own. */ done?: boolean; doneIds?: readonly string[] }
export type Box = readonly [left: number, top: number, width: number, height: number];

/** A face that cannot stand still. */
export const Hop = ({ children, index }: { children: ReactNode; index: number }) => <span className="be-hop" style={{ '--w': `${-(index % 6) * .2}s` } as CSSProperties}>{children}</span>;
/** The green tick of who is done, at the bottom right of a face. */
export const Tick = ({ size }: { size: number }) => <span className="be-tick" style={{ width: u(size * .34), height: u(size * .34), right: u(size * -.06), bottom: u(size * -.02) }}><Icon name="check" /></span>;
export const HopFace = ({ who, size, index, mask }: { who: Waiting; size: number; index: number; mask?: ReactNode }) => {
  const face = <span className="res-person-face"><Face entrant={who.entrant} size={size} out={who.out} />{mask}{who.done && <Tick size={size} />}</span>;
  return who.done ? face : <Hop index={index}>{face}</Hop>;
};
/** An icon in board units. */
export const Pic = ({ name, size, color, full = false }: { name: IconName; size: number; color?: string; full?: boolean }) => <i className={`be-icon${full ? ' is-full' : ''}`} style={{ width: u(size), height: u(size), ...(color ? { color } : {}) }}><Icon name={name} size={size} /></i>;
/** A question mark in the title's letters. */
export const Asks = ({ size, color = 'var(--ac)', style }: { size: number; color?: string; style?: CSSProperties }) => <b className="be-asks res-head" aria-hidden="true" style={{ color, fontSize: f(size), ...style }}>?</b>;
export const Card = ({ box, className = '', style, children }: { box: Box; className?: string; style?: CSSProperties; children?: ReactNode }) => <div className={`res-card ${className}`} style={{ ...at(...box), ...style }}>{children}</div>;

/** A name under a face, over the gap beside it when it is long. */
const Name = ({ who, size, width, gap }: { who: Waiting; size: number; width: number; gap: number }) => <b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ width: u(width + gap - 6), margin: `${u(size * .3)} ${u(-(gap - 6) / 2)} 0`, textAlign: 'center', fontSize: f(size), fontWeight: 700, lineHeight: 1.15 }}>{who.entrant.name}</b>;
/** Everybody in a box: on one line with their names, in smaller rows with many; teams with their name and their players. */
export function People({ people, box, face, gap, name, mask }: { people: readonly Waiting[]; box: Box; face: number; gap: number; name: number; mask?: (size: number) => ReactNode }) {
  const [, , width, height] = box; if (!people.length) return null;
  if (people[0]?.entrant.team && people.every(who => who.entrant.team!.members.length <= 6)) { const scale = teamScale(people, width, height); if (scale >= .5) return <div className="res-faces" style={{ ...at(...box), gap: u(110 * scale), flexWrap: 'nowrap' }}>{people.map((who, index) => <TeamLine key={who.entrant.key} who={who} scale={scale} index={index} />)}</div>; }
  const look = crowd(people.length, width, height, { face, gap, name });
  return <div className="be-people" style={at(...box)}><div className="res-faces" style={{ gap: `${u(10)} ${u(look.gap)}`, width: u(look.perRow * (look.face + look.gap) - look.gap + 1) }}>
    {people.slice(0, look.shown).map((who, index) => <span key={who.entrant.key} className="res-column" style={{ width: u(look.face) }}><HopFace who={who} size={look.face} index={index} mask={mask?.(look.face)} />{look.name !== null && <Name who={who} size={look.name} width={look.face} gap={look.gap} />}</span>)}
    <More count={look.more} /></div></div>;
}
/** How much smaller the teams stand when they would not fit beside each other. */
function teamScale(people: readonly Waiting[], width: number, height: number) { const wide = people.reduce((sum, { entrant }) => sum + 88 + Math.min(300, entrant.name.length * 24) + entrant.team!.members.length * 126, 0); return Math.min(1, height / 120, width / (wide + 110 * (people.length - 1))); }
export const TeamTile = ({ who, size }: { who: Waiting; size: number }) => <span className="be-tile" style={{ width: u(size), height: u(size), background: who.entrant.team?.color, fontSize: u(size * .57) }}>{who.entrant.team?.mark}</span>;
function TeamLine({ who, scale, index }: { who: Waiting; scale: number; index: number }) {
  return <span className="res-row-in" style={{ gap: u(16 * scale) }}><span className="res-row-in" style={{ gap: u(12 * scale) }}><TeamTile who={who} size={60 * scale} /><b className="res-cut" style={{ maxWidth: u(300 * scale), fontSize: f(40 * scale), fontWeight: 700 }}>{who.entrant.name}</b></span><Members who={who} size={110 * scale} gap={16 * scale} index={index} /></span>;
}
/** A team's players in a row, a few and a number with a big team. */
export function Members({ who, size, gap, index = 0, most = 6 }: { who: Waiting; size: number; gap: number; index?: number; most?: number }) {
  const { members } = who.entrant.team!; const shown = members.length > most ? members.slice(0, most - 1) : members;
  return <span className="res-row-in" style={{ gap: u(gap), flex: 'none' }}>{shown.map((member, at) => <HopFace key={member.id} who={{ out: who.out, done: who.doneIds?.includes(member.id) ?? who.done ?? false, entrant: { ...who.entrant, key: member.id, person: member, team: null } }} size={size} index={index + at} />)}{shown.length < members.length && <b className="res-value" style={{ fontSize: f(size * .4) }}>+{members.length - shown.length}</b>}</span>;
}

/** A row per team, with its players and its result still closed. */
export function TeamRows({ people }: { people: readonly Waiting[] }) {
  const fit = lanesOf(people.length, 160, 190, people.length > 2 ? 206 : 246); const s = fit.scale;
  return <>{people.map((who, index) => <div key={who.entrant.key} className="res-card be-row" style={{ ...at(64, fit.tops[index]!, 1312, fit.height), gap: u(26 * s), padding: `0 ${u(44)} 0 ${u(30)}`, background: `color-mix(in srgb, ${who.entrant.team!.color} 30%, var(--s))` }}>
    <Members who={who} size={112 * s} gap={26 * s} index={index} most={5} /><TeamTile who={who} size={57 * s} /><b className="res-cut be-grow" style={{ marginLeft: u(-14 * s), fontSize: f(38 * s) }}>{who.entrant.name}</b><Asks size={64 * s} /></div>)}</>;
}
/** Too many for a row or a card each: a small closed card per player. */
export function ClosedCards({ people }: { people: readonly Waiting[] }) {
  const fit = closedCards(people.length); const s = fit.scale;
  return <>{people.slice(0, fit.shown).map((who, index) => { const place = fit.places[index]!; return <div key={who.entrant.key} className="res-column" style={{ ...at(place.x, place.y, 121 * s), justifyContent: 'flex-start' }}>
    <span className="be-closed be-sway" style={{ width: u(92 * s), height: u(100 * s), '--w': `${-(index % 7) * .2}s` } as CSSProperties}><Asks size={58 * s} color="currentColor" /></span>
    <span style={{ marginTop: u(-34 * s) }}><HopFace who={who} size={70 * s} index={index} /></span><b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ maxWidth: '100%', marginTop: u(4 * s), fontSize: f(Math.max(16, 18 * s)), lineHeight: 1.15 }}>{who.entrant.name}</b></div>; })}
    {fit.more > 0 && <b className="res-more" style={{ position: 'absolute', right: u(64), top: u(758) }}>{resultText('labelAndMore', { count: fit.more })}</b>}</>;
}
/** An answer's words in the letters of the titles, as large as they fit. */
export const Label = ({ text, width, height, size, left = false }: { text: string; width: number; height: number; size: number; left?: boolean }) => <span className="be-label"><Words text={text} width={width} height={height} largest={size} smallest={14} left={left} /></span>;
