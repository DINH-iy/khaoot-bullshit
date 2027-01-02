import { randomInt } from 'node:crypto';
import { answerSecondsOf, everybodyAnswers, filledPlaces, lastQuestion, quizBoardMediaUrl, squareAt, squareChoices, wrongPoints, type GameCommand, type QuizBoard, type QuizBoardAnswer, type QuizBoardLast, type QuizBoardSquare, type QuizBoardView } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import type { StageDefinition } from '../definition.js';
import { requireGame } from '../errors.js';
import type { Transaction, TrustedActor } from '../model.js';
import { takeBack } from '../scoring/judgments.js';
import { playerTotals } from '../teams/carryover.js';
import { teamStandings } from '../teams/team-views.js';
import { route, teamContext, type Award, type TeamContext } from '../teams/teams.js';
import { answerPoints, answerQuestion, giveAnswerPoints, markAnswer, recheckAnswers, stopAnswering } from './everybody.js';
import { judgeLast, mostBet, nextAnswer, openAnswers, placeBet, startWriting, writeAnswer } from './last.js';
import { looksRight } from './looks-right.js';
import { choose, hidePowers, powerAt, type Room } from './powers.js';
import { backToBoard, buzz, changeDecision, endBoard, freezeClock, judge, lockedUntil, moreTime, mostStake, nextSquare, openBuzzers, pickSquare, placeStake, showAnswer, startBoard, thawClock,
  type PointsChange, type QuizBoardQuestion, type QuizBoardState, type SeatAnswer, type Step } from './rules.js';

/**
 * A quiz board in a room (page 70): its rules (rules.ts) on the scene's run. What is played lives in the run's
 * presentation (`quizBoard`), the points in the points history, and the questions and answers only in the game's
 * definition; quizBoardView decides who gets to see which of them. The room's lock puts the commands in order, so the
 * first buzz the server handles is the first.
 */
export type QuizBoardStage = Extract<StageDefinition, { kind: 'quizboard' }>;
export type QuizBoardCommand = Extract<GameCommand, { type: `quizBoard.${string}` }>;

/** `live`: the points of this run count in the totals while it is played (scoring/visible-points.ts). */
const withBoard = (presentation: unknown, state: QuizBoardState) => ({ ...(presentation as object | null), quizBoard: { ...state, live: true }, ...keep(presentation, state) });
/**
 * What everybody answered on their phones, per question by its turn. The board's state only holds the open question, so
 * they are kept beside it for after the game (gallery/answers.ts). Never leaves the server while the game is played.
 */
export interface KeptAnswers { turn: number; place: QuizBoardQuestion['place']; answers: { playerId: string; text: string }[] }
export const keptAnswers = (presentation: unknown): KeptAnswers[] => (presentation as { quizBoardAnswers?: KeptAnswers[] } | null)?.quizBoardAnswers ?? [];
function keep(presentation: unknown, { turn, question }: QuizBoardState): { quizBoardAnswers?: KeptAnswers[] } {
  if (!question?.answers?.length) return {};
  const answers = question.answers.map(({ playerId, text }) => ({ playerId, text }));
  return { quizBoardAnswers: [...keptAnswers(presentation).filter(entry => entry.turn !== turn), { turn, place: question.place, answers }] };
}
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
  return withBoard(presentation, startBoard(stage.board, seats.length ? seats[randomInt(seats.length)]! : null, hidePowers(stage.board, below => randomInt(below)))) as unknown as T;
}

/** Numbers 0 to `count` in a drawn order: where each choice stands on the screens. */
function shuffled(count: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let index = count - 1; index > 0; index--) { const other = randomInt(index + 1); [order[index], order[other]] = [order[other]!, order[index]!]; }
  return order;
}
/** An answer from a phone with what the app thinks of it. */
function answerOf(square: QuizBoardSquare | null, order: number[] | undefined, by: { playerId: string; seat: string }, answer: QuizBoardAnswer): SeatAnswer {
  if (!order) { requireGame('text' in answer, 'INVALID_COMMAND'); return { ...by, text: answer.text, right: looksRight(answer.text, square?.answer) }; }
  requireGame('choice' in answer && order[answer.choice] !== undefined, 'INVALID_COMMAND');
  return { ...by, text: squareChoices(square)[order[answer.choice]!] ?? '', choice: answer.choice, right: order[answer.choice] === 0 };
}
/** Every seat's points now, in thousandths: what the last question's bets and order go by. */
async function totalsOf(tx: Transaction, sessionId: string, context: TeamContext | null): Promise<(seat: string) => bigint> {
  const players = await playerTotals(tx, sessionId);
  const totals = context ? new Map((await teamStandings(tx, sessionId, players)).map(team => [team.teamId, BigInt(team.amountMilli)])) : players;
  return seat => totals.get(seat) ?? 0n;
}

/** A player's or the host's move. Every command names its question, so one that comes late never counts for the next. */
function play(board: QuizBoard, state: QuizBoardState, command: QuizBoardCommand, by: { playerId: string; seat: string } | null, now: Date, room: Room): Step {
  const square = state.question ? squareAt(board, state.question.place) : null;
  switch (command.type) {
    case 'quizBoard.pick': requireGame(by, 'FORBIDDEN'); requireGame(state.turn === command.after, 'INVALID_STATE'); return pickSquare(board, state, command.place, by.seat, room);
    case 'quizBoard.buzz': requireGame(by, 'FORBIDDEN'); return buzz(board, state, command.turn, by, now);
    case 'quizBoard.pickFor': requireGame(state.turn === command.after, 'INVALID_STATE'); return pickSquare(board, state, command.place, null, room);
    case 'quizBoard.open': return openBuzzers(board, state, command.turn, now, shuffled(squareChoices(square).length), room);
    case 'quizBoard.answer': requireGame(by, 'FORBIDDEN');
      if (state.phase === 'write') { requireGame('text' in command.answer, 'INVALID_COMMAND'); return writeAnswer(state, command.turn, by, command.answer.text); }
      requireGame(state.phase === 'everybody', 'INVALID_STATE');
      return answerQuestion(state, command.turn, answerOf(square, state.question?.order, by, command.answer), room.seats, now);
    case 'quizBoard.bet': requireGame(by, 'FORBIDDEN'); if (state.phase === 'stake') return placeStake(board, state, command.turn, by, command.amount, room);
      return placeBet(state, command.turn, by, command.amount, mostBet(board, room.total(by.seat)));
    case 'quizBoard.choose': return choose(board, state, command.turn, by?.seat ?? null, command.seat, room);
    case 'quizBoard.recheck': return recheckAnswers(board, state, command.turn);
    case 'quizBoard.step': requireGame(state.phase === command.from, 'INVALID_STATE');
      switch (command.from) {
        case 'stake': return placeStake(board, state, command.turn, null, board.rows[state.question?.place.row ?? 0]!.right, room);
        case 'everybody': return stopAnswering(state, command.turn);
        case 'check': return giveAnswerPoints(board, state, command.turn);
        case 'bet': return startWriting(state, command.turn);
        case 'write': return openAnswers(state, command.turn, room.total);
        case 'reveal': return nextAnswer(state, command.turn, command.at ?? -1);
      }
    case 'quizBoard.judge':
      if (state.phase === 'check') return markAnswer(state, command.turn, command.playerId, command.right);
      if (state.phase === 'reveal') return judgeLast(state, command.turn, command.playerId, command.right);
      return judge(board, state, command.turn, command.playerId, command.right, now, room);
    case 'quizBoard.change':
      if (state.final && state.phase === 'end') return judgeLast(state, command.turn, command.playerId, command.right);
      return changeDecision(board, state, command.turn, command.playerId, command.right, room);
    case 'quizBoard.show': return showAnswer(state, command.turn);
    case 'quizBoard.next': return nextSquare(board, state, command.turn);
    case 'quizBoard.back': return backToBoard(board, state, command.turn);
    case 'quizBoard.more': return moreTime(board, state, command.turn, now);
  }
}

/** Points as entries in the points history: a decision's own, and reversing entries for what is taken back. */
async function awardsFor(tx: Transaction, run: StageRun, changes: PointsChange[], context: TeamContext | null, commandId: string): Promise<Award[]> {
  const awards: Award[] = [];
  for (const change of changes) {
    if (change.kind === 'takeBack') { awards.push(...await takeBack(tx, run.id, `board:${run.id}:${change.turn}${change.try === undefined ? '' : `:${change.try}`}`, commandId)); continue; }
    const { turn, version, playerId, seat, right, points, part } = change.decision;
    awards.push(...route({ amountMilli: BigInt(points) * 1000n, stageRunId: run.id, awardKey: `board:${run.id}:${turn}:${change.decision.try}:${version}${part ? `:${part}` : ''}`, reason: part ? 'Quiz board: power-up' : right ? 'Quiz board: right' : 'Quiz board: wrong' },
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
  // A buzz only needs to be fast; every other move may ask who is here and how they stand.
  const present = command.type === 'quizBoard.buzz' ? [] : await presentIds(tx, run.sessionId);
  const needsTotals = ['quizBoard.bet', 'quizBoard.judge', 'quizBoard.change', 'quizBoard.choose'].includes(command.type) || command.type === 'quizBoard.step' && command.from === 'write';
  const room: Room = { seats: seatsOf(present, context), member: seat => context ? present.find(id => context.teamOf.get(id) === seat) ?? null : seat,
    total: needsTotals ? await totalsOf(tx, run.sessionId, context) : () => 0n };
  const { state: next, points } = play(stage.board, state, command, by, now, room);
  await tx.stageRun.update({ where: { id: run.id }, data: { presentation: withBoard(run.presentation, next) as object } });
  return { awards: await awardsFor(tx, run, points, context, command.commandId), ended: state.phase !== 'end' && next.phase === 'end' };
}

/** The host closes the scene: the board ends where it is, after the last question if there is one that was not asked yet (`ended` false). */
export const endedBoard = (presentation: unknown, stage: QuizBoardStage): { presentation: object; ended: boolean } => {
  const state = readQuizBoard(presentation); if (!state) return { presentation: presentation as object, ended: true };
  const next = endBoard(stage.board, state).state; return { presentation: withBoard(presentation, next), ended: next.phase === 'end' };
};
/** The time to answer stands still in a pause and goes on after it; null when there is none. */
export function heldBoard(presentation: unknown, pausing: boolean, now: Date): object | null {
  const state = readQuizBoard(presentation);
  return state?.question?.clock ? withBoard(presentation, pausing ? freezeClock(state, now) : thawClock(state, now)) : null;
}

/**
 * What an open question shows. A library file gets the address of this round instead of its own, so neither the address
 * nor the id says which file it is; players' phones only learn that there is something to look at or listen to.
 */
function shownMedia(run: StageRun, turn: number, source: Pick<QuizBoardSquare, 'media' | 'youtube'>, player: boolean) {
  const { media, youtube } = source; if (!media && !youtube) return {};
  return { shows: media?.kind ?? 'video' as const,
    ...(player ? {} : media ? { media: { ...media, id: run.id, url: quizBoardMediaUrl(run.sessionId, run.id, turn) } } : { youtube: youtube! }) };
}
/** The library file of the question on screen, for the address above; null when that question is not (or no longer) open. */
export function openBoardMedia(run: Pick<StageRun, 'presentation' | 'status'>, stage: StageDefinition, turn: number): string | null {
  const state = readQuizBoard(run.presentation); if (stage.kind !== 'quizboard' || run.status !== 'ACTIVE' || !state || state.turn !== turn) return null;
  if (state.phase === 'stake' || state.question && powerAt(stage.board, state, state.question.place)?.kind === 'lucky') return null;
  const last = state.phase === 'write' || state.phase === 'reveal' ? lastQuestion(stage.board) : null;
  return (state.question ? squareAt(stage.board, state.question.place) : last)?.media?.id ?? null;
}

/** The last question as one viewer sees it: nobody's bet or answer before it is opened, and the right one once somebody has it or all are open. */
function lastView(run: StageRun, state: QuizBoardState, last: QuizBoardLast, viewer: { playerId: string | null }): QuizBoardView['last'] {
  const { seats, at } = state.final!; const asked = state.phase === 'write' || state.phase === 'reveal';
  const answered = state.phase === 'reveal' && (seats.some(entry => entry.right) || seats.every(entry => entry.right !== undefined));
  return {
    category: last.category ?? '', at: at ?? null,
    ...(asked ? { text: last.question ?? '', ...shownMedia(run, state.turn, last, Boolean(viewer.playerId)) } : {}),
    ...(answered ? { answer: last.answer ?? '' } : {}),
    seats: seats.map(entry => ({ seat: entry.seat, playerId: entry.playerId, bet: entry.bet !== undefined, wrote: entry.text !== undefined,
      ...(entry.opened ? { opened: { text: entry.text ?? null, right: entry.right ?? null, points: entry.right === undefined ? 0 : entry.right ? entry.bet ?? 0 : -(entry.bet ?? 0) || 0 } } : {}) })),
  };
}
/** The decision the host can still turn round. */
function changeable(state: QuizBoardState, lucky: boolean): NonNullable<QuizBoardView['host']>['change'] {
  const judged = state.phase === 'end' ? state.final?.seats.filter(entry => entry.right !== undefined).at(-1) : undefined;
  const last = judged ? { turn: state.turn, playerId: judged.playerId, right: judged.right! } : lucky ? undefined : state.last;
  return last ? { turn: last.turn, playerId: last.playerId, right: last.right } : null;
}

/**
 * The board as one viewer sees it. A question is here only once its square is open, and an answer only once the host
 * shows it, except in `host`, which only the host's own screens get (never a player's phone that holds the host controls).
 */
/** A player's own part of the board: their seat, whether they are locked out, their answer or bet. */
async function mineOf(tx: Transaction, run: StageRun, board: QuizBoard, state: QuizBoardState, playerId: string, context: TeamContext | null, reads: BoardReads): Promise<NonNullable<QuizBoardView['mine']>> {
  const { question } = state; const seat = seatOf(playerId, context); const locked = question ? lockedUntil(question, playerId) : null;
  const finale = state.final && state.phase !== 'end' ? lastQuestion(board) : null;
  const own = question?.answers?.find(entry => entry.seat === seat); const ownLast = finale ? state.final!.seats.find(entry => entry.seat === seat) : undefined;
  return { seat, early: Boolean(question?.early.includes(playerId)), ...(locked ? { lockedUntil: locked.toISOString() } : {}),
    ...(own ? own.choice === undefined ? { text: own.text } : { choice: own.choice } : ownLast?.text === undefined ? {} : { text: ownLast.text }),
    ...(ownLast?.bet === undefined ? {} : { bet: ownLast.bet }),
    ...(seat && (state.phase === 'bet' || state.phase === 'stake' && seat === state.picker) ? { most: (state.phase === 'bet' ? mostBet : mostStake)(board, (await (reads.totals ??= totalsOf(tx, run.sessionId, context)))(seat)) } : {}) };
}

/** Every player's board, the shared part worked out once (quiz-board/notice.ts): only `mine` differs from player to player. */
export async function playerBoards(tx: Transaction, run: StageRun, stage: QuizBoardStage, playerIds: readonly string[], context: TeamContext | null): Promise<Map<string, QuizBoardView> | null> {
  const reads: BoardReads = {}; const [first] = playerIds; if (!first) return new Map();
  const base = await quizBoardView(tx, run, stage, { playerId: first, fullHost: false }, context, reads); if (!base) return null;
  const state = readQuizBoard(run.presentation)!; const views = new Map<string, QuizBoardView>([[first, base]]);
  for (const playerId of playerIds.slice(1)) views.set(playerId, { ...base, mine: await mineOf(tx, run, stage.board, state, playerId, context, reads) });
  return views;
}

/** What every viewer's board reads from the database, read at most once when one `reads` is shared by many viewers (quiz-board/notice.ts). */
export interface BoardReads { present?: Promise<string[]>; totals?: Promise<(seat: string) => bigint> }
export async function quizBoardView(tx: Transaction, run: StageRun, stage: QuizBoardStage, viewer: { playerId: string | null; fullHost: boolean }, context: TeamContext | null, reads: BoardReads = {}): Promise<QuizBoardView | null> {
  const state = readQuizBoard(run.presentation); if (!state) return null;
  const { board } = stage; const { question, last } = state;
  const power = question ? powerAt(board, state, question.place) : null;
  // All in: the question waits for the bet. Lucky: there is none, whatever is written in the square.
  const square = question && state.phase !== 'stake' && power?.kind !== 'lucky' ? squareAt(board, question.place) : null; const answerOut = state.phase === 'shown' || state.phase === 'choose';
  const judged = question && last?.turn === state.turn ? last : null;
  const seats = question ? seatsOf(await (reads.present ??= presentIds(tx, run.sessionId)), context) : [];
  const finale = state.final && state.phase !== 'end' ? lastQuestion(board) : null;
  const everybody = everybodyAnswers(board); const answers = question?.answers; const { order } = question ?? {}; const choices = squareChoices(square);
  return {
    phase: state.phase, answering: everybody ? 'everybody' : 'buzz', seconds: answerSecondsOf(board), hasLast: Boolean(lastQuestion(board)), teams: Boolean(context), picker: state.picker, shields: state.shields ?? [], turn: state.turn,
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
      buzz: question.buzz ?? null, clock: state.phase === 'answer' || state.phase === 'everybody' || viewer.fullHost ? question.clock ?? null : null,
      judged: judged ? { playerId: judged.playerId, seat: judged.seat, right: judged.right, points: judged.points, ...(judged.shielded ? { shielded: true as const } : {}) } : null,
      // All in without anybody to bet is an ordinary question.
      ...(power && (power.kind !== 'allin' || state.phase === 'stake' || question.stake !== undefined) ? { power } : {}), ...(state.phase === 'choose' && judged ? { choosable: seats.filter(entry => entry !== judged.seat) } : {}), ...(question.stake === undefined ? {} : { stake: question.stake }), ...(question.frozen ? { frozen: question.frozen } : {}), ...(judged?.moved ? { moved: judged.moved } : {}),
      ...(answerOut ? { answer: square?.answer ?? '' } : {}),
      ...shownMedia(run, state.turn, square ?? {}, Boolean(viewer.playerId)),
      ...(everybody ? { answered: (answers ?? []).map(entry => entry.seat), ...(order ? { choices: order.map(index => choices[index] ?? '') } : {}) } : {}),
      // What everybody answered, only once the points are given.
      ...(state.phase === 'shown' && answers ? { results: answers.map(entry => ({ playerId: entry.playerId, seat: entry.seat, right: entry.right, points: answerPoints(board, state, entry), ...(entry.choice === undefined ? {} : { choice: entry.choice }) })) } : {}),
      ...(state.phase === 'shown' && order ? { rightChoice: order.indexOf(0) } : {}),
    } : null,
    ...(finale ? { last: lastView(run, state, finale, viewer) } : {}),
    ...(viewer.playerId ? { mine: await mineOf(tx, run, board, state, viewer.playerId, context, reads) } : {}),
    ...(viewer.fullHost ? { host: { answer: (finale ?? square)?.answer || null, change: changeable(state, Boolean(last && powerAt(board, state, last.place)?.kind === 'lucky')),
      ...(state.phase === 'check' && answers ? { answers: answers.map(({ playerId, seat: from, text, right }) => ({ playerId, seat: from, text, right })) } : {}),
      ...(state.phase === 'reveal' && finale ? { answers: state.final!.seats.map(entry => ({ playerId: entry.playerId, seat: entry.seat, text: entry.text ?? null, bet: entry.bet ?? 0,
        right: entry.right ?? (entry.text === undefined ? false : looksRight(entry.text, finale.answer)) })) } : {}) } } : {}),
  };
}
