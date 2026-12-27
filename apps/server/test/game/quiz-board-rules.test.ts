import { describe, expect, it } from 'vitest';
import { QuizBoardSchema, type QuizBoard } from '@party/contracts';
import { backToBoard, buzz, changeDecision, endBoard, freezeClock, freePlaces, judge, moreTime, nextSquare, openBuzzers, pickSquare, showAnswer, startBoard, thawClock,
  type Award, type QuizBoardState, type Step } from '../../src/game/quiz-board/rules.js';

const board: QuizBoard = { categories: [
  { name: 'Food', squares: [{ question: 'Rolled in?', answer: 'Nori' }, null, { question: 'Yellow spice?' }] },
  { name: 'Animals', squares: [{ question: 'Three hearts?', answer: 'Octopus' }] },
], rows: [{ right: 100 }, { right: 200, wrong: 50 }, { right: 300, wrong: 0 }] };
const at = (ms: number) => new Date(Date.UTC(2026, 0, 1) + ms);
const [mila, sam, noor] = ['mila', 'sam', 'noor'];
const solo = (playerId: string) => ({ playerId, seat: playerId });

/** Plays steps and adds up the points the way the server saves them: taking back removes what was given. */
function game(picker: string | null = mila!) {
  let state: QuizBoardState = startBoard(board, picker); let given: Award[] = [];
  const run = (change: (state: QuizBoardState) => Step) => {
    const result = change(state); state = result.state;
    for (const points of result.points) {
      if (points.kind === 'give') given.push(points.decision);
      else given = given.filter(entry => !(entry.turn === points.turn && (points.try === undefined || entry.try === points.try)));
    }
  };
  return { run, get state() { return state; }, total: (seat: string) => given.filter(entry => entry.seat === seat).reduce((sum, entry) => sum + entry.points, 0),
    open(category = 0, row = 0) { run(now => pickSquare(board, now, { category, row }, null)); run(now => openBuzzers(board, now, now.turn, at(0))); },
    buzz(playerId: string, ms = 1000) { run(now => buzz(board, now, now.turn, solo(playerId), at(ms))); },
    judge(playerId: string, right: boolean) { run(now => judge(board, now, now.turn, playerId, right, at(2000))); } };
}

describe('quiz board: picking', () => {
  it('lets the picker or the host open a square, and nobody else', () => {
    const start = startBoard(board, mila!);
    expect(() => pickSquare(board, start, { category: 0, row: 0 }, sam!)).toThrow('INELIGIBLE');
    expect(pickSquare(board, start, { category: 0, row: 0 }, mila!).state.phase).toBe('read');
    expect(pickSquare(board, startBoard(board, null), { category: 0, row: 0 }, null).state.phase).toBe('read');
  });
  it('refuses empty squares, places off the board and squares already played', () => {
    const play = game(); 
    for (const place of [{ category: 0, row: 1 }, { category: 1, row: 2 }, { category: 7, row: 0 }]) expect(() => pickSquare(board, play.state, place, null)).toThrow('INVALID_COMMAND');
    play.open(); play.run(state => showAnswer(state, 1)); play.run(state => nextSquare(board, state, 1));
    expect(() => pickSquare(board, play.state, { category: 0, row: 0 }, null)).toThrow('INVALID_COMMAND');
  });
  it('has nothing to play without a question', () => {
    expect(startBoard({ categories: [{ name: 'Empty', squares: [] }], rows: [{ right: 100 }] }, mila!).phase).toBe('end');
  });
});

describe('quiz board: buzzing', () => {
  it('gives the question to the first tap and refuses the second', () => {
    const play = game(); play.open(); play.buzz(noor!);
    expect(play.state).toMatchObject({ phase: 'answer', question: { buzz: solo(noor!) } });
    expect(() => play.buzz(sam!)).toThrow('INVALID_STATE');
  });
  it('locks a phone that tapped too early for half a second after opening, and only that phone', () => {
    const play = game(); play.run(state => pickSquare(board, state, { category: 0, row: 0 }, null));
    play.buzz(sam!, -100); play.buzz(sam!, -50);
    expect(play.state).toMatchObject({ phase: 'read', question: { early: [sam] } });
    play.run(state => openBuzzers(board, state, 1, at(0)));
    play.buzz(sam!, 499); expect(play.state.phase).toBe('open');
    const others = buzz(board, play.state, 1, solo(noor!), at(1)); expect(others.state.phase).toBe('answer');
    play.buzz(sam!, 500); expect(play.state.phase).toBe('answer');
  });
  it('refuses a tap that was meant for an earlier question', () => {
    const play = game(); play.open(); play.run(state => showAnswer(state, 1)); play.run(state => nextSquare(board, state, 1)); play.open(1, 0);
    expect(() => buzz(board, play.state, 1, solo(sam!), at(1000))).toThrow('INVALID_STATE');
  });
});

describe('quiz board: judging', () => {
  it('right: the points, the face on the square, and that player picks next', () => {
    const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, true);
    expect(play.state).toMatchObject({ phase: 'shown', picker: sam, played: [{ category: 0, row: 0, seat: sam }] });
    expect(play.total(sam!)).toBe(100);
  });
  it('wrong: costs the row, that player is out, and the others may buzz', () => {
    const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, false);
    expect(play.state).toMatchObject({ phase: 'open', picker: mila, question: { out: [sam] } });
    expect(play.total(sam!)).toBe(-100);
    expect(() => play.buzz(sam!)).toThrow('INELIGIBLE');
    play.buzz(noor!); play.judge(noor!, true);
    expect(play.total(noor!)).toBe(100); expect(play.state.picker).toBe(noor);
  });
  it('a wrong answer that costs nothing gives plain zero', () => {
    const play = game(); play.open(0, 2); play.buzz(sam!); play.judge(sam!, false);
    expect(Object.is(play.state.last!.points, 0)).toBe(true);
  });
  it('judges only who is answering now', () => {
    const play = game(); play.open(); play.buzz(sam!);
    expect(() => play.judge(noor!, true)).toThrow('INVALID_STATE');
  });
  it('a whole team is out after one wrong answer', () => {
    const play = game(); play.open();
    play.run(state => buzz(board, state, 1, { playerId: sam!, seat: 'reds' }, at(1000))); play.judge(sam!, false);
    expect(() => buzz(board, play.state, 1, { playerId: mila!, seat: 'reds' }, at(3000))).toThrow('INELIGIBLE');
  });
  it('nobody: no points, and the same player picks again', () => {
    const play = game(); play.open(); play.run(state => showAnswer(state, 1)); play.run(state => nextSquare(board, state, 1));
    expect(play.state).toMatchObject({ phase: 'board', picker: mila, played: [{ category: 0, row: 0 }] });
    expect(play.state.played[0]).not.toHaveProperty('seat');
  });
});

describe('quiz board: the host changes things', () => {
  it('right to wrong turns the points, the turn and the face on the square round, also back on the board', () => {
    for (const onBoard of [false, true]) {
      const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, true);
      if (onBoard) play.run(state => nextSquare(board, state, 1));
      play.run(state => changeDecision(board, state, 1, sam!, false));
      expect(play.total(sam!)).toBe(-100); expect(play.state.picker).toBe(mila);
      expect(play.state.played).toEqual([{ category: 0, row: 0 }]);
      expect(play.state.phase).toBe(onBoard ? 'board' : 'shown');
      play.run(state => changeDecision(board, state, 1, sam!, true));
      expect(play.total(sam!)).toBe(100); expect(play.state.picker).toBe(sam);
    }
  });
  it('wrong to right ends the question, also while somebody else is answering', () => {
    const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, false); play.buzz(noor!);
    play.run(state => changeDecision(board, state, 1, sam!, true));
    expect(play.state).toMatchObject({ phase: 'shown', picker: sam }); expect(play.state.question).not.toHaveProperty('buzz');
    expect(play.total(sam!)).toBe(100); expect(play.total(noor!)).toBe(0);
  });
  it('changes only the last decision, and not once the next square is open', () => {
    const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, false); play.buzz(noor!); play.judge(noor!, true);
    expect(() => changeDecision(board, play.state, 1, sam!, true)).toThrow('INVALID_STATE');
    play.run(state => nextSquare(board, state, 1)); play.open(1, 0);
    expect(() => changeDecision(board, play.state, 1, noor!, false)).toThrow('INVALID_STATE');
  });
  it('changes the right square after the board was ended in the middle of its question', () => {
    const play = game(); play.open(); play.run(state => showAnswer(state, 1)); play.run(state => nextSquare(board, state, 1));
    play.open(1, 0); play.buzz(sam!); play.judge(sam!, false); play.run(state => endBoard(board, state));
    play.run(state => changeDecision(board, state, 2, sam!, true));
    expect(play.state.played).toEqual([{ category: 0, row: 0 }, { category: 1, row: 0, seat: sam, playerId: sam }]);
  });
  it('back to the board frees the square and undoes every point of the question', () => {
    const play = game(); play.open(); play.buzz(sam!); play.judge(sam!, false); play.buzz(noor!); play.judge(noor!, true);
    play.run(state => backToBoard(board, state, 1));
    expect(play.state).toMatchObject({ phase: 'board', picker: mila, played: [] });
    expect([play.total(sam!), play.total(noor!)]).toEqual([0, 0]);
    expect(freePlaces(board, play.state)).toHaveLength(3);
  });
  it('ends when every square is played, or early at any moment, keeping the points given', () => {
    const play = game();
    for (const [category, row] of [[0, 0], [0, 2], [1, 0]] as const) { play.open(category, row); play.run(state => showAnswer(state, state.turn)); play.run(state => nextSquare(board, state, state.turn)); }
    expect(play.state.phase).toBe('end');
    const early = game(); early.open(); early.buzz(sam!); early.judge(sam!, false); early.run(state => endBoard(board, state));
    expect(early.state).toMatchObject({ phase: 'end', played: [] }); expect(early.state).not.toHaveProperty('question'); expect(early.total(sam!)).toBe(-100);
  });
});

describe('quiz board: the clock', () => {
  it('starts with the buzz, starts again with More time, and keeps what is left in a pause', () => {
    const play = game(); play.open(); play.buzz(sam!, 1000);
    expect(play.state.question!.clock).toEqual({ until: at(6000).toISOString() });
    play.run(state => moreTime(board, state, 1, at(5000)));
    const frozen = freezeClock(play.state, at(8000)); expect(frozen.question!.clock).toEqual({ leftMs: 2000 });
    expect(thawClock(frozen, at(60_000)).question!.clock).toEqual({ until: at(62_000).toISOString() });
  });
  it('can be off', () => {
    const untimed = { ...board, answerSeconds: 0 }; let state = pickSquare(untimed, startBoard(untimed, null), { category: 0, row: 0 }, null).state;
    state = openBuzzers(untimed, state, 1, at(0)).state;
    expect(state.question).not.toHaveProperty('clock'); expect(() => moreTime(untimed, state, 1, at(0))).toThrow('INVALID_STATE');
  });
});

describe('quiz board: what an author can save', () => {
  it('takes boards up to 8 by 8 with empty squares, and refuses larger ones and points out of bounds', () => {
    const of = (categories: number, rows: number) => ({ categories: Array.from({ length: categories }, (_, index) => ({ name: `C${index}`, squares: [] })), rows: Array.from({ length: rows }, () => ({ right: 100 })) });
    expect(QuizBoardSchema.safeParse(of(8, 8)).success).toBe(true);
    expect(QuizBoardSchema.safeParse(of(9, 8)).success).toBe(false); expect(QuizBoardSchema.safeParse(of(8, 9)).success).toBe(false);
    for (const right of [-1, 1.5, 1_000_000]) expect(QuizBoardSchema.safeParse({ ...of(1, 1), rows: [{ right }] }).success).toBe(false);
  });
});
