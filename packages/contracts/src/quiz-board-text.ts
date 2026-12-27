import { hasQuestion, QUIZ_BOARD_LIMITS, squareAt, type QuizBoard, type QuizBoardPlace } from './quiz-board.js';

/**
 * A quiz board as text (page 70, Paste questions; the text import and the prompt for an AI use the same form): a category
 * on its own line, then `100 question = answer` for each of its squares, with wrong answers to choose from behind it if there
 * are any: `100 question = answer | wrong | wrong`.
 */
export interface PastedQuestion { line: number; category: string; points: number; question: string; answer?: string; wrong?: string[] }
/** Why a line is left out. */
export type PasteProblem = 'noCategory' | 'noQuestion' | 'tooLong' | 'tooManyPoints';
export interface PastedText { questions: PastedQuestion[]; problems: { line: number; text: string; why: PasteProblem }[] }

const LIMITS = QUIZ_BOARD_LIMITS;
// "100", "1000", "1.000", "1,000" and "+100", with or without a colon, bracket or dash after it.
const AMOUNT = /^\+?(\d{1,3}(?:[.,]\d{3})+|\d+)(?:\s*[:)\-–—]\s*|\s+|$)(.*)$/;
/** What lists and chat programs put around a line: "- ", "* ", "# ", "**Food**", "Food:". */
const plain = (line: string) => line.replace(/^\s*(?:[-*•]\s+|#+\s*)/, '').replace(/\*\*|__/g, '').trim();
/** The answer is after the last " = ", so a question may have an = itself; without spaces the last = counts. */
function split(text: string): { question: string; answer?: string; wrong?: string[] } {
  const spaced = text.lastIndexOf(' = '); const at = spaced >= 0 ? spaced + 1 : text.lastIndexOf('=');
  if (at < 0) return { question: text.trim() };
  const [answer = '', ...others] = text.slice(at + 1).split('|').map(part => part.trim()); const wrong = others.filter(Boolean).slice(0, LIMITS.wrong);
  return { question: text.slice(0, at).trim(), ...(answer ? { answer } : {}), ...(wrong.length ? { wrong } : {}) };
}

export function readQuizBoardText(text: string): PastedText {
  const questions: PastedQuestion[] = []; const problems: PastedText['problems'] = []; let category: string | null = null;
  text.split(/\r\n|\r|\n/).forEach((raw, index) => {
    const line = index + 1; const row = plain(raw); if (!row || /^```/.test(row)) return;
    const refuse = (why: PasteProblem) => { problems.push({ line, text: row.slice(0, 120), why }); };
    const found = AMOUNT.exec(row);
    // "24 hours" is a name as long as there is no category to put a question in, and no answer behind it.
    if (!found || (category === null && !row.includes('='))) {
      const name = row.replace(/\s*:$/, '').trim(); if (!name) return;
      if (name.length > LIMITS.name) { refuse('tooLong'); return; }
      category = name; return;
    }
    if (category === null) { refuse('noCategory'); return; }
    const points = Number(found[1]!.replace(/[.,]/g, '')); const { question, answer, wrong } = split(found[2]!);
    if (points > LIMITS.points) { refuse('tooManyPoints'); return; }
    if (!question) { refuse('noQuestion'); return; }
    if (question.length > LIMITS.question || [answer, ...wrong ?? []].some(text => (text?.length ?? 0) > LIMITS.answer)) { refuse('tooLong'); return; }
    questions.push({ line, category, points, question, ...(answer ? { answer } : {}), ...(wrong ? { wrong } : {}) });
  });
  return { questions, problems };
}

/** `new`: an empty square; `replaces`: there is a question already; `noRoom`: no category or row left; `double`: twice in this text. */
export type PasteResult = 'new' | 'replaces' | 'noRoom' | 'double';
export interface PlacedQuestion { question: PastedQuestion; result: PasteResult; place?: QuizBoardPlace }
const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * Where every pasted question goes, and the board with the rows and categories that needs (its squares are not changed yet).
 * A question goes to the category with its name and the row with its points. A new name takes over a category that is
 * still empty and unnamed (`unnamed`), else it is added; a new amount is added as a row between the others. A board without
 * any question takes the rows of the text.
 */
export function placeQuizBoardText(board: QuizBoard, questions: readonly PastedQuestion[], unnamed: (name: string, index: number) => boolean): { board: QuizBoard; placed: PlacedQuestion[] } {
  const categories = board.categories.map(category => ({ ...category, squares: board.rows.map((_, row) => category.squares[row] ?? null) }));
  let rows = [...board.rows]; const amounts = [...new Set(questions.map(entry => entry.points))].sort((a, b) => a - b);
  if (amounts.length && !categories.some(category => category.squares.some(hasQuestion))) {
    const known = (right: number) => rows.find(row => row.right === right) ?? { right };
    rows = amounts.slice(0, LIMITS.rows).map(known); for (const category of categories) category.squares = rows.map(() => null);
  } else for (const amount of amounts) {
    if (rows.some(row => row.right === amount) || rows.length >= LIMITS.rows) continue;
    const after = rows.findIndex(row => row.right > amount); const at = after < 0 ? rows.length : after;
    rows.splice(at, 0, { right: amount }); for (const category of categories) category.squares.splice(at, 0, null);
  }
  const taken = new Set<string>(); const placed = questions.map((question): PlacedQuestion => {
    let category = categories.findIndex(entry => same(entry.name, question.category));
    if (category < 0) {
      category = categories.findIndex((entry, index) => unnamed(entry.name, index) && !entry.squares.some(hasQuestion));
      if (category >= 0) categories[category]!.name = question.category;
      else if (categories.length < LIMITS.categories) category = categories.push({ name: question.category, squares: rows.map(() => null) }) - 1;
    }
    const row = rows.findIndex(entry => entry.right === question.points);
    if (category < 0 || row < 0) return { question, result: 'noRoom' };
    const place = { category, row }; const key = `${category}/${row}`; if (taken.has(key)) return { question, result: 'double', place };
    taken.add(key); return { question, result: hasQuestion(categories[category]!.squares[row]!) ? 'replaces' : 'new', place };
  });
  return { board: { ...board, rows, categories }, placed };
}

/** The board with the chosen questions on it. A square that is replaced keeps nothing of the old question, only the power-up that lies under it. */
export function putOnBoard(plan: { board: QuizBoard; placed: readonly PlacedQuestion[] }, wanted: (entry: PlacedQuestion) => boolean = () => true): QuizBoard {
  const board = { ...plan.board, categories: plan.board.categories.map(category => ({ ...category, squares: [...category.squares] })) };
  for (const entry of plan.placed) if (entry.place && (entry.result === 'new' || entry.result === 'replaces') && wanted(entry))
  {
    const { power } = board.categories[entry.place.category]!.squares[entry.place.row] ?? {};
    board.categories[entry.place.category]!.squares[entry.place.row] = { question: entry.question.question, ...(entry.question.answer ? { answer: entry.question.answer } : {}), ...(entry.question.wrong?.length ? { wrong: entry.question.wrong } : {}), ...(power ? { power } : {}) };
  }
  return board;
}

/** The board as the same text, to copy or hand to an AI. */
export const quizBoardText = (board: QuizBoard): string => board.categories.map((category, index) => [category.name, ...board.rows.flatMap((row, at) => {
  const square = squareAt(board, { category: index, row: at }); return square?.question ? [`${row.right} ${square.question.replace(/\s+/g, ' ')}${square.answer ? ` = ${[square.answer, ...square.wrong ?? []].map(text => text.replace(/\s+/g, ' ')).join(' | ')}` : ' ='}`] : []; })].join('\n')).join('\n\n');
