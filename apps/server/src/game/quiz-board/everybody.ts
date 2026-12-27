import { everybodyAnswers, type QuizBoard } from '@party/contracts';
import { requireGame } from '../errors.js';
import { pointsFor, powerNow } from './powers.js';
import { current, same, step, won, type Award, type QuizBoardState, type SeatAnswer, type Step } from './rules.js';

/**
 * Everybody answers (page 70): each seat gives one answer on the phone until time is up, the app marks what it thinks is
 * right, the host changes what they want and then gives the points.
 */
/** An answer sent just before zero still counts when it arrives a moment later. */
const GRACE_MS = 750;
const over = (state: QuizBoardState, now: Date) => { const until = state.question?.clock?.until; return until !== undefined && now.getTime() > Date.parse(until) + GRACE_MS; };

/** Locked in, once per seat. When `seats` (who plays now) all have, there is nothing left to wait for and the host can check. */
export function answerQuestion(state: QuizBoardState, turn: number, answer: SeatAnswer, seats: readonly string[], now: Date): Step {
  const question = current(state, turn, 'everybody');
  requireGame(!over(state, now), 'INVALID_STATE');
  requireGame(!question.answers?.some(entry => entry.seat === answer.seat), 'INVALID_STATE');
  const answers = [...question.answers ?? [], answer]; const next: QuizBoardState = { ...state, question: { ...question, answers } };
  return seats.every(seat => answers.some(entry => entry.seat === seat)) ? stopAnswering(next, turn) : step(next);
}

/** No more answers: the host goes through them. */
export function stopAnswering(state: QuizBoardState, turn: number): Step {
  const { clock: _clock, ...question } = current(state, turn, 'everybody');
  return step({ ...state, phase: 'check', question });
}

/** The host's cross or tick at one answer, before the points are given. */
export function markAnswer(state: QuizBoardState, turn: number, playerId: string, right: boolean): Step {
  const question = current(state, turn, 'check');
  requireGame(question.answers?.some(entry => entry.playerId === playerId), 'INVALID_COMMAND');
  return step({ ...state, question: { ...question, answers: question.answers!.map(entry => entry.playerId === playerId ? { ...entry, right } : entry) } });
}

/** What an answer of this question is worth; one that nobody could judge changes nothing. */
export const answerPoints = (board: QuizBoard, state: QuizBoardState, answer: SeatAnswer): number =>
  answer.right === null || !state.question ? 0 : pointsFor(board, state.question.place, answer.right, powerNow(board, state));

/** Everybody who is right gets the row's points, everybody who is wrong loses them. The fastest right one picks next. */
export function giveAnswerPoints(board: QuizBoard, state: QuizBoardState, turn: number): Step {
  const question = current(state, turn, 'check'); const answers = question.answers ?? []; const version = (question.version ?? 0) + 1;
  const points = answers.flatMap((answer, index): { kind: 'give'; decision: Award }[] => answer.right === null ? [] : [{ kind: 'give', decision: {
    turn, try: index + 1, version, playerId: answer.playerId, seat: answer.seat, right: answer.right, points: answerPoints(board, state, answer) } }]);
  const fastest = answers.find(answer => answer.right);
  const { last: _last, ...rest } = state;
  return step({ ...rest, phase: 'shown', picker: fastest?.seat ?? state.picker, played: won(state, question.place, fastest), question: { ...question, version } }, points);
}

/** Back to the answers after the points: all of this question is taken back, and the host can change them again. */
export function recheckAnswers(board: QuizBoard, state: QuizBoardState, turn: number): Step {
  const question = current(state, turn, 'shown');
  requireGame(everybodyAnswers(board) && question.answers, 'INVALID_STATE');
  return step({ ...state, phase: 'check', picker: question.pickerBefore, played: state.played.filter(entry => !same(entry, question.place)) }, [{ kind: 'takeBack', turn }]);
}
