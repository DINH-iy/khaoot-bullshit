import type { RoomSnapshot } from '@party/contracts';
import { TeamTile, type Waiting } from '../before-results/parts.js';
import type { Stage } from '../results/model.js';
import { f, Face, u } from '../results/parts.js';
import { seat } from '../results/rounds/shared.js';
import './shows.css';

// A team as the shows of Pass the pencil, Draw together and one bus write it: its letter, its name and its players.

/** A team of this round, with a tick on the members who are done. */
export const teamOf = (state: RoomSnapshot, stage: Stage, teamId: string, doneIds: readonly string[] = [], done = false): Waiting => ({ entrant: seat(state, stage, { playerId: null, teamId }), out: false, doneIds, done });
/** Its players as people of their own. */
export const membersOf = (who: Waiting): Waiting[] => (who.entrant.team?.members ?? []).map(person => ({ out: who.out, done: who.done || Boolean(who.doneIds?.includes(person.id)), entrant: { ...who.entrant, key: person.id, name: person.name, person, team: null } }));

/** The letter and the name, never wider than `width`. */
export const Tag = ({ who, tile, name, width }: { who: Waiting; tile: number; name: number; width?: number }) => <span className="res-row-in play-tag" style={{ gap: u(tile * .24), ...(width ? { maxWidth: u(width) } : {}) }}><TeamTile who={who} size={tile} />
  <b className="res-cut" style={{ fontSize: f(name) }}>{who.entrant.name}</b></span>;
/** Its players standing still, as many as fit. */
export function Still({ who, size, width }: { who: Waiting; size: number; width: number }) {
  const members = who.entrant.team?.members ?? []; const holds = Math.max(1, Math.floor(width / size)); const shown = members.length > holds ? members.slice(0, Math.max(1, holds - 1)) : members;
  return <span className="res-row-in" style={{ flex: 'none' }}>{shown.map(person => <Face key={person.id} entrant={{ person, team: null }} size={size} />)}{shown.length < members.length && <b className="res-value" style={{ marginLeft: u(8), fontSize: f(size * .42) }}>+{members.length - shown.length}</b>}</span>;
}
/** Three dots that keep moving: somebody is thinking. */
export const Thinking = ({ size = 16 }: { size?: number }) => <span className="play-thinking" aria-hidden="true">{[0, 1, 2].map(index => <i key={index} style={{ width: u(size), height: u(size) }} />)}</span>;
