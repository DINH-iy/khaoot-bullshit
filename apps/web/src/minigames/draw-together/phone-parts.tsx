import { useEffect, useState } from 'react';
import { defaultLook, type DrawPartView, type DrawTogetherView, type DrawVerdict, type RoomSnapshot } from '@party/contracts';
import { TeamBadge } from '../../room/question-stage.js';
import { Avatar } from '../../players/avatar.js';
import type { TogetherLive } from './live-lines.js';
import { settingsOf, type Stage } from './words.js';
import './draw-together.css';

// What Draw together's phone screens share.

export type TogetherAct = (action: string, extra?: Record<string, unknown>) => void;
export interface Phone { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number; remaining: number | null; disabled: boolean; act: TogetherAct; live: TogetherLive }
export type Team = DrawTogetherView['teams'][number];
export type Own = NonNullable<DrawTogetherView['own']>;
export type With = Phone & { own: Own; team: Team };
export const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
export const nameOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.displayName ?? '…';
export const drawerOf = (part: Pick<DrawPartView, 'by' | 'playerId'>) => part.by ?? part.playerId;
/** The team that drew decides itself: then the judging has a clock of its own. */
export const settingsDecide = (stage: Stage, view: DrawTogetherView) => settingsOf(stage).decides === 'drawers' || view.phaseMs !== null;
export function TeamLetter({ stage, teamId, className }: { stage: Stage; teamId: string; className?: string }) { const team = stage.teams?.teams.find(entry => entry.teamId === teamId); return team ? <span className={`dt-badge${className ? ` ${className}` : ''}`}><TeamBadge team={team} /></span> : null; }
export const Dots = () => <span className="dt-dots" aria-hidden="true"><i /><i /><i /></span>;
/** The faces of who chose this. */
export const Votes = ({ state, ids, size }: { state: RoomSnapshot; ids: readonly string[]; size: number }) => <span className="dt-votes" aria-hidden="true">{ids.slice(0, 4).map(id => <span key={id}><Avatar look={lookOf(state, id)} size={size} /></span>)}{ids.length > 4 && <b>+{ids.length - 4}</b>}</span>;
/** A tap shows at once; the server's answer takes over when it is there. */
export function useTap<T>(server: T | null): [T | null, (next: T) => void] {
  const [tap, setTap] = useState<T | null>(null); useEffect(() => { setTap(null); }, [server]);
  useEffect(() => { if (tap === null) return; const timer = setTimeout(() => setTap(null), 4000); return () => clearTimeout(timer); }, [tap]);
  return [tap ?? server, setTap];
}
const VERDICT: Record<DrawVerdict, { icon: 'check' | 'equal' | 'x'; tone: 'ok' | 'close' | 'bad'; stamp: 'stampGot' | 'stampClose' | 'stampNot' }> = { got: { icon: 'check', tone: 'ok', stamp: 'stampGot' }, close: { icon: 'equal', tone: 'close', stamp: 'stampClose' }, no: { icon: 'x', tone: 'bad', stamp: 'stampNot' } };
export const verdictMark = (verdict: DrawVerdict) => VERDICT[verdict];
