import { QUIZ_BOARD_LIMITS, type QuizBoard } from '@party/contracts';
import { requireGame } from '../errors.js';
import { step, type PointsChange, type QuizBoardState, type Step } from './rules.js';

/**
 * The last question (page 70): everybody bets, then writes, then the answers open one by one, lowest score first, and the
 * host taps Right or Wrong at each. Right adds the bet, wrong takes it off. The host starts every step.
 */
export interface FinalSeat { seat: string; playerId: string; bet?: number; text?: string; opened?: true; right?: boolean; version?: number }
export interface FinalState { seats: FinalSeat[]; at?: number }

function playing(state: QuizBoardState, turn: number, phase: QuizBoardState['phase']): FinalState {
  requireGame(state.final && state.turn === turn && state.phase === phase, 'INVALID_STATE');
  return state.final;
}
const withSeat = (final: FinalState, by: { playerId: string; seat: string }, change: Partial<FinalSeat>): FinalState => {
  const old = final.seats.find(entry => entry.seat === by.seat);
  return { ...final, seats: old ? final.seats.map(entry => entry === old ? { ...entry, ...change } : entry) : [...final.seats, { seat: by.seat, playerId: by.playerId, ...change }] };
};

/** The most a seat may bet: its own points, or up to the lowest row with zero or less. `totalMilli`: its points in thousandths. */
export const mostBet = (board: QuizBoard, totalMilli: bigint): number =>
  Math.min(QUIZ_BOARD_LIMITS.points, totalMilli >= 1000n ? Number(totalMilli / 1000n) : Math.min(...board.rows.map(row => row.right)));

/** One bet per seat, locked in. */
export function placeBet(state: QuizBoardState, turn: number, by: { playerId: string; seat: string }, amount: number, most: number): Step {
  const final = playing(state, turn, 'bet');
  requireGame(final.seats.find(entry => entry.seat === by.seat)?.bet === undefined, 'INVALID_STATE'); requireGame(amount <= most, 'INVALID_COMMAND');
  return step({ ...state, final: withSeat(final, by, { bet: amount }) });
}
/** The question comes. Who did not bet plays for nothing. */
export const startWriting = (state: QuizBoardState, turn: number): Step => { playing(state, turn, 'bet'); return step({ ...state, phase: 'write' }); };
/** One written answer per seat; in a team the points go to the team, whoever wrote it. */
export function writeAnswer(state: QuizBoardState, turn: number, by: { playerId: string; seat: string }, text: string): Step {
  const final = playing(state, turn, 'write');
  requireGame(final.seats.find(entry => entry.seat === by.seat)?.text === undefined, 'INVALID_STATE');
  return step({ ...state, final: withSeat(final, by, { text, playerId: by.playerId }) });
}

/** The answers open, the lowest score first. Nobody bet or wrote: there is nothing to open. */
export function openAnswers(state: QuizBoardState, turn: number, total: (seat: string) => bigint): Step {
  const final = playing(state, turn, 'write');
  const seats = final.seats.map((entry, index) => ({ entry, index, total: total(entry.seat) }))
    .sort((a, b) => a.total === b.total ? a.index - b.index : a.total < b.total ? -1 : 1).map(({ entry }) => entry);
  return step(seats.length ? { ...state, phase: 'reveal', final: { seats: seats.map((entry, index) => index ? entry : { ...entry, opened: true }), at: 0 } } : { ...state, phase: 'end' });
}

/** Right or Wrong for an open answer; the same again the other way round changes it, also after the last one. */
export function judgeLast(state: QuizBoardState, turn: number, playerId: string, right: boolean): Step {
  const final = state.final; const index = final?.seats.findIndex(entry => entry.playerId === playerId && entry.opened) ?? -1; const entry = final?.seats[index];
  requireGame(final && entry && state.turn === turn && (state.phase === 'reveal' || state.phase === 'end') && entry.right !== right, 'INVALID_STATE');
  const version = (entry.version ?? 0) + 1; const bet = entry.bet ?? 0;
  const points: PointsChange[] = [...(entry.right === undefined ? [] : [{ kind: 'takeBack' as const, turn, try: index + 1 }]),
    { kind: 'give', decision: { turn, try: index + 1, version, playerId: entry.playerId, seat: entry.seat, right, points: right ? bet : -bet || 0 } }];
  return step({ ...state, final: { ...final, seats: final.seats.map(seat => seat === entry ? { ...entry, right, version } : seat) } }, points);
}

/** On to the next answer, or to the result after the last one. The open one is judged first. */
export function nextAnswer(state: QuizBoardState, turn: number, at: number): Step {
  const final = playing(state, turn, 'reveal');
  requireGame(final.at === at && final.seats[at]?.right !== undefined, 'INVALID_STATE');
  const next = at + 1;
  return step(final.seats[next] ? { ...state, final: { at: next, seats: final.seats.map((entry, index) => index === next ? { ...entry, opened: true } : entry) } } : { ...state, phase: 'end' });
}
