import { describe, expect, it } from 'vitest';
import { answerSecondsOf, lastQuestion, placeQuizBoardText, putOnBoard, QuizBoardSchema, quizBoardText, readQuizBoardText, squareAt, type QuizBoard } from '@party/contracts';
import { addCategory, addRow, boardNotes, filled, hiddenPowers, newBoard, nextSquare, removeCategory, removeRow, swapSquares, withAnswering, withLast, withLastOn, withName, withPoints, withSeconds, withSquare, withSurprise, withSurpriseOn } from '../../src/editor/quiz-board/board-edits.js';

const name = (number: number) => `Category ${number}`; const unnamed = (value: string) => /^Category \d$/.test(value);
const paste = (board: QuizBoard, text: string) => placeQuizBoardText(board, readQuizBoardText(text).questions, unnamed);
const valid = (board: QuizBoard) => { expect(QuizBoardSchema.safeParse(board).success).toBe(true); return board; };
const TEXT = 'Food\n100 Which fruit is in guacamole? = Avocado\n200 What is sushi rolled in? = Nori\nAnimals\n100 What is a baby kangaroo called? = Joey\n200 How many legs does a spider have? = Eight';

describe('quiz board: editing', () => {
  it('starts with five by five empty squares, 100 to 500, wrong the same as right', () => {
    const board = valid(newBoard(name)); expect(filled(board)).toEqual({ done: 0, all: 25 }); expect(board.rows.map(row => row.right)).toEqual([100, 200, 300, 400, 500]); expect(boardNotes(board).empty).toBe(true);
  });
  it('lets wrong follow right until it is changed, and again once they are the same', () => {
    let board = withPoints(newBoard(name), 0, 'right', 150); expect(board.rows[0]).toEqual({ right: 150 });
    board = withPoints(board, 0, 'wrong', 0); expect(board.rows[0]).toEqual({ right: 150, wrong: 0 });
    board = withPoints(board, 0, 'right', 200); expect(board.rows[0]).toEqual({ right: 200, wrong: 0 });
    expect(withPoints(board, 0, 'wrong', 200).rows[0]).toEqual({ right: 200 });
    valid(withPoints(withPoints(board, 0, 'right', 1e12), 1, 'wrong', -5)); valid(withPoints(board, 0, 'right', Number.NaN));
  });
  it('adds and removes categories and rows up to 8 by 8 and down to 1 by 1, and keeps every question at its square', () => {
    let board = withSquare(newBoard(name), { category: 4, row: 4 }, { question: 'Last?', answer: 'Yes' });
    for (let turn = 0; turn < 9; turn += 1) board = valid(addRow(addCategory(board, 'More')));
    expect(filled(board)).toEqual({ done: 1, all: 64 }); expect(board.rows.at(-1)!.right).toBe(800); expect(squareAt(board, { category: 4, row: 4 })?.question).toBe('Last?');
    board = removeRow(removeCategory(board, 0), 0); expect(squareAt(board, { category: 3, row: 3 })?.question).toBe('Last?');
    for (let turn = 0; turn < 9; turn += 1) board = valid(removeRow(removeCategory(board, 0), 0)); expect(filled(board).all).toBe(1);
  });
  it('swaps two squares, also with an empty one, and empties a square', () => {
    const a = { category: 0, row: 0 }; const b = { category: 2, row: 3 }; let board = withSquare(newBoard(name), a, { question: 'One?' });
    board = valid(swapSquares(board, a, b)); expect(squareAt(board, a)).toBeNull(); expect(squareAt(board, b)?.question).toBe('One?');
    expect(boardNotes(board)).toEqual({ empty: false, noAnswer: [b], noQuestion: [], emptyLast: false }); expect(filled(withSquare(board, b, null)).done).toBe(0);
    expect(boardNotes(withSquare(board, b, { question: '', answer: 'Two' })).noQuestion).toEqual([b]);
  });
  it('gives a square a file or a clip, never both, and wrong answers', () => {
    const at = { category: 0, row: 0 }; const media = { id: '10000000-0000-4000-8000-000000000001', kind: 'image' as const }; let board = valid(withSquare(newBoard(name), at, { media }));
    expect(filled(board).done).toBe(1); expect(boardNotes(board).noAnswer).toEqual([at]); board = valid(withSquare(board, at, { answer: 'Japan', wrong: ['Poland'], youtube: { videoId: 'dQw4w9WgXcQ', startSeconds: 0 } })); expect(squareAt(board, at)).toEqual({ answer: 'Japan', wrong: ['Poland'], youtube: { videoId: 'dQw4w9WgXcQ', startSeconds: 0 } });
    board = valid(withSquare(board, at, { media })); expect(squareAt(board, at)).toEqual({ answer: 'Japan', wrong: ['Poland'], media }); board = withSquare(board, at, { media: undefined, wrong: [], answer: '' }); expect(squareAt(board, at)).toBeNull();
  });
  it('takes the standard time of the way they answer, unless there is no clock', () => {
    const board = valid(withAnswering(withSeconds(newBoard(name), 3), 'everybody')); expect(answerSecondsOf(board)).toBe(20); expect(answerSecondsOf(withAnswering(board, 'buzz'))).toBe(5); expect(answerSecondsOf(withAnswering(withSeconds(board, 0), 'buzz'))).toBe(0); expect(withAnswering(withSeconds(board, 30), 'everybody').answerSeconds).toBe(30);
  });
  it('keeps the last question while it is off, and says when it is empty', () => {
    let board = valid(withLastOn(newBoard(name), true)); expect(boardNotes(board).emptyLast).toBe(true); expect('last' in withLastOn(board, false)).toBe(false);
    board = valid(withLast(board, { category: 'Space', question: 'Which planet is the biggest?' })); expect(boardNotes(board).emptyLast).toBe(false); expect(lastQuestion(board)?.category).toBe('Space');
    board = valid(withLastOn(board, false)); expect(lastQuestion(board)).toBeNull(); expect(lastQuestion(withLastOn(board, true))).toEqual({ category: 'Space', question: 'Which planet is the biggest?' });
  });
  it('hides power-ups by hand or by itself, and keeps both when the other is chosen', () => {
    const at = { category: 0, row: 0 }; let board = valid(withSquare(newBoard(name), at, { power: { kind: 'steal' } })); expect(filled(board).done).toBe(0); expect(boardNotes(board).noQuestion).toEqual([at]); expect(hiddenPowers(board)).toBe(0);
    board = valid(withSquare(board, at, { question: 'What?' })); expect(hiddenPowers(board)).toBe(1); expect(hiddenPowers(withAnswering(board, 'everybody'))).toBe(0); board = valid(withSurpriseOn(board, true)); expect(hiddenPowers(board)).toBe(1); expect(board.surprise?.count).toBe(4); expect(hiddenPowers(withSurprise(board, { kinds: [] }))).toBe(0);
    board = valid(withSurpriseOn(withSurprise(board, { count: 2 }), false)); expect(board.surprise).toMatchObject({ count: 2, off: true }); expect(squareAt(board, at)?.power).toEqual({ kind: 'steal' }); expect(withSurpriseOn(board, true).surprise?.count).toBe(2);
    const lucky = valid(withSquare(newBoard(name), at, { power: { kind: 'lucky' } })); expect(filled(lucky).done).toBe(1); expect(boardNotes(lucky)).toMatchObject({ empty: false, noAnswer: [], noQuestion: [] });
    expect(squareAt(putOnBoard(paste(board, 'Category 1\n100 New? = Yes')), at)).toEqual({ question: 'New?', answer: 'Yes', power: { kind: 'steal' } });
  });
  it('reads and writes wrong answers behind the right one', () => {
    const read = readQuizBoardText('Food\n100 Which fruit = green? = Avocado | Mango |  | Kiwi | Lime | Pear\n200 What? = | Wrong'); expect(read.questions.map(({ question, answer, wrong }) => ({ question, answer, wrong }))).toEqual([{ question: 'Which fruit = green?', answer: 'Avocado', wrong: ['Mango', 'Kiwi', 'Lime'] }, { question: 'What?', answer: undefined, wrong: ['Wrong'] }]);
    const board = valid(putOnBoard(paste(newBoard(name), 'Food\n100 Which fruit? = Avocado | Mango | Kiwi'))); expect(quizBoardText(board)).toContain('100 Which fruit? = Avocado | Mango | Kiwi'); expect(putOnBoard(paste(newBoard(name), quizBoardText(board))).categories[0]).toEqual(board.categories[0]);
  });
  it('goes over every square once with the arrows and with Enter', () => {
    const board = newBoard(name); for (const way of ['across', 'down'] as const) { const seen = new Set<string>(); let at = { category: 0, row: 0 };
      for (let step = 0; step < 25; step += 1) { seen.add(JSON.stringify([at.category, at.row])); at = nextSquare(board, at, 1, way); } expect(seen.size).toBe(25); expect(at).toEqual({ category: 0, row: 0 }); expect(nextSquare(board, at, -1, way)).toEqual({ category: 4, row: 4 }); }
    expect(nextSquare(board, { category: 0, row: 4 }, 1, 'down')).toEqual({ category: 1, row: 0 });
  });
  it('keeps names within the limit, and the time to answer', () => {
    const board = newBoard(name); valid(withName(board, 0, 'x'.repeat(80))); expect(withSeconds(board, 0).answerSeconds).toBe(0); expect('answerSeconds' in withSeconds(withSeconds(board, 9), null)).toBe(false);
  });
});

describe('quiz board: pasted questions', () => {
  it('puts the board’s own example on a new board, and gives the same text back', () => {
    const plan = paste(newBoard(name), TEXT); expect(plan.placed.map(entry => entry.result)).toEqual(['new', 'new', 'new', 'new']);
    const board = valid(putOnBoard(plan)); expect(board.categories.slice(0, 3).map(entry => entry.name)).toEqual(['Food', 'Animals', 'Category 3']); expect(board.rows.map(row => row.right)).toEqual([100, 200]);
    expect(squareAt(board, { category: 1, row: 1 })).toEqual({ question: 'How many legs does a spider have?', answer: 'Eight' });
    expect(readQuizBoardText(quizBoardText(board)).questions.map(({ line: _line, ...entry }) => entry)).toEqual(readQuizBoardText(TEXT).questions.map(({ line: _line, ...entry }) => entry));
  });
  it('replaces only what the author agrees to', () => {
    const full = putOnBoard(paste(newBoard(name), TEXT)); const plan = paste(full, 'food\n100 Which fruit is yellow? = Banana\n300 Which nut is in marzipan? = Almond');
    expect(plan.placed.map(entry => entry.result)).toEqual(['replaces', 'new']); expect(plan.board.categories).toHaveLength(5); expect(plan.board.rows.map(row => row.right)).toEqual([100, 200, 300]);
    expect(squareAt(putOnBoard(plan, entry => entry.result === 'new'), { category: 0, row: 0 })?.answer).toBe('Avocado'); expect(squareAt(putOnBoard(plan), { category: 0, row: 0 })?.answer).toBe('Banana');
    expect(squareAt(full, { category: 0, row: 0 })?.answer).toBe('Avocado');
  });
  it('puts a new amount between the others without moving a question to other points', () => {
    const plan = paste(putOnBoard(paste(newBoard(name), TEXT)), 'Animals\n150 Which bird cannot fly? = Penguin'); const board = putOnBoard(plan);
    expect(board.rows.map(row => row.right)).toEqual([100, 150, 200]); expect(squareAt(board, { category: 0, row: 2 })?.answer).toBe('Nori'); expect(squareAt(board, { category: 1, row: 1 })?.answer).toBe('Penguin');
  });
  it('reads lists as chat programs write them, big amounts, a question with = and one without an answer', () => {
    const { questions, problems } = readQuizBoardText('```\n## **80s music**:\n- **1.000** Who sang Thriller? = Michael Jackson\n* 2,000: What is x in x + 1 = 3? = 2\n300) No answer here?\n```');
    expect(problems).toEqual([]); expect(questions.map(({ line: _line, ...entry }) => entry)).toEqual([{ category: '80s music', points: 1000, question: 'Who sang Thriller?', answer: 'Michael Jackson' },
      { category: '80s music', points: 2000, question: 'What is x in x + 1 = 3?', answer: '2' }, { category: '80s music', points: 300, question: 'No answer here?' }]);
  });
  it('names the lines it leaves out, and says what has no room or is there twice', () => {
    expect(readQuizBoardText(`100 Too early? = Yes\nFood\n100\n9999999 Much? = Yes\n200 ${'x'.repeat(301)} = Yes`).problems.map(entry => [entry.line, entry.why])).toEqual([[1, 'noCategory'], [3, 'noQuestion'], [4, 'tooManyPoints'], [5, 'tooLong']]);
    const many = Array.from({ length: 10 }, (_, index) => `Topic ${index}\n100 Question? = Answer\n100 Again? = Answer`).join('\n'); const plan = paste(newBoard(name), many);
    expect(plan.placed.filter(entry => entry.result === 'double')).toHaveLength(8); expect(plan.placed.filter(entry => entry.result === 'noRoom')).toHaveLength(4); expect(filled(valid(putOnBoard(plan))).done).toBe(8);
  });
});
