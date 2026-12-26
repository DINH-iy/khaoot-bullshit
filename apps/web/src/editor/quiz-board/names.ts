import type { QuizBoard, QuizBoardPlace } from '@party/contracts';
import { LANGUAGES, type Language } from '../../i18n/language.js';
import { translate } from '../../i18n/texts.js';
import { boardGrid } from '../../quiz-board/measure.js';

const standardName = (number: number, language: Language) => translate('editor-model', 'categoryN', { number }, language);
/** A category nobody gave a name yet: “Category 3”, in any of the app's languages. */
export const isUnnamed = (name: string): boolean => !name.trim() || (Object.keys(LANGUAGES) as Language[]).some(language => Array.from({ length: 8 }, (_, index) => standardName(index + 1, language)).includes(name.trim()));
/** The first standard name that is not on the board yet. */
export function freeName(board: QuizBoard, name: (number: number) => string): string {
  const used = new Set(board.categories.map(category => category.name)); let number = board.categories.length + 1;
  while (used.has(name(number))) number += 1; return name(number);
}
/** Names whose letters get much smaller on the shared screen: one line, in a column this wide (letters of 20 board units or less). */
export const smallNames = (board: QuizBoard): string[] => { const { width } = boardGrid(board.categories.length, board.rows.length, 3); return board.categories.map(category => category.name).filter(name => (width - 20) / (name.length * .56) < 20); };
export const placeName = (board: QuizBoard, place: QuizBoardPlace): string => translate('quiz-board', 'pickSquare', { category: board.categories[place.category]!.name, points: board.rows[place.row]!.right });
