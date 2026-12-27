import { z } from 'zod';
import { PublicSceneMediaSchema, SceneMediaSchema, YouTubeClipSchema } from './media.js';

/**
 * Quiz board (page 70): categories across, rows of points down. Somebody picks a square, the first to buzz says the
 * answer to the room, and the host decides. The author's board (with the answers) stays on the server; players and the
 * shared screen receive QuizBoardViewSchema only, which carries a question once its square is open and an answer once
 * the host shows it.
 */
export const QUIZ_BOARD_LIMITS = { categories: 8, rows: 8, name: 40, question: 300, answer: 200, wrong: 3, points: 999_999, powerName: 40, powerText: 120 } as const;
/** Standard seconds to answer; 0 turns the clock off. */
export const QUIZ_BOARD_SECONDS = { standard: 5, max: 120 } as const;
/** The same when everybody answers on their phone, which takes longer than saying it. */
export const QUIZ_BOARD_EVERYBODY_SECONDS = 20;
/** `buzz`: the first to buzz says it out loud. `everybody`: everybody chooses or types on their own phone. */
export const QUIZ_BOARD_ANSWERING = ['buzz', 'everybody'] as const;
export type QuizBoardAnswering = typeof QUIZ_BOARD_ANSWERING[number];
/** Tapping while the buzzer is locked keeps that phone locked this much longer once the buzzers open. */
export const QUIZ_BOARD_EARLY_MS = 500;

// The same rule as GameIdSchema; game.ts imports this file, so it cannot be imported from there.
const IdSchema = z.string().uuid().transform(value => value.toLowerCase());
const PointsSchema = z.number().int().min(0).max(QUIZ_BOARD_LIMITS.points);
/** One row: what right wins and what wrong costs. `wrong` left out follows `right`; 0 costs nothing. */
export const QuizBoardRowSchema = z.object({ right: PointsSchema, wrong: PointsSchema.optional() }).strict();
export type QuizBoardRow = z.infer<typeof QuizBoardRowSchema>;
export const wrongPoints = (row: QuizBoardRow): number => row.wrong ?? row.right;

/** What a question shows or plays: a library file, or a YouTube clip instead (never both). */
const MediaShape = {
  media: SceneMediaSchema.refine(media => !media.zoomOut && (media.kind === 'image' ? !media.trim : !media.crop), 'This file cannot be shown that way on a Jeopardy board').optional(),
  youtube: YouTubeClipSchema.optional(),
};
const oneSource = (square: { media?: unknown; youtube?: unknown }) => !(square.media && square.youtube);
const ONE_SOURCE = 'Choose either a YouTube clip or a library file for this question';
/**
 * What may lie under a square, shown when it opens. `double`: right and wrong count twice. `allin`: only the picker answers, and
 * bets. `steal`: right takes the same points from somebody. `swap`: right may swap scores. `bomb`: wrong costs three times as
 * much. `freeze`: right keeps somebody from the next question. `shield`: right makes the next mistake free. `robin`: right
 * takes the points from number one. `lucky`: no question, the picker gets the points. `own`: the maker's own words.
 */
export const QUIZ_BOARD_POWERS = ['double', 'allin', 'steal', 'swap', 'bomb', 'freeze', 'shield', 'robin', 'lucky', 'own'] as const;
export type QuizBoardPowerKind = typeof QUIZ_BOARD_POWERS[number];
/** The others need one winner, so they only work with the first to buzz. */
export const QUIZ_BOARD_POWERS_FOR_ALL: readonly QuizBoardPowerKind[] = ['double', 'bomb', 'lucky', 'own'];
const OwnPowerShape = { name: z.string().trim().max(QUIZ_BOARD_LIMITS.powerName).optional(), text: z.string().trim().max(QUIZ_BOARD_LIMITS.powerText).optional() };
/** `name` and `text` belong to `own`: what it is called and what to do. */
export const QuizBoardPowerSchema = z.object({ kind: z.enum(QUIZ_BOARD_POWERS), ...OwnPowerShape }).strict();
export type QuizBoardPower = z.infer<typeof QuizBoardPowerSchema>;
/** *Surprise me*: the server hides this many each time the scene starts. `off` keeps the choice without using it. */
export const QuizBoardSurpriseSchema = z.object({ count: z.number().int().min(1).max(QUIZ_BOARD_LIMITS.categories * QUIZ_BOARD_LIMITS.rows), kinds: z.array(z.enum(QUIZ_BOARD_POWERS)).max(QUIZ_BOARD_POWERS.length),
  own: z.object(OwnPowerShape).strict().optional(), off: z.literal(true).optional() }).strict();
export type QuizBoardSurprise = z.infer<typeof QuizBoardSurpriseSchema>;
/** A square: its question (words, a picture, a sound or a video) and answer. A square without a question is empty and does not show in the game. */
export const QuizBoardSquareSchema = z.object({
  question: z.string().trim().max(QUIZ_BOARD_LIMITS.question).optional(),
  answer: z.string().trim().max(QUIZ_BOARD_LIMITS.answer).optional(),
  // Everybody answers: with wrong answers next to the right one the phones choose; without them they type.
  wrong: z.array(z.string().trim().min(1).max(QUIZ_BOARD_LIMITS.answer)).max(QUIZ_BOARD_LIMITS.wrong).optional(),
  ...MediaShape,
  power: QuizBoardPowerSchema.optional(),
}).strict().refine(oneSource, ONE_SOURCE);
export type QuizBoardSquare = z.infer<typeof QuizBoardSquareSchema>;
export const QuizBoardCategorySchema = z.object({
  name: z.string().trim().max(QUIZ_BOARD_LIMITS.name),
  // One per row, from the top; null (or a short list) is an empty square.
  squares: z.array(QuizBoardSquareSchema.nullable()).max(QUIZ_BOARD_LIMITS.rows),
}).strict();
/** The last question: everybody bets, writes, and the answers open one by one. `off` keeps it without playing it. */
export const QuizBoardLastSchema = z.object({
  category: z.string().trim().max(QUIZ_BOARD_LIMITS.name).optional(),
  question: z.string().trim().max(QUIZ_BOARD_LIMITS.question).optional(),
  answer: z.string().trim().max(QUIZ_BOARD_LIMITS.answer).optional(),
  ...MediaShape, off: z.literal(true).optional(),
}).strict().refine(oneSource, ONE_SOURCE);
export type QuizBoardLast = z.infer<typeof QuizBoardLastSchema>;
export const QuizBoardSchema = z.object({
  categories: z.array(QuizBoardCategorySchema).min(1).max(QUIZ_BOARD_LIMITS.categories),
  rows: z.array(QuizBoardRowSchema).min(1).max(QUIZ_BOARD_LIMITS.rows),
  // Time to answer after a buzz, in seconds; left out: the standard, 0: no clock. At zero nothing happens by itself.
  answerSeconds: z.number().int().min(0).max(QUIZ_BOARD_SECONDS.max).optional(),
  // Left out: the first to buzz.
  answering: z.enum(QUIZ_BOARD_ANSWERING).optional(),
  last: QuizBoardLastSchema.optional(),
  // On: the power-ups on the squares are not used, the server draws them.
  surprise: QuizBoardSurpriseSchema.optional(),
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
/** Something to ask: words, or a picture, sound or video. */
export const hasQuestion = (square: Pick<QuizBoardSquare, 'question' | 'media' | 'youtube'> | null | undefined): boolean => Boolean(square && (square.question || square.media || square.youtube));
export const everybodyAnswers = (board: QuizBoard): boolean => board.answering === 'everybody';
/** What the phones choose from: the right answer first (never in this order on a screen). Empty: they type. */
export const squareChoices = (square: QuizBoardSquare | null): string[] => square?.answer && square.wrong?.length ? [square.answer, ...square.wrong] : [];
/** The last question when it is played: it is on and asks something. */
export const lastQuestion = (board: QuizBoard): QuizBoardLast | null => board.last && !board.last.off && hasQuestion(board.last) ? board.last : null;
/** Seconds to answer on this board; 0: no clock. */
export const answerSecondsOf = (board: QuizBoard): number => board.answerSeconds ?? (everybodyAnswers(board) ? QUIZ_BOARD_EVERYBODY_SECONDS : QUIZ_BOARD_SECONDS.standard);
export const surpriseOn = (board: QuizBoard): boolean => Boolean(board.surprise && !board.surprise.off);
export const powerWorks = (board: QuizBoard, kind: QuizBoardPowerKind): boolean => !everybodyAnswers(board) || QUIZ_BOARD_POWERS_FOR_ALL.includes(kind);
/** In the game: a square with a question, or a Lucky one, which needs none. */
export const isPlayable = (board: QuizBoard, square: QuizBoardSquare | null | undefined): boolean => hasQuestion(square) || (square?.power?.kind === 'lucky' && !surpriseOn(board));
/** Every square that is in the game, column by column. */
export const filledPlaces = (board: QuizBoard): QuizBoardPlace[] =>
  board.categories.flatMap((_, category) => board.rows.flatMap((_row, row) => isPlayable(board, squareAt(board, { category, row })) ? [{ category, row }] : []));

/** Which question of this board a command is about (1 for the first), so a late tap never counts for the next one. */
export const QuizBoardTurnSchema = z.number().int().min(1).max(100_000);

/**
 * A seat is who plays: a player, or in a team round the team. `board`: somebody picks. `read`: the question is on
 * screen, buzzers locked. `open`: buzzers open. `answer`: somebody was first and answers. `shown`: the answer is on
 * screen. `end`: no squares left, or the host ended the board. When everybody answers, `everybody` (they choose or type)
 * and `check` (the host goes through the answers) come instead of `open` and `answer`. The last question: `bet`, `write`
 * and `reveal` (the answers open one by one). With power-ups: `stake` (All in: the picker bets, the question waits) and
 * `choose` (who was right chooses from whom, with whom or who).
 */
export const QUIZ_BOARD_PHASES = ['board', 'stake', 'read', 'open', 'answer', 'everybody', 'check', 'choose', 'shown', 'bet', 'write', 'reveal', 'end'] as const;
export type QuizBoardPhase = typeof QUIZ_BOARD_PHASES[number];
const SeatSchema = IdSchema;
/** Up to three times a row's points, or a whole score that is swapped. */
const SignedPointsSchema = z.number().int();
const QuizBoardJudgedSchema = z.object({ playerId: IdSchema, seat: SeatSchema, right: z.boolean(), points: SignedPointsSchema,
  // A shield took the blow.
  shielded: z.literal(true).optional() }).strict();
/** An answer from a phone: one of the choices as they stand there, or typed. */
export const QuizBoardAnswerSchema = z.union([
  z.object({ choice: z.number().int().min(0).max(QUIZ_BOARD_LIMITS.wrong) }).strict(),
  z.object({ text: z.string().trim().min(1).max(QUIZ_BOARD_LIMITS.answer) }).strict(),
]);
export type QuizBoardAnswer = z.infer<typeof QuizBoardAnswerSchema>;
export const QuizBoardBetSchema = z.number().int().min(0).max(QUIZ_BOARD_LIMITS.points);
/** The host's next step while everybody answers, and in the last question. It names the step it leaves, so a second tap does nothing. */
export const QUIZ_BOARD_STEPS = ['everybody', 'check', 'bet', 'write', 'reveal', 'stake'] as const;
/** What a question shows, for the shared screen and the host's. The file is addressed by the round, never by its own id. */
const ShownMediaShape = { media: PublicSceneMediaSchema.optional(), youtube: YouTubeClipSchema.optional(),
  // Everybody: what is on the shared screen, so a phone can say where to look or listen.
  shows: z.enum(['image', 'audio', 'video']).optional() };
export const quizBoardMediaUrl = (sessionId: string, stageRunId: string, turn: number) => `/api/rooms/${sessionId}/board/${stageRunId}/${turn}`;
export const QuizBoardViewSchema = z.object({
  phase: z.enum(QUIZ_BOARD_PHASES),
  answering: z.enum(QUIZ_BOARD_ANSWERING),
  // How long an answer may take (0: no clock), for the ring next to what is left of it.
  seconds: z.number().int().min(0),
  // A last question follows the board.
  hasLast: z.boolean(),
  teams: z.boolean(),
  categories: z.array(z.string()),
  rows: z.array(z.object({ right: PointsSchema, wrong: PointsSchema }).strict()),
  // `free`: can be picked; `won`: by that seat; `nobody`: played without a winner. Empty squares are left out.
  squares: z.array(z.object({ ...QuizBoardPlaceSchema.shape, state: z.enum(['free', 'won', 'nobody']), seat: SeatSchema.optional(), playerId: IdSchema.optional() }).strict()),
  picker: SeatSchema.nullable(),
  // Whose next mistake is free.
  shields: z.array(SeatSchema),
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
    judged: QuizBoardJudgedSchema.nullable(),
    // What lay under the square, All in's bet once it is there, who sits this question out, and what a power-up moved.
    power: QuizBoardPowerSchema.optional(),
    stake: QuizBoardBetSchema.optional(),
    frozen: SeatSchema.optional(),
    // Who can be chosen, while somebody chooses.
    choosable: z.array(SeatSchema).optional(),
    moved: z.object({ kind: z.enum(['steal', 'swap', 'freeze', 'robin']), from: SeatSchema, to: SeatSchema, points: SignedPointsSchema }).strict().optional(),
    // Shown only: absent before that for everybody but the host (`host` below).
    answer: z.string().optional(),
    ...ShownMediaShape,
    // Everybody answers: what to choose from once they may, who has answered, and (shown only) what everybody got.
    choices: z.array(z.string()).optional(),
    answered: z.array(SeatSchema).optional(),
    results: z.array(z.object({ playerId: IdSchema, seat: SeatSchema, right: z.boolean().nullable(), points: SignedPointsSchema, choice: z.number().int().min(0).optional() }).strict()).optional(),
    rightChoice: z.number().int().min(0).optional(),
  }).strict().nullable(),
  // The last question. Its words are here from `write` on; somebody's answer and bet once theirs is opened.
  last: z.object({
    category: z.string(), text: z.string().optional(), ...ShownMediaShape, answer: z.string().optional(),
    // While it is played: who has bet and written. From `reveal` on in the order the answers open, lowest score first.
    seats: z.array(z.object({ seat: SeatSchema, playerId: IdSchema, bet: z.boolean(), wrote: z.boolean(),
      opened: z.object({ text: z.string().nullable(), right: z.boolean().nullable(), points: SignedPointsSchema }).strict().optional() }).strict()),
    // Which answer is open now.
    at: z.number().int().min(0).nullable(),
  }).strict().optional(),
  // This player's own: locked until this moment because they tapped too early; what they (or their team) answered and bet.
  mine: z.object({ seat: SeatSchema.nullable(), early: z.boolean(), lockedUntil: z.iso.datetime().optional(),
    choice: z.number().int().min(0).optional(), text: z.string().optional(), bet: QuizBoardBetSchema.optional(),
    // The most they may bet.
    most: QuizBoardBetSchema.optional() }).strict().optional(),
  // The host's own: the answer, the last decision while it can still be changed, and what everybody answered.
  host: z.object({ answer: z.string().nullable(), change: z.object({ turn: QuizBoardTurnSchema, playerId: IdSchema, right: z.boolean() }).strict().nullable(),
    // `right`: what the app thinks, until the host changes it; null when it cannot tell.
    answers: z.array(z.object({ playerId: IdSchema, seat: SeatSchema, text: z.string().nullable(), right: z.boolean().nullable(), bet: QuizBoardBetSchema.optional() }).strict()).optional() }).strict().optional(),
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
  judged: QuizBoardJudgedSchema.nullable(),
  // Until when a phone that tapped too early stays locked.
  lockedUntil: z.iso.datetime().nullable(),
}).strict();
export type QuizBoardPush = z.infer<typeof QuizBoardPushSchema>;
