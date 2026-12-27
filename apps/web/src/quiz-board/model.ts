import { useEffect, useState } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { formatPoints } from '../room/results.js';
import { personOf, sideOf, type Person, type Side, type Stage } from '../results/model.js';

export type BoardQuestion = NonNullable<QuizBoardView['question']>;
export type Send = (type: string, extra?: Record<string, unknown>) => void;
/** Who plays: a player, or in a team round the team. `total` in thousandths, null while the room keeps the scores hidden. */
export interface Seat { id: string; name: string; person: Person | null; team: Side | null; total: string | null }

/** Somebody without points yet has 0; null when this screen may not know the scores. */
const amount = (state: RoomSnapshot, row: { amountMilli: string } | undefined) => row?.amountMilli ?? (state.settings.showScores || state.view.standings.length ? '0' : null);

export function seatOf(state: RoomSnapshot, stage: Stage, view: QuizBoardView, id: string): Seat {
  if (view.teams) {
    const team = sideOf(state, stage, id);
    return { id, name: team.name, person: null, team, total: amount(state, state.view.teamStandings.find(row => row.teamId === id)) };
  }
  const person = personOf(state, id);
  return { id, name: person.name, person, team: null, total: amount(state, state.view.standings.find(row => row.playerId === id)) };
}
/** Everybody who plays, in the room's own order. */
export function seatsOf(state: RoomSnapshot, stage: Stage, view: QuizBoardView): Seat[] {
  const ids = view.teams ? (stage.teams?.teams ?? []).flatMap(team => team.teamId && team.memberIds.length ? [team.teamId] : []) : state.players.map(player => player.id);
  return ids.map(id => seatOf(state, stage, view, id));
}
/** With more players than fit by name: who picks first, then the highest scores. */
export function stripOrder(seats: readonly Seat[], picker: string | null): Seat[] {
  const points = (seat: Seat) => Number(seat.total ?? 0);
  return [...seats].sort((a, b) => Number(b.id === picker) - Number(a.id === picker) || points(b) - points(a));
}

/** Every category has one of the look's eight answer colours, round again after the last. */
export const categoryColor = (category: number) => `var(--a${category % 8 + 1})`;
/** Points as players read them: +300, −300 or 0. */
export const change = (points: number) => points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0';
/** Everybody answers: who has not answered yet does not count when they are not in the room. */
export const doneCount = (seats: readonly Seat[], done: readonly string[]) => ({ count: seats.filter(seat => done.includes(seat.id)).length, total: seats.length });
/** What one press of − or + changes a bet by, and the bet to start with: half of what you may bet, in whole steps. */
export function betSteps(most: number) {
  const step = most >= 30_000 ? 1000 : most >= 300 ? 100 : most >= 30 ? 10 : 1; return { step, start: Math.min(most, Math.round(most / 2 / step) * step) };
}
export const squaresLeft = (view: QuizBoardView) => view.squares.some(square => square.state === 'free');

/** Milliseconds until a moment on the server's clock (never below 0), counted here; null without one. */
export function useLeft(until: string | undefined, offset: number): number | null {
  const left = () => until ? Math.max(0, Date.parse(until) - Date.now() - offset) : null;
  const [ms, setMs] = useState(left);
  useEffect(() => {
    setMs(left()); if (!until) return;
    const timer = setInterval(() => { const now = left()!; setMs(now); if (now === 0) clearInterval(timer); }, 100);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until, offset]);
  return ms;
}
/** Whole seconds left to answer; null when the clock is off. */
export function useSeconds(clock: BoardQuestion['clock'] | undefined, offset: number): number | null {
  const running = useLeft(clock?.until, offset); const ms = clock?.leftMs ?? running;
  return ms === null ? null : Math.ceil(ms / 1000);
}
/** Your own points (or your team's), for the phone's line; nothing while the room keeps the scores hidden. */
export function ownTotal(state: RoomSnapshot, view: QuizBoardView): string | undefined {
  const seat = view.mine?.seat; if (!seat) return undefined;
  const total = amount(state, view.teams ? state.view.teamStandings.find(row => row.teamId === seat) : state.view.standings.find(row => row.playerId === seat));
  return total === null ? undefined : formatPoints(total);
}
