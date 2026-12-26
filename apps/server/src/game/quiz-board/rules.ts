import {
  filledPlaces, hasQuestion, squareAt, wrongPoints, QUIZ_BOARD_EARLY_MS, QUIZ_BOARD_SECONDS, type QuizBoard, type QuizBoardPhase, type QuizBoardPlace,
} from '@party/contracts';
import { requireGame } from '../errors.js';

/**
 * The rules of a quiz board, without a database: each function takes the board's state and returns the next one with the
 * points it gives or takes back. A seat is who plays: a player, or in a team round the team. The state lives in the scene's
 * run, so a restart changes nothing. It holds no questions or answers; those stay in the game's definition.
 */
export interface Decision { turn: number; place: QuizBoardPlace; try: number; version: number; playerId: string; seat: string; right: boolean; points: number; pickerBefore: string | null }
export interface QuizBoardClock { until?: string; leftMs?: number }
export interface QuizBoardQuestion {
  place: QuizBoardPlace; out: string[]; tries: number;
  // Phones that tapped while the buzzer was locked, and when the buzzers opened.
  early: string[]; openedAt?: string;
  buzz?: { playerId: string; seat: string }; clock?: QuizBoardClock;
  // The picker as the square opened, for Back to the board.
  pickerBefore: string | null;
}
export interface QuizBoardState {
  phase: QuizBoardPhase; picker: string | null; turn: number;
  played: { category: number; row: number; seat?: string; playerId?: string }[];
  question?: QuizBoardQuestion; last?: Decision;
}
/** A change in points: a new amount for a decision, or taking back what a question or decision gave so far. */
export type PointsChange = { kind: 'give'; decision: Decision } | { kind: 'takeBack'; turn: number; try?: number };
export interface Step { state: QuizBoardState; points: PointsChange[] }

const same = (a: QuizBoardPlace, b: QuizBoardPlace) => a.category === b.category && a.row === b.row;
const step = (state: QuizBoardState, points: PointsChange[] = []): Step => ({ state, points });
/** The state without its open question. */
const closed = ({ question: _question, ...state }: QuizBoardState): QuizBoardState => state;
export const freePlaces = (board: QuizBoard, state: QuizBoardState): QuizBoardPlace[] =>
  filledPlaces(board).filter(place => !state.played.some(entry => same(entry, place)));
/** The question a command is about must be the one on screen. */
function current(state: QuizBoardState, turn: number, ...phases: QuizBoardPhase[]): QuizBoardQuestion {
  requireGame(state.question && state.turn === turn && phases.includes(state.phase), 'INVALID_STATE');
  return state.question;
}
const pointsFor = (board: QuizBoard, place: QuizBoardPlace, right: boolean): number => {
  const row = board.rows[place.row]!;
  return right ? row.right : -wrongPoints(row) || 0;
};
const answerClock = (board: QuizBoard, now: Date): { clock?: QuizBoardClock } => {
  const ms = (board.answerSeconds ?? QUIZ_BOARD_SECONDS.standard) * 1000;
  return ms ? { clock: { until: new Date(now.getTime() + ms).toISOString() } } : {};
};

/** The scene opens; `picker` was drawn from who is here (null: nobody yet, the host picks). */
export function startBoard(board: QuizBoard, picker: string | null): QuizBoardState {
  return { phase: filledPlaces(board).length ? 'board' : 'end', picker, turn: 0, played: [] };
}

/** A square opens. `seat`: who taps it; null is the host, who can always pick for somebody. */
export function pickSquare(board: QuizBoard, state: QuizBoardState, place: QuizBoardPlace, seat: string | null): Step {
  requireGame(state.phase === 'board', 'INVALID_STATE');
  requireGame(seat === null || seat === state.picker, 'INELIGIBLE');
  requireGame(hasQuestion(squareAt(board, place)) && !state.played.some(entry => same(entry, place)), 'INVALID_COMMAND');
  // Opening a square settles the decision before it: that can no longer be changed.
  const { last: _last, ...rest } = state;
  return step({ ...rest, phase: 'read', turn: state.turn + 1, question: { place: { category: place.category, row: place.row }, out: [], tries: 0, early: [], pickerBefore: state.picker } });
}

/** Buzzers open. The clock here is how long the host's phone waits before it says that nobody knows. */
export function openBuzzers(board: QuizBoard, state: QuizBoardState, turn: number, now: Date): Step {
  const question = current(state, turn, 'read');
  return step({ ...state, phase: 'open', question: { ...question, openedAt: now.toISOString(), ...answerClock(board, now) } });
}

export const lockedUntil = (question: QuizBoardQuestion, playerId: string): Date | null =>
  question.openedAt && question.early.includes(playerId) ? new Date(Date.parse(question.openedAt) + QUIZ_BOARD_EARLY_MS) : null;

/**
 * A tap on the buzzer, in the order the server handles them: the first one answers. Too early only locks that phone a
 * little longer; it is not an error, and neither is a tap during that lock.
 */
export function buzz(board: QuizBoard, state: QuizBoardState, turn: number, by: { playerId: string; seat: string }, now: Date): Step {
  const question = current(state, turn, 'read', 'open');
  requireGame(!question.out.includes(by.seat), 'INELIGIBLE');
  if (state.phase === 'read') return question.early.includes(by.playerId) ? step(state) : step({ ...state, question: { ...question, early: [...question.early, by.playerId] } });
  const locked = lockedUntil(question, by.playerId);
  if (locked && now < locked) return step(state);
  const { clock: _clock, ...rest } = question;
  return step({ ...state, phase: 'answer', question: { ...rest, tries: question.tries + 1, buzz: { playerId: by.playerId, seat: by.seat }, ...answerClock(board, now) } });
}

const won = (state: QuizBoardState, place: QuizBoardPlace, by?: { seat: string; playerId: string }): QuizBoardState['played'] =>
  [...state.played.filter(entry => !same(entry, place)), { ...place, ...(by ? { seat: by.seat, playerId: by.playerId } : {}) }];

/** The host taps Right or Wrong for who answers. */
export function judge(board: QuizBoard, state: QuizBoardState, turn: number, playerId: string, right: boolean, now: Date): Step {
  const question = current(state, turn, 'answer');
  requireGame(question.buzz?.playerId === playerId, 'INVALID_STATE');
  const decision: Decision = { turn, place: question.place, try: question.tries, version: 1, ...question.buzz, right, points: pointsFor(board, question.place, right), pickerBefore: state.picker };
  const { buzz: _buzz, clock: _clock, ...rest } = question;
  const points: PointsChange[] = [{ kind: 'give', decision }];
  if (right) return step({ ...state, phase: 'shown', picker: decision.seat, last: decision, played: won(state, question.place, decision), question: rest }, points);
  return step({ ...state, phase: 'open', last: decision, question: { ...rest, out: [...question.out, decision.seat], ...answerClock(board, now) } }, points);
}

/** Nobody knows: the host shows the answer. No points, and the same player picks again. */
export function showAnswer(state: QuizBoardState, turn: number): Step {
  const question = current(state, turn, 'read', 'open', 'answer');
  const { buzz: _buzz, clock: _clock, ...rest } = question;
  return step({ ...state, phase: 'shown', played: won(state, question.place), question: rest });
}

/** On from the answer: the board again, or its end when no square is left. */
export function nextSquare(board: QuizBoard, state: QuizBoardState, turn: number): Step {
  current(state, turn, 'shown');
  return step({ ...closed(state), phase: freePlaces(board, state).length ? 'board' : 'end' });
}

/** Back to the board: the square can be picked again, and the points of this question are undone. */
export function backToBoard(state: QuizBoardState, turn: number): Step {
  const question = current(state, turn, 'read', 'open', 'answer', 'shown');
  const { last: _last, ...rest } = closed(state);
  return step({ ...rest, phase: 'board', picker: question.pickerBefore, played: state.played.filter(entry => !same(entry, question.place)) }, [{ kind: 'takeBack', turn }]);
}

/** More time: the running clock starts again. */
export function moreTime(board: QuizBoard, state: QuizBoardState, turn: number, now: Date): Step {
  const question = current(state, turn, 'open', 'answer');
  const clock = answerClock(board, now);
  requireGame(clock.clock, 'INVALID_STATE');
  return step({ ...state, question: { ...question, ...clock } });
}

/**
 * The host changes the last decision, until the next square opens. Points, turn and the face on the square follow.
 * Wrong to Right ends the question, also when somebody else is answering by now. Right to Wrong gives nobody the
 * square, because the answer has been on the screen by then.
 */
export function changeDecision(board: QuizBoard, state: QuizBoardState, turn: number, playerId: string, right: boolean): Step {
  const last = state.last;
  requireGame(last && last.turn === turn && state.turn === turn && last.playerId === playerId && last.right !== right, 'INVALID_STATE');
  const { place } = last;
  const decision: Decision = { ...last, version: last.version + 1, right, points: pointsFor(board, place, right) };
  const points: PointsChange[] = [{ kind: 'takeBack', turn, try: last.try }, { kind: 'give', decision }];
  const picker = right ? decision.seat : last.pickerBefore;
  const played = won(state, place, right ? decision : undefined);
  if (!state.question) return step({ ...state, picker, played, last: decision }, points);
  const { buzz: _buzz, clock: _clock, ...rest } = state.question;
  const out = right ? rest.out.filter(seat => seat !== decision.seat) : [...rest.out, decision.seat];
  return step({ ...state, phase: 'shown', picker, played, last: decision, question: { ...rest, out } }, points);
}

/** The host ends the board early, at any moment. A question that was open does not count as played; points given so far stay. */
export const endBoard = (state: QuizBoardState): Step => step({ ...closed(state), phase: 'end' });

/** A pause keeps the time that is left; going on gives it back. */
export function freezeClock(state: QuizBoardState, now: Date): QuizBoardState {
  const until = state.question?.clock?.until;
  return until ? { ...state, question: { ...state.question!, clock: { leftMs: Math.max(0, Date.parse(until) - now.getTime()) } } } : state;
}
export function thawClock(state: QuizBoardState, now: Date): QuizBoardState {
  const left = state.question?.clock?.leftMs;
  return left === undefined ? state : { ...state, question: { ...state.question!, clock: { until: new Date(now.getTime() + left).toISOString() } } };
}
