import { randomInt } from 'node:crypto';
import { filledPlaces, squareAt, wrongPoints, type GameCommand, type QuizBoard, type QuizBoardView } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import type { StageDefinition } from '../definition.js';
import { requireGame } from '../errors.js';
import type { Transaction, TrustedActor } from '../model.js';
import { takeBack } from '../scoring/judgments.js';
import { route, teamContext, type Award, type TeamContext } from '../teams/teams.js';
import { backToBoard, buzz, changeDecision, endBoard, freezeClock, judge, lockedUntil, moreTime, nextSquare, openBuzzers, pickSquare, showAnswer, startBoard, thawClock,
  type PointsChange, type QuizBoardState, type Step } from './rules.js';

/**
 * A quiz board in a room (page 70): its rules (rules.ts) on the scene's run. What is played lives in the run's
 * presentation (`quizBoard`), the points in the points history, and the questions and answers only in the game's
 * definition; quizBoardView decides who gets to see which of them. The room's lock puts the commands in order, so the
 * first buzz the server handles is the first.
 */
export type QuizBoardStage = Extract<StageDefinition, { kind: 'quizboard' }>;
export type QuizBoardCommand = Extract<GameCommand, { type: `quizBoard.${string}` }>;

/** `live`: the points of this run count in the totals while it is played (scoring/visible-points.ts). */
const withBoard = (presentation: unknown, state: QuizBoardState) => ({ ...(presentation as object | null), quizBoard: { ...state, live: true } });
export function readQuizBoard(presentation: unknown): QuizBoardState | null {
  const state = (presentation as { quizBoard?: QuizBoardState & { live?: true } } | null)?.quizBoard;
  return state && typeof state === 'object' && typeof state.phase === 'string' ? state : null;
}

const presentIds = async (tx: Transaction, sessionId: string) =>
  (await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true }, orderBy: { joinedAt: 'asc' } })).map(player => player.id);
/** Who can play now: every player in the room, or every team with somebody in the room. */
const seatsOf = (present: string[], context: TeamContext | null): string[] =>
  context ? [...new Set(present.flatMap(id => context.teamOf.get(id) ?? []))] : present;
const seatOf = (playerId: string, context: TeamContext | null): string | null => context ? context.teamOf.get(playerId) ?? null : playerId;

/** The round itself starts (after its steps, explanation and teams): who picks first is drawn once and kept. */
export async function startQuizBoard<T extends object | undefined>(tx: Transaction, sessionId: string, stage: StageDefinition, presentation: T, lineupId: string | null): Promise<T> {
  if (stage.kind !== 'quizboard') return presentation;
  const seats = seatsOf(await presentIds(tx, sessionId), await teamContext(tx, { lineupId, presentation: presentation ?? null }));
  return withBoard(presentation, startBoard(stage.board, seats.length ? seats[randomInt(seats.length)]! : null)) as unknown as T;
}

/** A player's or the host's move. Every command names its question, so one that comes late never counts for the next. */
function play(board: QuizBoard, state: QuizBoardState, command: QuizBoardCommand, by: { playerId: string; seat: string } | null, now: Date): Step {
  switch (command.type) {
    case 'quizBoard.pick': requireGame(by, 'FORBIDDEN'); requireGame(state.turn === command.after, 'INVALID_STATE'); return pickSquare(board, state, command.place, by.seat);
    case 'quizBoard.buzz': requireGame(by, 'FORBIDDEN'); return buzz(board, state, command.turn, by, now);
    case 'quizBoard.pickFor': requireGame(state.turn === command.after, 'INVALID_STATE'); return pickSquare(board, state, command.place, null);
    case 'quizBoard.open': return openBuzzers(board, state, command.turn, now);
    case 'quizBoard.judge': return judge(board, state, command.turn, command.playerId, command.right, now);
    case 'quizBoard.change': return changeDecision(board, state, command.turn, command.playerId, command.right);
    case 'quizBoard.show': return showAnswer(state, command.turn);
    case 'quizBoard.next': return nextSquare(board, state, command.turn);
    case 'quizBoard.back': return backToBoard(state, command.turn);
    case 'quizBoard.more': return moreTime(board, state, command.turn, now);
  }
}

/** Points as entries in the points history: a decision's own, and reversing entries for what is taken back. */
async function awardsFor(tx: Transaction, run: StageRun, changes: PointsChange[], context: TeamContext | null, commandId: string): Promise<Award[]> {
  const awards: Award[] = [];
  for (const change of changes) {
    if (change.kind === 'takeBack') { awards.push(...await takeBack(tx, run.id, `board:${run.id}:${change.turn}${change.try === undefined ? '' : `:${change.try}`}`, commandId)); continue; }
    const { turn, version, playerId, seat, right, points } = change.decision;
    awards.push(...route({ amountMilli: BigInt(points) * 1000n, stageRunId: run.id, awardKey: `board:${run.id}:${turn}:${change.decision.try}:${version}`, reason: right ? 'Quiz board: right' : 'Quiz board: wrong' },
      // The whole team wins or loses the points, whoever of them buzzed.
      context ? { teamId: seat } : { playerId }, context));
  }
  return awards;
}

/** `ended`: no square is left, so the scene shows its result. */
export async function quizBoardCommand(tx: Transaction, run: StageRun, stage: StageDefinition, actor: TrustedActor, command: QuizBoardCommand, now: Date): Promise<{ awards: Award[]; ended: boolean }> {
  const state = readQuizBoard(run.presentation);
  requireGame(stage.kind === 'quizboard' && state, 'INVALID_STATE');
  // Once the board is over only the last decision can still change.
  requireGame(run.status === 'ACTIVE' || command.type === 'quizBoard.change', 'INVALID_STATE');
  const context = await teamContext(tx, run);
  let by: { playerId: string; seat: string } | null = null;
  if (actor.role === 'player') {
    const seat = seatOf(actor.playerId, context); requireGame(seat, 'INELIGIBLE');
    by = { playerId: actor.playerId, seat };
  }
  const { state: next, points } = play(stage.board, state, command, by, now);
  await tx.stageRun.update({ where: { id: run.id }, data: { presentation: withBoard(run.presentation, next) as object } });
  return { awards: await awardsFor(tx, run, points, context, command.commandId), ended: state.phase !== 'end' && next.phase === 'end' };
}

/** The host closes the scene: the board ends where it is. */
export const endedBoard = (presentation: unknown): object => {
  const state = readQuizBoard(presentation); return state ? withBoard(presentation, endBoard(state).state) : presentation as object;
};
/** The time to answer stands still in a pause and goes on after it; null when there is none. */
export function heldBoard(presentation: unknown, pausing: boolean, now: Date): object | null {
  const state = readQuizBoard(presentation);
  return state?.question?.clock ? withBoard(presentation, pausing ? freezeClock(state, now) : thawClock(state, now)) : null;
}

/**
 * The board as one viewer sees it. A question is here only once its square is open, and an answer only once the host
 * shows it, except in `host`, which only the host's own screens get (never a player's phone that holds the host controls).
 */
export async function quizBoardView(tx: Transaction, run: StageRun, stage: QuizBoardStage, viewer: { playerId: string | null; fullHost: boolean }, context: TeamContext | null): Promise<QuizBoardView | null> {
  const state = readQuizBoard(run.presentation); if (!state) return null;
  const { board } = stage; const { question, last } = state;
  const square = question ? squareAt(board, question.place) : null;
  const judged = question && last?.turn === state.turn ? last : null;
  const seats = question ? seatsOf(await presentIds(tx, run.sessionId), context) : [];
  const locked = question && viewer.playerId ? lockedUntil(question, viewer.playerId) : null;
  return {
    phase: state.phase, teams: Boolean(context), picker: state.picker, turn: state.turn,
    categories: board.categories.map(category => category.name),
    rows: board.rows.map(row => ({ right: row.right, wrong: wrongPoints(row) })),
    squares: filledPlaces(board).map(place => {
      const played = state.played.find(entry => entry.category === place.category && entry.row === place.row);
      return { ...place, state: !played ? 'free' as const : played.seat ? 'won' as const : 'nobody' as const,
        ...(played?.seat ? { seat: played.seat } : {}), ...(played?.playerId ? { playerId: played.playerId } : {}) };
    }),
    question: question ? {
      ...question.place, text: square?.question ?? '', out: question.out,
      nobodyLeft: state.phase === 'open' && seats.every(seat => question.out.includes(seat)),
      buzz: question.buzz ?? null, clock: state.phase === 'answer' || viewer.fullHost ? question.clock ?? null : null,
      judged: judged ? { playerId: judged.playerId, seat: judged.seat, right: judged.right, points: judged.points } : null,
      ...(state.phase === 'shown' ? { answer: square?.answer ?? '' } : {}),
    } : null,
    ...(viewer.playerId ? { mine: { seat: seatOf(viewer.playerId, context), early: Boolean(question?.early.includes(viewer.playerId)), ...(locked ? { lockedUntil: locked.toISOString() } : {}) } } : {}),
    ...(viewer.fullHost ? { host: { answer: square?.answer || null, change: last ? { turn: last.turn, playerId: last.playerId, right: last.right } : null } } : {}),
  };
}
