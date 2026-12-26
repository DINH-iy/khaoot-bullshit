import { z } from 'zod';

/**
 * Quiz board (page 70): categories across, rows of points down. Somebody picks a square, the first to buzz says the
 * answer to the room, and the host decides. The author's board (with the answers) stays on the server; players and the
 * shared screen receive QuizBoardViewSchema only, which carries a question once its square is open and an answer once
 * the host shows it.
 */
export const QUIZ_BOARD_LIMITS = { categories: 8, rows: 8, name: 40, question: 300, answer: 200, points: 999_999 } as const;
/** Standard seconds to answer; 0 turns the clock off. */
export const QUIZ_BOARD_SECONDS = { standard: 5, max: 120 } as const;
/** Tapping while the buzzer is locked keeps that phone locked this much longer once the buzzers open. */
export const QUIZ_BOARD_EARLY_MS = 500;

// The same rule as GameIdSchema; game.ts imports this file, so it cannot be imported from there.
const IdSchema = z.string().uuid().transform(value => value.toLowerCase());
const PointsSchema = z.number().int().min(0).max(QUIZ_BOARD_LIMITS.points);
/** One row: what right wins and what wrong costs. `wrong` left out follows `right`; 0 costs nothing. */
export const QuizBoardRowSchema = z.object({ right: PointsSchema, wrong: PointsSchema.optional() }).strict();
export type QuizBoardRow = z.infer<typeof QuizBoardRowSchema>;
export const wrongPoints = (row: QuizBoardRow): number => row.wrong ?? row.right;

/** A square: its question and answer. A square without a question is empty and does not show in the game. */
export const QuizBoardSquareSchema = z.object({
  question: z.string().trim().max(QUIZ_BOARD_LIMITS.question).optional(),
  answer: z.string().trim().max(QUIZ_BOARD_LIMITS.answer).optional(),
}).strict();
export type QuizBoardSquare = z.infer<typeof QuizBoardSquareSchema>;
export const QuizBoardCategorySchema = z.object({
  name: z.string().trim().max(QUIZ_BOARD_LIMITS.name),
  // One per row, from the top; null (or a short list) is an empty square.
  squares: z.array(QuizBoardSquareSchema.nullable()).max(QUIZ_BOARD_LIMITS.rows),
}).strict();
export const QuizBoardSchema = z.object({
  categories: z.array(QuizBoardCategorySchema).min(1).max(QUIZ_BOARD_LIMITS.categories),
  rows: z.array(QuizBoardRowSchema).min(1).max(QUIZ_BOARD_LIMITS.rows),
  // Time to answer after a buzz, in seconds; left out: the standard, 0: no clock. At zero nothing happens by itself.
  answerSeconds: z.number().int().min(0).max(QUIZ_BOARD_SECONDS.max).optional(),
}).strict().refine(board => board.categories.every(category => category.squares.length <= board.rows.length), 'A category has more squares than the board has rows');
export type QuizBoard = z.infer<typeof QuizBoardSchema>;

/** A square's place, counted from 0. */
export const QuizBoardPlaceSchema = z.object({
  category: z.number().int().min(0).max(QUIZ_BOARD_LIMITS.categories - 1),
  row: z.number().int().min(0).max(QUIZ_BOARD_LIMITS.rows - 1),
}).strict();
export type QuizBoardPlace = z.infer<typeof QuizBoardPlaceSchema>;
export const squareAt = (board: QuizBoard, place: QuizBoardPlace): QuizBoardSquare | null =>
  place.row < board.rows.length ? board.categories[place.category]?.squares[place.row] ?? null : null;
export const hasQuestion = (square: QuizBoardSquare | null): boolean => Boolean(square?.question);
/** Every square with a question, column by column. */
export const filledPlaces = (board: QuizBoard): QuizBoardPlace[] =>
  board.categories.flatMap((_, category) => board.rows.flatMap((_row, row) => hasQuestion(squareAt(board, { category, row })) ? [{ category, row }] : []));

/** Which question of this board a command is about (1 for the first), so a late tap never counts for the next one. */
export const QuizBoardTurnSchema = z.number().int().min(1).max(100_000);

/**
 * A seat is who plays: a player, or in a team round the team. `board`: somebody picks. `read`: the question is on
 * screen, buzzers locked. `open`: buzzers open. `answer`: somebody was first and answers. `shown`: the answer is on
 * screen. `end`: no squares left, or the host ended the board.
 */
export const QUIZ_BOARD_PHASES = ['board', 'read', 'open', 'answer', 'shown', 'end'] as const;
export type QuizBoardPhase = typeof QUIZ_BOARD_PHASES[number];
const SeatSchema = IdSchema;
const SignedPointsSchema = z.number().int().min(-QUIZ_BOARD_LIMITS.points).max(QUIZ_BOARD_LIMITS.points);
export const QuizBoardViewSchema = z.object({
  phase: z.enum(QUIZ_BOARD_PHASES),
  teams: z.boolean(),
  categories: z.array(z.string()),
  rows: z.array(z.object({ right: PointsSchema, wrong: PointsSchema }).strict()),
  // `free`: can be picked; `won`: by that seat; `nobody`: played without a winner. Empty squares are left out.
  squares: z.array(z.object({ ...QuizBoardPlaceSchema.shape, state: z.enum(['free', 'won', 'nobody']), seat: SeatSchema.optional(), playerId: IdSchema.optional() }).strict()),
  picker: SeatSchema.nullable(),
  turn: z.number().int().min(0),
  question: z.object({
    ...QuizBoardPlaceSchema.shape,
    text: z.string(),
    // Who may no longer buzz for this question.
    out: z.array(SeatSchema),
    // Everybody has had a try: the host shows the answer.
    nobodyLeft: z.boolean(),
    buzz: z.object({ playerId: IdSchema, seat: SeatSchema }).strict().nullable(),
    // The time to answer, on the server's clock; `leftMs` instead while the game is paused.
    clock: z.object({ until: z.iso.datetime().optional(), leftMs: z.number().int().min(0).optional() }).strict().nullable(),
    // The last decision about this question, with the points it gave or took.
    judged: z.object({ playerId: IdSchema, seat: SeatSchema, right: z.boolean(), points: SignedPointsSchema }).strict().nullable(),
    // Shown only: absent before that for everybody but the host (`host` below).
    answer: z.string().optional(),
  }).strict().nullable(),
  // This player's own: locked until this moment because they tapped too early.
  mine: z.object({ seat: SeatSchema.nullable(), early: z.boolean(), lockedUntil: z.iso.datetime().optional() }).strict().optional(),
  // The host's own: the answer, and the last decision while it can still be changed.
  host: z.object({ answer: z.string().nullable(), change: z.object({ turn: QuizBoardTurnSchema, playerId: IdSchema, right: z.boolean() }).strict().nullable() }).strict().optional(),
}).strict();
export type QuizBoardView = z.infer<typeof QuizBoardViewSchema>;

/**
 * What every screen is told at once when the buzzers open, somebody is first or the others may try (`quiz-board.now`),
 * before each loads the room again. Only what everybody may see: never an answer.
 */
export const QuizBoardPushSchema = z.object({
  stageRunId: IdSchema, revision: z.number().int().min(0), turn: QuizBoardTurnSchema, phase: z.enum(['open', 'answer']),
  out: z.array(SeatSchema), buzz: z.object({ playerId: IdSchema, seat: SeatSchema }).strict().nullable(),
  clock: z.object({ until: z.iso.datetime() }).strict().nullable(),
  judged: z.object({ playerId: IdSchema, seat: SeatSchema, right: z.literal(false), points: SignedPointsSchema }).strict().nullable(),
  // Until when a phone that tapped too early stays locked.
  lockedUntil: z.iso.datetime().nullable(),
}).strict();
export type QuizBoardPush = z.infer<typeof QuizBoardPushSchema>;
