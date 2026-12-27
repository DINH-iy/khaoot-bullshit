import { describe, expect, it } from 'vitest';
import { QuizBoardSchema, type QuizBoard, type QuizBoardPower, type QuizBoardPowerKind } from '@party/contracts';
import { choose, hidePowers, type Room } from '../../src/game/quiz-board/powers.js';
import { answerQuestion, giveAnswerPoints, stopAnswering } from '../../src/game/quiz-board/everybody.js';
import { backToBoard, buzz, changeDecision, judge, nextSquare, openBuzzers, pickSquare, placeStake, showAnswer, startBoard,
  type Award, type QuizBoardState, type Step } from '../../src/game/quiz-board/rules.js';

// A seat is a player or a team; the rules do not know the difference, so every test here holds for both.
const [mila, joris, sam] = ['mila', 'joris', 'sam'] as [string, string, string]; const at = new Date(0);
const boardWith = (kind: QuizBoardPowerKind | null, extra: Partial<QuizBoard> = {}): QuizBoard => QuizBoardSchema.parse({ rows: [{ right: 300, wrong: 200 }, { right: 500 }], categories: [
  { name: 'Food', squares: [{ question: 'One?', answer: 'Yes', ...(kind ? { power: { kind } satisfies QuizBoardPower } : {}) }, { question: 'Two?', answer: 'Yes' }] }, { name: 'Songs', squares: [{ question: 'Three?' }] }], ...extra });

function game(kind: QuizBoardPowerKind | null, start: Record<string, number>, { extra = {}, picker = sam as string | null }: { extra?: Partial<QuizBoard>; picker?: string | null } = {}) {
  const board = boardWith(kind, extra); let state: QuizBoardState = startBoard(board, picker); let given: Award[] = []; const seats = Object.keys(start);
  const total = (seat: string) => (start[seat] ?? 0) + given.filter(entry => entry.seat === seat).reduce((sum, entry) => sum + entry.points, 0);
  const room: Room = { seats, total: seat => BigInt(total(seat)) * 1000n, member: seat => seat };
  const run = (change: (state: QuizBoardState) => Step) => { const result = change(state); state = result.state; for (const points of result.points) if (points.kind === 'give') given.push(points.decision); else given = given.filter(entry => !(entry.turn === points.turn && (points.try === undefined || entry.try === points.try))); };
  return { board, room, run, get state() { return state; }, totals: () => seats.map(total),
    pick(category = 0, row = 0) { run(now => pickSquare(board, now, { category, row }, null, room)); }, open() { run(now => openBuzzers(board, now, now.turn, at, [], room)); },
    answer(who: string, right: boolean) { if (state.phase !== 'answer') run(now => buzz(board, now, now.turn, { playerId: who, seat: who }, at)); run(now => judge(board, now, now.turn, who, right, at, room)); },
    choose(who: string | null, by: string | null = null) { run(now => choose(board, now, now.turn, by, who, room)); }, change(who: string, right: boolean) { run(now => changeDecision(board, now, now.turn, who, right, room)); },
    next() { run(now => nextSquare(board, now, now.turn)); }, back() { run(now => backToBoard(board, now, now.turn)); } };
}
const start = { mila: 900, joris: -400, sam: 700 };

describe('quiz board power-ups: more or less points', () => {
  it('Double counts twice for right and for wrong, for everybody who tries', () => {
    const play = game('double', start); play.pick(); play.open(); play.answer(mila, false); play.answer(joris, true); expect(play.totals()).toEqual([500, 200, 700]);
    play.change(joris, false); expect(play.totals()).toEqual([500, -800, 700]); play.back(); expect(play.totals()).toEqual([900, -400, 700]);
  });
  it('Bomb costs three times as much and gives the ordinary points', () => {
    const play = game('bomb', start); play.pick(); play.open(); play.answer(joris, false); play.answer(sam, true); expect(play.totals()).toEqual([900, -1000, 1000]);
  });
  it('Your own changes no points', () => { const play = game('own', start); play.pick(); play.open(); play.answer(sam, true); expect(play.totals()).toEqual([900, -400, 1000]); expect(play.state.phase).toBe('shown'); });
  it('Lucky gives the picker the points at once, without a question, and lets them pick on', () => {
    const play = game('lucky', start); play.pick(); expect(play.state).toMatchObject({ phase: 'shown', picker: sam }); expect(play.totals()).toEqual([900, -400, 1000]); expect(() => play.change(sam, false)).toThrow('INVALID_STATE');
    play.back(); expect(play.totals()).toEqual([900, -400, 700]); expect(play.state.played).toEqual([]);
    const nobody = game('lucky', start, { picker: null }); nobody.pick(); expect(nobody.state.phase).toBe('shown'); expect(nobody.totals()).toEqual([900, -400, 700]);
  });
  it('needs no question under a Lucky square', () => {
    const board = QuizBoardSchema.parse({ rows: [{ right: 100 }], categories: [{ name: 'A', squares: [{ power: { kind: 'lucky' } }] }] }); expect(startBoard(board, sam).phase).toBe('board');
    expect(startBoard({ ...board, surprise: { count: 1, kinds: ['bomb'] } }, sam).phase).toBe('end');
  });
});

describe('quiz board power-ups: All in', () => {
  it('lets only the picker bet, up to their score or the highest number on the board, and only they answer', () => {
    const play = game('allin', start); play.pick(); expect(play.state.phase).toBe('stake'); const bet = (who: string, amount: number) => play.run(state => placeStake(play.board, state, 1, { playerId: who, seat: who }, amount, play.room));
    expect(() => bet(mila, 100)).toThrow('INELIGIBLE'); expect(() => bet(sam, 701)).toThrow('INVALID_COMMAND'); bet(sam, 600); expect(play.state.phase).toBe('read'); expect(() => bet(sam, 100)).toThrow('INVALID_STATE');
    play.open(); expect(play.state).toMatchObject({ phase: 'answer', question: { buzz: { seat: sam } } }); play.answer(sam, false); expect(play.totals()).toEqual([900, -400, 100]);
    expect(play.state).toMatchObject({ phase: 'open', question: { out: [mila, joris, sam] } }); play.change(sam, true); expect(play.totals()).toEqual([900, -400, 1300]);
  });
  it('lets somebody below zero bet the highest number', () => { const play = game('allin', start, { picker: joris }); play.pick(); play.run(state => placeStake(play.board, state, 1, { playerId: joris, seat: joris }, 500, play.room)); play.open(); play.answer(joris, true); expect(play.totals()).toEqual([900, 100, 700]); });
  it('goes on without a bet when the host says so, and is an ordinary question without a picker', () => {
    const play = game('allin', start); play.pick(); play.run(state => placeStake(play.board, state, 1, null, 300, play.room)); play.open(); play.answer(sam, true); expect(play.totals()).toEqual([900, -400, 1000]);
    const free = game('allin', start, { picker: null }); free.pick(); expect(free.state.phase).toBe('read'); free.open(); expect(free.state.phase).toBe('open'); free.answer(mila, true); expect(free.totals()).toEqual([1200, -400, 700]);
  });
});

describe('quiz board power-ups: somebody else', () => {
  it('Steal takes the same points from who is chosen, also below zero, and right to wrong undoes all of it', () => {
    const play = game('steal', start); play.pick(); play.open(); play.answer(sam, true); expect(play.state.phase).toBe('choose'); expect(play.totals()).toEqual([900, -400, 1000]);
    expect(() => play.choose(mila, mila)).toThrow('INELIGIBLE'); expect(() => play.choose(sam, sam)).toThrow('INVALID_COMMAND'); play.choose(joris, sam); expect(play.totals()).toEqual([900, -700, 1300]); expect(play.state).toMatchObject({ phase: 'shown', last: { moved: { kind: 'steal', from: joris, to: sam, points: 300 } } });
    play.next(); play.change(sam, false); expect(play.totals()).toEqual([900, -400, 500]); expect(play.state.phase).toBe('board');
    play.change(sam, true); expect(play.state.phase).toBe('choose'); play.choose(mila); expect(play.totals()).toEqual([600, -400, 1300]); play.next(); expect(play.state.phase).toBe('board');
  });
  it('can be skipped', () => { const play = game('steal', start); play.pick(); play.open(); play.answer(sam, true); play.choose(null, sam); expect(play.totals()).toEqual([900, -400, 1000]); expect(play.state.phase).toBe('shown'); });
  it('Swap changes the scores round, after the points for right', () => {
    const play = game('swap', start); play.pick(); play.open(); play.answer(joris, true); play.choose(mila, joris); expect(play.totals()).toEqual([-100, 900, 700]);
    play.change(joris, false); expect(play.totals()).toEqual([900, -600, 700]);
  });
  it('Robin Hood takes the points from number one, or from number two when number one is right', () => {
    const play = game('robin', start); play.pick(); play.open(); play.answer(joris, true); expect(play.totals()).toEqual([600, -100, 700]); expect(play.state.phase).toBe('shown'); play.change(joris, false); expect(play.totals()).toEqual([900, -600, 700]);
    const first = game('robin', start); first.pick(); first.open(); first.answer(mila, true); expect(first.totals()).toEqual([1200, -400, 400]);
  });
  it('Freeze keeps somebody from the next question only', () => {
    const play = game('freeze', start); play.pick(); play.open(); play.answer(sam, true); play.choose(mila); expect(play.totals()).toEqual([900, -400, 1000]); play.next(); play.pick(0, 1);
    expect(play.state.question).toMatchObject({ frozen: mila, out: [mila] }); play.open(); expect(() => play.answer(mila, true)).toThrow('INELIGIBLE'); play.back(); expect(play.state.frozen).toBe(mila); play.pick(0, 1); play.run(state => showAnswer(state, state.turn)); play.next();
    play.pick(1, 0); expect(play.state.question!.out).toEqual([]); play.open(); play.answer(mila, true); expect(play.totals()).toEqual([1200, -400, 1000]);
  });
  it('thaws when the decision is turned round', () => { const play = game('freeze', start); play.pick(); play.open(); play.answer(sam, true); play.choose(mila); play.change(sam, false); expect(play.state.frozen).toBeUndefined(); });
  it('gives just the points when there is nobody else', () => { for (const kind of ['steal', 'swap', 'freeze', 'robin'] as const) { const play = game(kind, { sam: -100 }); play.pick(); play.open(); play.answer(sam, true); expect(play.state.phase).toBe('shown'); expect(play.totals()).toEqual([200]); } });
});

describe('quiz board power-ups: Shield', () => {
  it('makes the next mistake free, once, and comes back when that mistake was none', () => {
    const play = game('shield', start); play.pick(); play.open(); play.answer(sam, true); expect(play.state.shields).toEqual([sam]); play.next(); play.pick(0, 1); play.open(); play.answer(sam, false);
    expect(play.totals()).toEqual([900, -400, 1000]); expect(play.state.shields).toBeUndefined(); expect(play.state.last).toMatchObject({ shielded: true, points: 0 });
    play.change(sam, true); expect(play.totals()).toEqual([900, -400, 1500]); expect(play.state.shields).toEqual([sam]); play.next(); play.pick(1, 0); play.open(); play.answer(mila, false); expect(play.totals()[0]).toBe(700); play.answer(sam, false); expect(play.totals()[2]).toBe(1500); expect(play.state.shields).toBeUndefined();
  });
  it('is not used up by a mistake that costs nothing, and goes when the answer was wrong after all', () => {
    const play = game('shield', start, { extra: { rows: [{ right: 300, wrong: 200 }, { right: 500, wrong: 0 }] } }); play.pick(); play.open(); play.answer(sam, true); play.next(); play.change(sam, false); expect(play.state.shields).toBeUndefined(); play.change(sam, true);
    expect(play.state.shields).toEqual([sam]); play.pick(0, 1); play.open(); play.answer(sam, false); expect(play.state.shields).toEqual([sam]);
  });
});

describe('quiz board power-ups: everybody answers and Surprise me', () => {
  it('doubles for everybody who answers, and leaves out what needs one winner', () => {
    for (const [kind, totals] of [['double', [500, 200]], ['bomb', [300, -100]], ['steal', [700, -100]]] as const) { const play = game(kind, { mila: 900, joris: -400 }, { extra: { answering: 'everybody' } }); play.pick(); play.open();
      play.run(state => answerQuestion(state, 1, { playerId: mila, seat: mila, text: 'No', right: false }, [mila, joris, sam], at)); play.run(state => answerQuestion(state, 1, { playerId: joris, seat: joris, text: 'Yes', right: true }, [mila, joris, sam], at)); play.run(state => stopAnswering(state, 1)); play.run(state => giveAnswerPoints(play.board, state, 1)); expect(play.totals()).toEqual(totals); expect(play.state.phase).toBe('shown'); }
  });
  it('hides as many as asked, all different while there are enough, only on squares in the game', () => {
    let seed = 7; const random = (below: number) => { seed = (seed * 48271) % 2147483647; return seed % below; }; const kinds: QuizBoardPowerKind[] = ['double', 'bomb', 'steal'];
    for (let round = 0; round < 40; round += 1) { const hidden = hidePowers(boardWith('lucky', { surprise: { count: 3, kinds } }), random); expect(hidden.map(entry => entry.kind).sort()).toEqual([...kinds].sort()); expect(new Set(hidden.map(entry => `${entry.category}:${entry.row}`)).size).toBe(3); }
    expect(hidePowers(boardWith(null, { surprise: { count: 60, kinds } }), random)).toHaveLength(3); expect(hidePowers(boardWith(null, { surprise: { count: 3, kinds: ['steal', 'swap'] }, answering: 'everybody' }), random)).toEqual([]); expect(hidePowers(boardWith('bomb', { surprise: { count: 3, kinds, off: true } }), random)).toEqual([]);
  });
});
