import { putOnBoard, placeQuizBoardText, QUIZ_BOARD_LIMITS, QUIZ_BOARD_SECONDS, QuizBoardSchema, readQuizBoardText, type PastedQuestion, type QuizBoard } from '@party/contracts';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
const words = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
const amount = (value: unknown) => { const number = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Math.round(Number(value)) : NaN; return Number.isFinite(number) && number >= 0 ? Math.min(number, QUIZ_BOARD_LIMITS.points) : undefined; };

/**
 * A quiz board in the text import: `"board"` as the same text the editor's Paste questions takes (a category on its own
 * line, then `100 question = answer`), or `"categories"`: a list of { name, questions: [{ points, question, answer }] },
 * where a question without `points` takes the row it is in. `"wrongPoints"`: what wrong costs, one number for every row
 * or a list from the top (left out: the same as right). `"answerSeconds"`: seconds to answer after a buzz, 0 for no clock.
 * An exact board (with `rows`, as exported games carry it) passes through. What has no room on 8 by 8 is left out.
 */
export function quizBoardFrom(raw: Json): QuizBoard | Json {
  const given = raw['board']; if (isObject(given) && Array.isArray(given['rows'])) return given;
  const questions: PastedQuestion[] = typeof given === 'string' ? readQuizBoardText(given).questions
    : (Array.isArray(raw['categories']) ? raw['categories'] : []).filter(isObject).flatMap(category => (Array.isArray(category['questions']) ? category['questions'] : []).filter(isObject).flatMap((entry, row) => {
      const question = words(entry['question']).slice(0, QUIZ_BOARD_LIMITS.question); const answer = words(entry['answer']).slice(0, QUIZ_BOARD_LIMITS.answer);
      return question ? [{ line: 0, category: words(category['name'] ?? category['category']).slice(0, QUIZ_BOARD_LIMITS.name) || 'Category', points: amount(entry['points']) ?? (row + 1) * 100, question, ...(answer ? { answer } : {}) }] : []; }));
  const names = [...new Set(questions.map(entry => entry.category))];
  const start: QuizBoard = { rows: [{ right: 100 }], categories: [{ name: names[0] ?? 'Category 1', squares: [null] }] };
  const board = putOnBoard(placeQuizBoardText(start, questions, () => false));
  const wrong = raw['wrongPoints']; const cost = (row: number) => amount(Array.isArray(wrong) ? wrong[row] : wrong); const seconds = amount(raw['answerSeconds']);
  const result = { ...board, rows: board.rows.map((row, index) => { const lost = cost(index); return lost === undefined || lost === row.right ? { right: row.right } : { right: row.right, wrong: lost }; }),
    ...(seconds === undefined ? {} : { answerSeconds: Math.min(QUIZ_BOARD_SECONDS.max, seconds) }) };
  return QuizBoardSchema.safeParse(result).data ?? start;
}
