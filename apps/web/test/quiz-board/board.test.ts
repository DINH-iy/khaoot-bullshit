import { describe, expect, it, vi } from 'vitest';
import { GameCommandSchema, namesRevision, PLAYER_COMMANDS, QuizBoardPushSchema, type QuizBoardPush, type QuizBoardView, type RoomSnapshot } from '@party/contracts';
import { boardNow, boardStep } from '../../src/quiz-board/host.js';
import { withPush } from '../../src/quiz-board/live.js';
import { boardGrid, facesRow, strip } from '../../src/quiz-board/measure.js';
import { seatOf, stripOrder } from '../../src/quiz-board/model.js';

const [RUN, ADA, BO] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'] as const;
const board = (extra: object = {}) => ({ phase: 'read', turn: 1, teams: false, picker: ADA, categories: ['Animals'], rows: [{ right: 100 }], squares: [{ category: 0, row: 0, state: 'open' }],
  question: { place: { category: 0, row: 0 }, text: 'Which animal barks?', out: [], buzz: null, clock: null, judged: null, nobodyLeft: false }, mine: { seat: ADA, early: true }, ...extra }) as unknown as QuizBoardView;
const room = (view: QuizBoardView, revision = 5, settings = { showScores: true }) => ({ settings, players: [{ id: ADA, displayName: 'Ada' }, { id: BO, displayName: 'Bo' }],
  view: { revision, standings: [], teamStandings: [], stage: { id: RUN, kind: 'quizboard', status: 'ACTIVE', quizBoard: view } } }) as unknown as RoomSnapshot;
const push = (extra: Partial<QuizBoardPush> = {}): QuizBoardPush => QuizBoardPushSchema.parse({ stageRunId: RUN, revision: 6, turn: 1, phase: 'open', out: [], buzz: null, clock: null, judged: null, lockedUntil: '2026-12-26T12:00:00.500Z', ...extra });
const shown = (state: RoomSnapshot | undefined) => state!.view.stage!.quizBoard!;

describe('quiz board: the places on the shared screen', () => {
  it('keeps every board from 1 × 1 to 8 × 8 inside the screen, without squares over each other', () => {
    for (let columns = 1; columns <= 8; columns += 1) for (let rows = 1; rows <= 8; rows += 1) {
      const grid = boardGrid(columns, rows, 5); const last = grid.square(columns - 1, rows - 1);
      expect(last.x + last.width).toBeCloseTo(1376); expect(last.y + last.height).toBeCloseTo(684);
      if (columns > 1) expect(grid.square(1, 0).x).toBeGreaterThan(grid.square(0, 0).x + grid.width);
      if (rows > 1) expect(grid.square(0, 1).y).toBeGreaterThan(grid.square(0, 0).y + grid.height);
      expect(grid.number).toBeLessThanOrEqual(grid.height); expect(grid.number * 5 * .62).toBeLessThanOrEqual(grid.width);
    }
  });
  it('keeps the points and the faces of up to 60 players on one screen', () => {
    for (let count = 1; count <= 60; count += 1) {
      const row = strip(count, false); expect(row.shown * row.width + (row.shown - 1) * row.gap).toBeLessThanOrEqual(1312.01);
      const faces = facesRow(count); const each = Math.ceil(count / (count > 30 ? 2 : 1)); expect(each * faces.size + (each - 1) * faces.gap).toBeLessThanOrEqual(1312.01);
    }
  });
  it('puts who picks first when not everybody fits, then the most points', () => {
    const seat = (id: string, total: string) => ({ id, name: id, person: null, team: null, total });
    expect(stripOrder([seat('a', '100'), seat('b', '-500'), seat('c', '900')], 'b').map(entry => entry.id)).toEqual(['b', 'c', 'a']);
  });
  it('shows 0 before the first points, and nothing where the scores are secret', () => {
    const total = (state: RoomSnapshot) => seatOf(state, state.view.stage!, board(), ADA).total;
    expect(total(room(board()))).toBe('0'); expect(total(room(board(), 5, { showScores: false }))).toBeNull();
  });
});

describe('quiz board: the word that goes ahead of the room', () => {
  it('opens the buzzers at once, and holds a phone that tapped too early', () => {
    const now = shown(withPush(room(board()), push()));
    expect(now.phase).toBe('open'); expect(now.question!.text).toBe('Which animal barks?'); expect(now.mine!.lockedUntil).toBe('2026-12-26T12:00:00.500Z');
  });
  it('leaves the room alone when it is as new, when the question is another one, and once the answer is shown', () => {
    for (const [state, word] of [[room(board(), 6), push()], [room(board({ turn: 2 })), push()], [room(board({ phase: 'shown' })), push()], [room(board()), push({ stageRunId: BO })], [room(board()), null]] as const)
      expect(withPush(state, word)).toBe(state);
  });
  it('cannot carry a question or an answer', () => {
    expect(QuizBoardPushSchema.safeParse({ ...push(), answer: 'Dog' }).success).toBe(false);
    expect(QuizBoardPushSchema.safeParse({ ...push(), question: 'Which animal barks?' }).success).toBe(false);
  });
});

describe('quiz board: the host’s big button', () => {
  const step = (view: QuizBoardView, send = vi.fn()) => ({ send, step: boardStep(room(view).view.stage!, view, send) });
  it('goes from the question to the board, and is not there while somebody picks', () => {
    expect(step(board({ phase: 'board' })).step).toBeNull();
    for (const [phase, type] of [['read', 'quizBoard.open'], ['open', 'quizBoard.show'], ['shown', 'quizBoard.next']] as const) {
      const now = step(board({ phase })); now.step!.run(); expect(now.send).toHaveBeenCalledWith(type, { stageRunId: RUN, turn: 1 });
    }
    const view = board({ phase: 'answer' }); view.question!.buzz = { playerId: BO, seat: BO }; const judging = step(view); judging.step!.run();
    expect(judging.send).toHaveBeenCalledWith('quizBoard.judge', { stageRunId: RUN, turn: 1, playerId: BO, right: true });
  });
  it('is not there before the scene has started', () => {
    const stage = room(board()).view.stage!; expect(boardNow(stage)).not.toBeNull(); expect(boardNow({ ...stage, explain: { readyIds: [] } } as unknown as typeof stage)).toBeNull();
  });
  it('sends commands the server takes: the host’s name their question, not the room’s revision, and stay the host’s', () => {
    for (const type of ['open', 'show', 'next', 'back', 'more'] as const) {
      expect(namesRevision(`quizBoard.${type}`)).toBe(false); expect(PLAYER_COMMANDS).not.toContain(`quizBoard.${type}`);
      expect(GameCommandSchema.safeParse({ formatVersion: 1, commandId: RUN, sessionId: BO, type: `quizBoard.${type}`, stageRunId: RUN, turn: 1 }).success).toBe(true);
    }
    expect(namesRevision('stage.close')).toBe(true); expect(PLAYER_COMMANDS.some(namesRevision)).toBe(false);
  });
});
