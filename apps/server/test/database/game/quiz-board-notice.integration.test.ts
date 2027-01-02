import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { boardViews } from '../../../src/game/quiz-board/notice.js';
import { db, fixture, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const board = (answering: 'buzz' | 'everybody') => ({ rows: [{ right: 100 }, { right: 300, wrong: 200 }], answering, categories: [
  { name: 'Animals', squares: [{ question: 'Which animal has three hearts?', answer: 'Octopus', wrong: ['Squid', 'Whale'] }, { question: 'Fastest land animal?', answer: 'Cheetah' }] },
  { name: 'Food', squares: [{ question: 'Sushi is rolled in?', answer: 'Nori' }, { question: 'Main ingredient of guacamole?', answer: 'Avocado' }] }] });
const definition = (answering: 'buzz' | 'everybody') => parseDefinition({ formatVersion: 2, title: 'Board', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [{
  key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board: board(answering) }] }] });

/** A room whose every command is checked: the views the phones had, with a board notice put in as use-room.ts does, are the views read after. */
async function checkedRoom(players: number, answering: 'buzz' | 'everybody') {
  let now = Date.now(); const clock = () => new Date(now); const service = createGameService(prisma, undefined, clock);
  const f = await fixture(players, definition(answering)); const ids = f.players.map(player => player.id);
  const full = (id: string) => readSessionView(prisma, { role: 'player', playerId: id }, f.sessionId, clock);
  const counts = { told: 0, read: 0 };
  const run = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
  const checked = async <T>(command: () => Promise<T>): Promise<T> => {
    const before = new Map(await Promise.all(ids.map(async id => [id, await full(id)] as const)));
    const result = await command();
    const [notice] = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, audience: 'PLAYER' }, orderBy: { revision: 'desc' }, take: 1 });
    if (notice?.type !== 'session.play' || (notice.payload as { part: string }).part !== 'quizBoard') { counts.read++; return result; }
    counts.told++; const payload = notice.payload as { revision: number; stageRunId: string };
    const views = (await boardViews(prisma, payload.stageRunId, ids))!;
    for (const id of ids) {
      const had = before.get(id)!; expect(payload.revision).toBe(had.revision + 1);
      expect({ ...had, revision: payload.revision, stage: { ...had.stage!, quizBoard: views.get(id) } }).toEqual(await full(id));
    }
    return result;
  };
  const host = async (type: string, extra: Record<string, unknown> = {}) => checked(async () => {
    const { revision } = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, ...(type.startsWith('quizBoard.') ? {} : { expectedRevision: revision }), type, ...(type.startsWith('session.') ? {} : { stageRunId: (await run()).id }), ...extra });
  });
  const send = (playerId: string, type: string, extra: Record<string, unknown> = {}) => checked(async () =>
    service.execute({ role: 'player', playerId }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type, stageRunId: (await run()).id, ...extra }));
  const boardOf = async (id?: string) => (await readSessionView(prisma, id ? { role: 'player', playerId: id } : f.host, f.sessionId, clock)).stage!.quizBoard!;
  return { ids, host, send, boardOf, counts, advance: (ms: number) => { now += ms; } };
}

describe('quiz board notices', () => {
  it('buzzers: a pick and every buzz go to the phones as their own board', async () => {
    const room = await checkedRoom(4, 'buzz'); await room.host('session.start');
    const { picker } = await room.boardOf();
    await room.send(picker!, 'quizBoard.pick', { after: 0, place: { category: 0, row: 0 } });
    const { turn } = await room.boardOf(); await room.host('quizBoard.open', { turn }); room.advance(1000);
    for (const id of room.ids) await room.send(id, 'quizBoard.buzz', { turn }).catch(() => undefined);
    await room.host('quizBoard.judge', { turn, playerId: (await room.boardOf()).question!.buzz!.playerId, right: false });
    expect(room.counts.told).toBeGreaterThanOrEqual(2);
  });

  it('everybody answers: every answer, the last one too, goes to the phones as their own board', async () => {
    const room = await checkedRoom(4, 'everybody'); await room.host('session.start');
    const { turn: after } = await room.boardOf(); await room.host('quizBoard.pickFor', { after, place: { category: 0, row: 0 } });
    const { turn } = await room.boardOf(); await room.host('quizBoard.open', { turn });
    const told = room.counts.told;
    for (const [index, id] of room.ids.entries()) await room.send(id, 'quizBoard.answer', { turn, answer: { choice: index % 3 } });
    expect(room.counts.told - told).toBe(4);
    expect(await room.boardOf()).toMatchObject({ phase: 'check' });
  });
});
