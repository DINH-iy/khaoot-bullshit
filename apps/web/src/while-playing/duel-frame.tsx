import type { RoomSnapshot } from '@party/contracts';
import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { HopFace, type Waiting } from '../before-results/parts.js';
import { useFit } from '../how-it-works/fit.js';
import type { Entrant, Stage } from '../results/model.js';
import { at, f, u } from '../results/parts.js';
import { seat } from '../results/rounds/shared.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { PlayersTop, topEnd, topWidth } from './head.js';
import { Ask } from './parts.js';
import { playText as t } from './words.js';
import './while-playing.css';

/** Two against each other (canvas page 64): both big beside their own live board, and everybody who bet small at the top. */
export function DuelFrame({ icon, name, title, pair, others, children }: { icon: IconName; name: string; title: string; pair: readonly Entrant[]; others: readonly Waiting[]; children: ReactNode }) {
  const root = useRef<HTMLElement>(null); useFit(root, title); const right = topEnd(false);
  const frame = <section ref={root} className="h2hs is-now res be play" aria-label={title}><div className="res-board">
    <p className="res-name" style={{ maxWidth: u(right - topWidth(others) - 88) }}><Icon name={icon} size={28} /><span>{name}</span></p>
    <PlayersTop people={others} right={right} /><Ask text={title} box={[64, 96, 1312, 77]} size={64} />
    {pair.map((entrant, index) => <div key={entrant.key || index} className="res-column" style={at(index ? 1100 : 40, 230, 300, 440)}><HopFace who={{ entrant, out: false }} size={230} index={index} /><b className="res-cut" style={{ maxWidth: '100%', marginTop: u(16), fontSize: f(44), lineHeight: 1.15 }}>{entrant.name}</b></div>)}
    <div className="play-board" style={at(350, 190, 740, 555)}>{children}</div>
  </div></section>;
  // Mounted on the room itself, over the room's bar, as the replay after it.
  const room = typeof document === 'undefined' ? null : document.querySelector('main.room'); return room ? createPortal(frame, room) : frame;
}
/** The two of a duel, and everybody else: with a tick who has bet, never on whom. */
export function duelPeople(state: RoomSnapshot, stage: Stage, pair: readonly string[]): { pair: Entrant[]; others: Waiting[] } {
  const bet = new Set(stage.answeredIds ?? []);
  return { pair: pair.map(playerId => seat(state, stage, { playerId })), others: state.players.filter(player => !pair.includes(player.id)).map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: false, done: bet.has(player.id) })) };
}
export const duelTitle = (game: string, names: readonly [string, string], { toMove, wins }: { toMove: 0 | 1 | null; wins?: readonly [number, number] | undefined }) =>
  wins ? `${wins[0]} – ${wins[1]}` : toMove === null ? names.join(' – ') : t(game === 'eight-ball' ? 'shoots' : 'turn', { name: names[toMove] });
