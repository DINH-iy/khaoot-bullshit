import { filledPlaces, isPlayable, lastQuestion, powerWorks, QUIZ_BOARD_LIMITS, QUIZ_BOARD_POWERS, squareAt, surpriseOn, wrongPoints, type QuizBoard, type QuizBoardAnswering, type QuizBoardLast, type QuizBoardPlace, type QuizBoardPower, type QuizBoardPowerKind, type QuizBoardRow, type QuizBoardSquare, type QuizBoardSurprise, type SceneMedia, type YouTubeClip } from '@party/contracts';

// Everything the editor does to a quiz board (page 70), without a screen: each gives a new board, always one the server takes.

/** Every category has one square per row; a short list is filled up with empty squares. */
const full = (board: QuizBoard): QuizBoard => ({ ...board, categories: board.categories.map(category => ({ ...category, squares: board.rows.map((_, row) => category.squares[row] ?? null) })) });

/** A new board: five categories and five rows, 100 to 500, all empty. */
export const newBoard = (name: (number: number) => string): QuizBoard => ({
  rows: [100, 200, 300, 400, 500].map(right => ({ right })), categories: [1, 2, 3, 4, 5].map(number => ({ name: name(number), squares: [null, null, null, null, null] })) });

/** What a question can be changed to: an empty text, an empty list or `undefined` takes that part away. */
export interface QuestionChange { category?: string | undefined; question?: string | undefined; answer?: string | undefined; wrong?: string[] | undefined; media?: SceneMedia | undefined; youtube?: YouTubeClip | undefined; power?: QuizBoardPower | undefined }
/** A question shows a library file or a YouTube clip, never both: the new one takes the place of the other. */
function changed<T extends QuestionChange>(old: T, change: QuestionChange): T {
  const source = change.media ? { youtube: undefined } : change.youtube ? { media: undefined } : {};
  return Object.fromEntries(Object.entries({ ...old, ...change, ...source }).filter(([, value]) => Array.isArray(value) ? value.length : value)) as T;
}
/** Changes a square; with nothing in it, it is empty again. */
export function withSquare(board: QuizBoard, place: QuizBoardPlace, change: QuestionChange | null): QuizBoard {
  const next = full(board); const category = next.categories[place.category]; if (!category || place.row >= next.rows.length) return board;
  const square: QuizBoardSquare = change ? changed(category.squares[place.row] ?? {}, change) : {};
  category.squares[place.row] = Object.keys(square).length ? square : null; return next;
}
export function swapSquares(board: QuizBoard, a: QuizBoardPlace, b: QuizBoardPlace): QuizBoard {
  const next = full(board); const one = next.categories[a.category]; const two = next.categories[b.category]; if (!one || !two) return board;
  const first = squareAt(board, a); const second = squareAt(board, b); one.squares[a.row] = second; two.squares[b.row] = first; return next;
}
export const withName = (board: QuizBoard, index: number, name: string): QuizBoard =>
  ({ ...board, categories: board.categories.map((category, at) => at === index ? { ...category, name: name.slice(0, QUIZ_BOARD_LIMITS.name) } : category) });

export const addCategory = (board: QuizBoard, name: string): QuizBoard => board.categories.length >= QUIZ_BOARD_LIMITS.categories ? board
  : { ...full(board), categories: [...full(board).categories, { name, squares: board.rows.map(() => null) }] };
export const removeCategory = (board: QuizBoard, index: number): QuizBoard => board.categories.length <= 1 ? board : { ...board, categories: board.categories.filter((_, at) => at !== index) };

const points = (value: number) => Math.max(0, Math.min(QUIZ_BOARD_LIMITS.points, Math.round(value) || 0));
/** The next row goes on as the last two did: after 400 and 500 comes 600. */
export function addRow(board: QuizBoard): QuizBoard {
  if (board.rows.length >= QUIZ_BOARD_LIMITS.rows) return board;
  const last = board.rows.at(-1)!.right; const before = board.rows.at(-2)?.right ?? 0; const next = full(board);
  return { ...next, rows: [...next.rows, { right: points(last + (last > before ? last - before : 100)) }], categories: next.categories.map(category => ({ ...category, squares: [...category.squares, null] })) };
}
export const removeRow = (board: QuizBoard, index: number): QuizBoard => board.rows.length <= 1 ? board
  : { ...full(board), rows: board.rows.filter((_, at) => at !== index), categories: full(board).categories.map(category => ({ ...category, squares: category.squares.filter((_, at) => at !== index) })) };
/** Wrong follows right until it is changed itself; made the same again, it follows again. */
export const withPoints = (board: QuizBoard, index: number, side: 'right' | 'wrong', value: number): QuizBoard => ({ ...board, rows: board.rows.map((row, at): QuizBoardRow => {
  if (at !== index) return row; const amount = points(value);
  if (side === 'right') return row.wrong === undefined || row.wrong === amount ? { right: amount } : { right: amount, wrong: row.wrong };
  return amount === row.right ? { right: row.right } : { right: row.right, wrong: amount }; }) });
export function withSeconds(board: QuizBoard, seconds: number | null): QuizBoard {
  const { answerSeconds: _old, ...rest } = board; return seconds === null ? rest : { ...rest, answerSeconds: seconds };
}
/** Another way of answering takes its own standard time again; a clock that was turned off stays off. */
export function withAnswering(board: QuizBoard, answering: QuizBoardAnswering): QuizBoard {
  const { answering: _old, answerSeconds, ...rest } = board; if ((board.answering ?? 'buzz') === answering) return board;
  return { ...rest, ...(answerSeconds === 0 ? { answerSeconds } : {}), ...(answering === 'buzz' ? {} : { answering }) };
}
export const lastIsOn = (board: QuizBoard): boolean => Boolean(board.last && !board.last.off);
/** Turned off, the last question keeps what was filled in. */
export function withLastOn(board: QuizBoard, on: boolean): QuizBoard {
  const { last, ...rest } = board; const { off: _off, ...kept } = last ?? {};
  return on ? { ...rest, last: kept } : Object.keys(kept).length ? { ...rest, last: { ...kept, off: true } } : rest;
}
export const withLast = (board: QuizBoard, change: QuestionChange): QuizBoard => ({ ...board, last: changed<QuizBoardLast>(board.last ?? {}, change) });

/** The kinds the app may hide when nothing was chosen yet: all but Swap and your own (canvas page 70). */
const USUAL: QuizBoardPowerKind[] = QUIZ_BOARD_POWERS.filter(kind => kind !== 'swap' && kind !== 'own');
export const surpriseOf = (board: QuizBoard): QuizBoardSurprise => board.surprise ?? { count: 4, kinds: USUAL };
/** The app hides them, or the maker chooses; what was chosen the other way is kept. */
export function withSurpriseOn(board: QuizBoard, on: boolean): QuizBoard {
  const { off: _off, ...kept } = surpriseOf(board); return on ? { ...board, surprise: kept } : board.surprise ? { ...board, surprise: { ...kept, off: true } } : board;
}
export const withSurprise = (board: QuizBoard, change: Partial<QuizBoardSurprise>): QuizBoard => ({ ...board, surprise: { ...surpriseOf(board), ...change } });
/** How many lie hidden in the game. */
export const hiddenPowers = (board: QuizBoard): number => surpriseOn(board) ? board.surprise!.kinds.some(kind => powerWorks(board, kind)) ? Math.min(board.surprise!.count, filledPlaces(board).length) : 0
  : filledPlaces(board).filter(place => { const power = squareAt(board, place)?.power; return power && powerWorks(board, power.kind); }).length;

/** The square a step further, for the arrows (row by row) and for Enter (down, then the next category). */
export function nextSquare(board: QuizBoard, place: QuizBoardPlace, step: 1 | -1, way: 'across' | 'down' = 'across'): QuizBoardPlace {
  const wide = board.categories.length; const high = board.rows.length; const all = wide * high;
  const at = (way === 'across' ? place.row * wide + place.category : place.category * high + place.row) + step; const index = (at + all) % all;
  return way === 'across' ? { row: Math.floor(index / wide), category: index % wide } : { category: Math.floor(index / high), row: index % high };
}
export const filled = (board: QuizBoard) => ({ done: board.categories.reduce((sum, category) => sum + category.squares.filter(square => isPlayable(board, square)).length, 0), all: board.categories.length * board.rows.length });

/** What an author may want to know. Only `empty` stops the game; the others are notes. */
export interface BoardNotes { empty: boolean; noAnswer: QuizBoardPlace[]; noQuestion: QuizBoardPlace[]; /** The last question is on, but asks nothing yet. */ emptyLast: boolean }
export function boardNotes(board: QuizBoard): BoardNotes {
  const noAnswer: QuizBoardPlace[] = []; const noQuestion: QuizBoardPlace[] = [];
  board.categories.forEach((_, category) => board.rows.forEach((_row, row) => { const square = squareAt(board, { category, row });
    if (isPlayable(board, square) && (square?.power?.kind !== 'lucky' || surpriseOn(board)) && !square?.answer) noAnswer.push({ category, row }); if ((square?.answer || square?.power) && !isPlayable(board, square)) noQuestion.push({ category, row }); }));
  return { empty: filled(board).done === 0, noAnswer, noQuestion, emptyLast: lastIsOn(board) && !lastQuestion(board) };
}
export { wrongPoints };
