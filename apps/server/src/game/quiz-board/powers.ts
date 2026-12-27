import { filledPlaces, powerWorks, squareAt, surpriseOn, wrongPoints, type QuizBoard, type QuizBoardPlace, type QuizBoardPower, type QuizBoardPowerKind } from '@party/contracts';
import { requireGame } from '../errors.js';
import type { Award, Decision, PointsChange, QuizBoardState, Step } from './rules.js';

/**
 * Power-ups (page 70): one may lie under a square. It is in no answer to a player or the shared screen until its square is
 * open. What it changes hangs on the decision it belongs to, so turning that decision round undoes all of it.
 */
/** Who plays now, their points in thousandths, and somebody of each seat (a team's points need no person, its face does). */
export interface Room { seats: readonly string[]; total: (seat: string) => bigint; member: (seat: string) => string | null }
export const NOBODY_ELSE: Room = { seats: [], total: () => 0n, member: seat => seat };
export interface HiddenPower extends QuizBoardPlace { kind: QuizBoardPowerKind }
export interface Moved { kind: 'steal' | 'swap' | 'freeze' | 'robin'; from: string; to: string; points: number }
/** Who has a shield and who sits the next question out, as it was before something changed it. */
export interface Effects { shields: string[]; frozen: string | null }
export const effectsOf = (state: QuizBoardState): Effects => ({ shields: state.shields ?? [], frozen: state.frozen ?? null });
export function withEffects(state: QuizBoardState, { shields, frozen }: Effects): QuizBoardState {
  const { shields: _shields, frozen: _frozen, ...rest } = state; return { ...rest, ...(shields.length ? { shields } : {}), ...(frozen ? { frozen } : {}) };
}

/** Surprise me: where they lie this time. As many different ones as there are before one comes twice. `random(n)`: 0 to n - 1. */
export function hidePowers(board: QuizBoard, random: (below: number) => number): HiddenPower[] {
  if (!surpriseOn(board)) return [];
  const mix = <T>(list: readonly T[]): T[] => { const mixed = [...list]; for (let index = mixed.length - 1; index > 0; index--) { const other = random(index + 1); [mixed[index], mixed[other]] = [mixed[other]!, mixed[index]!]; } return mixed; };
  const kinds = [...new Set(board.surprise!.kinds)].filter(kind => powerWorks(board, kind)); if (!kinds.length) return [];
  let pile: QuizBoardPowerKind[] = [];
  return mix(filledPlaces(board)).slice(0, board.surprise!.count).map(place => { if (!pile.length) pile = mix(kinds); return { ...place, kind: pile.pop()! }; });
}
/** What lies under a square, in this game. */
export function powerAt(board: QuizBoard, state: Pick<QuizBoardState, 'powers'>, place: QuizBoardPlace): QuizBoardPower | null {
  if (!surpriseOn(board)) { const power = squareAt(board, place)?.power; return power && powerWorks(board, power.kind) ? power : null; }
  const kind = state.powers?.find(entry => entry.category === place.category && entry.row === place.row)?.kind;
  return kind ? { kind, ...(kind === 'own' ? board.surprise!.own : {}) } : null;
}
export const powerNow = (board: QuizBoard, state: QuizBoardState): QuizBoardPowerKind | null => state.question ? powerAt(board, state, state.question.place)?.kind ?? null : null;

/** What an answer to this square gives or costs. */
export function pointsFor(board: QuizBoard, place: QuizBoardPlace, right: boolean, power: QuizBoardPowerKind | null, stake?: number): number {
  const row = board.rows[place.row]!;
  if (power === 'allin' && stake !== undefined) return right ? stake : -stake || 0;
  if (right) return row.right * (power === 'double' ? 2 : 1);
  return -wrongPoints(row) * (power === 'double' ? 2 : power === 'bomb' ? 3 : 1) || 0;
}

const others = (room: Room, seat: string) => room.seats.filter(entry => entry !== seat);
/** The highest score of the others: number one, or number two when the winner is number one. */
const richest = (room: Room, seat: string): string | null => others(room, seat).reduce<string | null>((best, entry) => best === null || room.total(entry) > room.total(best) ? entry : best, null);
const extra = (decision: Decision, seat: string, points: number, part: string): PointsChange => ({ kind: 'give', decision: awardOf(decision, seat, points, part) });
const awardOf = ({ turn, try: attempt, version, right }: Decision, seat: string, points: number, part: string): Award => ({ turn, try: attempt, version, right, seat, playerId: seat, points, part });
const move = (decision: Decision, moved: Moved): PointsChange[] => moved.points ? [extra(decision, moved.from, -moved.points, 'from'), ...(moved.kind === 'robin' ? [] : [extra(decision, moved.to, moved.points, 'to')])] : [];

/**
 * Right or wrong with what the power-up makes of it: the decision, its points, who has a shield afterwards, and whether the
 * winner still has to choose somebody.
 */
export function outcome(decision: Decision, power: QuizBoardPowerKind | null, room: Room): { decision: Decision; points: PointsChange[]; effects: Effects; choose: boolean } {
  const { seat, right, before } = decision; const { moved: _moved, shielded: _shielded, ...base } = decision;
  if (!right) {
    const saved = base.points < 0 && before.shields.includes(seat); const next: Decision = saved ? { ...base, points: 0, shielded: true } : base;
    return { decision: next, points: [{ kind: 'give', decision: next }], effects: saved ? { ...before, shields: before.shields.filter(entry => entry !== seat) } : before, choose: false };
  }
  const victim = power === 'robin' ? richest(room, seat) : null;
  // Number one pays what the winner gets.
  const next: Decision = victim ? { ...base, moved: { kind: 'robin', from: victim, to: seat, points: base.points } } : base;
  return { decision: next, points: [{ kind: 'give', decision: next }, ...(next.moved ? move(next, next.moved) : [])],
    effects: power === 'shield' ? { ...before, shields: [...new Set([...before.shields, seat])] } : before,
    choose: (power === 'steal' || power === 'swap' || power === 'freeze') && others(room, seat).length > 0 };
}

/** The winner (or the host for them) chooses somebody, or nobody. */
export function choose(board: QuizBoard, state: QuizBoardState, turn: number, by: string | null, chosen: string | null, room: Room): Step {
  const { last, question } = state; const power = powerNow(board, state);
  requireGame(state.phase === 'choose' && state.turn === turn && last && question && (power === 'steal' || power === 'swap' || power === 'freeze'), 'INVALID_STATE');
  requireGame(by === null || by === last.seat, 'INELIGIBLE');
  if (chosen === null) return { state: { ...state, phase: 'shown' }, points: [] };
  requireGame(others(room, last.seat).includes(chosen), 'INVALID_COMMAND');
  const points = power === 'steal' ? board.rows[question.place.row]!.right : power === 'swap' ? Number((room.total(chosen) - room.total(last.seat)) / 1000n) : 0;
  const decision: Decision = { ...last, moved: { kind: power, from: chosen, to: last.seat, points } };
  return { state: { ...state, phase: 'shown', last: decision, ...(power === 'freeze' ? { frozen: chosen } : {}) }, points: move(decision, decision.moved!) };
}
