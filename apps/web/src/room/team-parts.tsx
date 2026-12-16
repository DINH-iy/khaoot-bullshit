import { useState } from 'react';
import { contrast, defaultLook, type RoomSnapshot } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';

/** The small pieces every team screen shares: the host's tools (teams.tsx) and the boards (team-board.tsx). */
export type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type Teams = NonNullable<Stage['teams']>;
export type Team = Teams['teams'][number];
export type Send = (type: string, extra: Record<string, unknown>) => void;

export const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
export const nameOf = (state: RoomSnapshot, playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? p('formerPlayer');
export const list = (state: RoomSnapshot, ids: string[]) => ids.length ? ids.map(id => nameOf(state, id)).join(', ') : p('nobodyYet');
export const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
export const how = { random: 'tRandom', skill: 'tSkill', host: 'tHost', players: 'tPlayers' } as const satisfies Record<Teams['formation'], TextKeyOf<'play'>>;

/** The names of the team colours players pick from (the drawing palette's names). */
const SWATCH_NAMES: Record<string, TextKeyOf<'drawing'>> = { '#e8505b': 'red', '#36a2eb': 'blue', '#5fb84a': 'green', '#e6b422': 'yellow', '#8e5be8': 'purple', '#f28c28': 'orange', '#f07aa8': 'pink', '#2bb3a3': 'teal', '#8d6e63': 'brown', '#9aa0ad': 'grey', '#4f6ae0': 'indigo', '#c2185b': 'wine' };
export const swatchName = (color: string) => SWATCH_NAMES[color] ? translate('drawing', SWATCH_NAMES[color]!) : color.toUpperCase();
/** A colour's name to give a team that did not name itself (the host's *Name the rest for them*). */
export const colourName = (color: string) => SWATCH_NAMES[color] ? translate('drawing', SWATCH_NAMES[color]!) : null;
/** A solid lower-case #rrggbb (the picker may give a see-through colour; teams stay solid). */
export const solid = (hex: string) => hex.slice(0, 7).toLowerCase();
/** Text that reads on a team's colour: near-black on light colours, white on the rest. */
export const inkOn = (color: string) => contrast('#000000', color) >= contrast('#ffffff', color) ? '#141414' : '#ffffff';

/** A Pick teams scene's three steps (owner, 15 Dec 2026): the teams are made, set up, then shown as they are. */
export type TeamStep = 'make' | 'setup' | 'final';
export const teamStepOf = (teams: Teams): TeamStep => !teams.forming ? 'final' : teams.naming ? 'setup' : 'make';

/** A team's name to type: saved when the field is left or on Enter; an empty field goes back to the name. */
export function TeamName({ name, label, disabled, onSave, className, visibleLabel = false }: { name: string; label: string; disabled: boolean; onSave: (name: string) => void; className: string; visibleLabel?: boolean }) {
  const [text, setText] = useState(name);
  const save = () => { const next = text.trim().slice(0, 30); if (!next) { setText(name); return; } if (next !== name) onSave(next); };
  const input = <input value={text} maxLength={30} disabled={disabled} aria-label={label} enterKeyHint="done"
    onChange={event => setText(event.target.value)} onBlur={save} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setText(name); } }} />;
  return visibleLabel ? <label className={className}><span>{label}</span>{input}<span className="tp-field-count" aria-hidden="true">{[...text].length} / 30</span></label> : <span className={className}>{input}</span>;
}
