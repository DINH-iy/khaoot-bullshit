import { describe, expect, it } from 'vitest';
import type { QuizBoard } from '@party/contracts';
import { answerQuestion, giveAnswerPoints, markAnswer, recheckAnswers, stopAnswering } from '../../src/game/quiz-board/everybody.js';
import { judgeLast, mostBet, nextAnswer, openAnswers, placeBet, startWriting, writeAnswer } from '../../src/game/quiz-board/last.js';
import { looksRight } from '../../src/game/quiz-board/looks-right.js';
import { backToBoard, buzz, endBoard, nextSquare, openBuzzers, pickSquare, showAnswer, startBoard, type Award, type QuizBoardState, type Step } from '../../src/game/quiz-board/rules.js';

const board: QuizBoard = { answering: 'everybody', categories: [{ name: 'Food', squares: [{ question: 'Rolled in?', answer: 'Nori' }, { question: 'Yellow spice?', answer: 'Saffron' }] }],
  rows: [{ right: 100 }, { right: 200, wrong: 50 }], last: { category: 'Space', question: 'Biggest planet?', answer: 'Jupiter' } };
const at = (ms: number) => new Date(Date.UTC(2026, 0, 1) + ms); const everyone = ['mila', 'sam', 'noor'];
const by = (id: string) => ({ playerId: id, seat: id });

function game(on = board) {
  let state: QuizBoardState = startBoard(on, 'mila'); let given: Award[] = []; const keys = new Set<string>();
  const run = (change: (state: QuizBoardState) => Step) => {
    const result = change(state); state = result.state;
    for (const points of result.points) {
      if (points.kind === 'takeBack') { given = given.filter(entry => !(entry.turn === points.turn && (points.try === undefined || entry.try === points.try))); continue; }
      // Every entry in the points history needs a key of its own.
      const { turn, try: nth, version } = points.decision; const key = `${turn}:${nth}:${version}`; expect(keys.has(key)).toBe(false); keys.add(key); given.push(points.decision);
    }
  };
  const total = (seat: string) => given.filter(entry => entry.seat === seat).reduce((sum, entry) => sum + entry.points, 0);
  return { run, total, totals: () => everyone.map(total), get state() { return state; },
    open(row = 0) { run(now => pickSquare(on, now, { category: 0, row }, null)); run(now => openBuzzers(on, now, now.turn, at(0))); },
    answer(id: string, right: boolean | null, ms = 1000) { run(now => answerQuestion(now, now.turn, { ...by(id), text: 'x', right }, everyone, at(ms))); } };
}

describe('quiz board: everybody answers', () => {
  it('has no buzzer, takes one answer per seat, and is ready to check when all are in', () => {
    const play = game(); play.open(); expect(play.state.phase).toBe('everybody');
    expect(() => buzz(board, play.state, 1, by('sam'), at(1))).toThrow('INVALID_STATE');
    play.answer('sam', true); expect(() => play.answer('sam', false)).toThrow('INVALID_STATE');
    play.answer('noor', false); expect(play.state.phase).toBe('everybody'); play.answer('mila', true); expect(play.state.phase).toBe('check');
  });
  it('gives right ones the row, takes it from wrong ones, leaves the rest alone, and the fastest right one picks', () => {
    const play = game(); play.open(1); play.answer('noor', false); play.answer('sam', true);
    play.run(state => stopAnswering(state, 1)); play.run(state => giveAnswerPoints(board, state, 1));
    expect(play.totals()).toEqual([0, 200, -50]); expect(play.state).toMatchObject({ phase: 'shown', picker: 'sam', played: [{ category: 0, row: 1, seat: 'sam' }] });
  });
  it('takes nothing after time is up, except what was already on its way', () => {
    const play = game(); play.open(); play.answer('sam', true, 20_500); expect(() => play.answer('noor', true, 21_000)).toThrow('INVALID_STATE');
  });
  it('lets the host change marks before the points, and take all points back to change them again', () => {
    const play = game(); play.open(); play.answer('noor', null); play.answer('sam', false); play.run(state => stopAnswering(state, 1));
    play.run(state => markAnswer(state, 1, 'sam', true)); play.run(state => giveAnswerPoints(board, state, 1)); expect(play.totals()).toEqual([0, 100, 0]);
    play.run(state => recheckAnswers(board, state, 1)); expect(play.totals()).toEqual([0, 0, 0]); expect(play.state).toMatchObject({ phase: 'check', picker: 'mila', played: [] });
    play.run(state => markAnswer(state, 1, 'noor', true)); play.run(state => markAnswer(state, 1, 'sam', false)); play.run(state => giveAnswerPoints(board, state, 1));
    expect(play.totals()).toEqual([0, -100, 100]); expect(play.state.picker).toBe('noor');
    play.run(state => backToBoard(board, state, 1)); expect(play.totals()).toEqual([0, 0, 0]);
  });
  it('gives nothing when the host shows the answer instead', () => {
    const play = game(); play.open(); play.answer('sam', true); play.run(state => showAnswer(state, 1)); expect(play.totals()).toEqual([0, 0, 0]); expect(play.state.picker).toBe('mila');
    expect(() => recheckAnswers(board, play.state, 1)).toThrow('INVALID_STATE');
  });
});

describe('quiz board: the last question', () => {
  const toBets = () => { const play = game(); for (const row of [0, 1]) { play.open(row); play.run(state => showAnswer(state, state.turn)); play.run(state => nextSquare(board, state, state.turn)); } return play; };
  it('comes after the last square or an early end, once, and an early end can be undone', () => {
    expect(toBets().state).toMatchObject({ phase: 'bet', turn: 3 });
    const early = game(); early.open(); early.run(state => endBoard(board, state)); expect(early.state).toMatchObject({ phase: 'bet', turn: 2, played: [] }); expect(early.state).not.toHaveProperty('question');
    early.run(state => backToBoard(board, state, 2)); expect(early.state.phase).toBe('board');
    early.run(state => endBoard(board, state)); early.run(state => endBoard(board, state)); expect(early.state.phase).toBe('end');
    expect(() => backToBoard(board, toBets().state, 3)).toThrow('INVALID_STATE');
    const off = game({ ...board, last: { ...board.last!, off: true } }); off.run(state => endBoard({ ...board, last: { ...board.last!, off: true } }, state)); expect(off.state.phase).toBe('end');
  });
  it('lets you bet your own points, or up to the lowest row with zero or less', () => {
    expect([950_500n, 0n, -300_000n, 40_000n].map(total => mostBet(board, total))).toEqual([950, 100, 100, 40]);
  });
  it('opens the lowest score first, adds or takes the bet, and only then goes on', () => {
    const play = toBets(); const turn = 3; const scores: Record<string, bigint> = { mila: 900n, sam: -100n, noor: 400n };
    play.run(state => placeBet(state, turn, by('mila'), 500, 900)); play.run(state => placeBet(state, turn, by('sam'), 100, 100));
    expect(() => placeBet(play.state, turn, by('sam'), 50, 100)).toThrow('INVALID_STATE'); expect(() => placeBet(play.state, turn, by('noor'), 401, 400)).toThrow('INVALID_COMMAND');
    play.run(state => startWriting(state, turn)); for (const id of ['noor', 'mila', 'sam']) play.run(state => writeAnswer(state, turn, by(id), id));
    expect(() => writeAnswer(play.state, turn, by('sam'), 'again')).toThrow('INVALID_STATE');
    play.run(state => openAnswers(state, turn, seat => scores[seat]!)); expect(play.state.final!.seats.map(entry => [entry.seat, entry.opened ?? false])).toEqual([['sam', true], ['noor', false], ['mila', false]]);
    expect(() => nextAnswer(play.state, turn, 0)).toThrow('INVALID_STATE'); expect(() => judgeLast(play.state, turn, 'mila', true)).toThrow('INVALID_STATE');
    play.run(state => judgeLast(state, turn, 'sam', false)); play.run(state => nextAnswer(state, turn, 0)); expect(() => nextAnswer(play.state, turn, 0)).toThrow('INVALID_STATE');
    play.run(state => judgeLast(state, turn, 'noor', true)); play.run(state => nextAnswer(state, turn, 1)); play.run(state => judgeLast(state, turn, 'mila', false));
    expect(play.totals()).toEqual([-500, -100, 0]);
    play.run(state => nextAnswer(state, turn, 2)); expect(play.state.phase).toBe('end');
    play.run(state => judgeLast(state, turn, 'mila', true)); expect(play.totals()).toEqual([500, -100, 0]);
  });
  it('goes to the result when nobody bet or wrote', () => {
    const play = toBets(); play.run(state => startWriting(state, 3)); play.run(state => openAnswers(state, 3, () => 0n)); expect(play.state.phase).toBe('end');
  });
});

describe('quiz board: what the app thinks is right', () => {
  it('overlooks capitals, accents, articles, small mistakes and takes any of several answers; numbers must match', () => {
    for (const [typed, answer] of [['the OCTOPUS!', 'Octopus'], ['cafe', 'Café'], ['Safron', 'Saffron'], ['New-York', 'new york'], ['UK', 'United Kingdom / UK'], ['1969', '1969']]) expect(looksRight(typed!, answer)).toBe(true);
    for (const [typed, answer] of [['Pepper', 'Saffron'], ['1968', '1969'], ['cat', 'bat'], ['', 'Nori']]) expect(looksRight(typed!, answer)).toBe(false);
    expect(looksRight('Nori', undefined)).toBeNull(); expect(looksRight('?!', '?!')).toBe(true);
  });
});
