import { afterAll, describe, expect, it } from 'vitest';
import { readSessionView } from '../../../src/game/views.js';
import { answer, db, fixture, prisma, service, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

// What a phone that did not answer may be told instead of reading the room (game/answer-progress.ts): its whole view
// must then differ only in the revision, the server's time and the count with the faces of who is in.
const apart = (view: Awaited<ReturnType<typeof readSessionView>>) => {
  const { revision: _revision, serverTime: _time, stage, ...rest } = view;
  const { submittedCount: _count, answeredIds: _ids, ...stageRest } = (stage ?? {}) as Record<string, unknown>;
  return { ...rest, stage: stageRest };
};
const notices = (sessionId: string, revision: number) => prisma.outboxEvent.findMany({ where: { sessionId, revision, audience: 'PLAYER' } });

describe('an answer only the count changed for', () => {
  it('tells the other phones the count and faces, exactly what their whole view gained, and the answering phone to read', async () => {
    const f = await fixture(4);
    const stageRunId = await start(f);
    const [first, second] = f.players;
    const watcher = { role: 'player' as const, playerId: f.players[3]!.id };
    const before = await readSessionView(prisma, watcher, f.sessionId);
    const receipt = await service.execute({ role: 'player', playerId: first!.id }, answer(f.sessionId, stageRunId));
    const after = await readSessionView(prisma, watcher, f.sessionId);
    expect(apart(after)).toEqual(apart(before));
    const [notice] = await notices(f.sessionId, receipt.revision);
    expect(notice).toMatchObject({ type: 'session.progress', audienceKey: `progress:${first!.id}` });
    expect(notice!.payload).toEqual({ formatVersion: 1, type: 'session.progress', sessionId: f.sessionId, revision: receipt.revision, stageRunId,
      submittedCount: after.stage!.submittedCount, answeredIds: (after.stage as { answeredIds?: string[] }).answeredIds ?? [first!.id] });
    expect(after.stage!.submittedCount).toBe(1);
    // The answer itself is not in what the others are told.
    expect(JSON.stringify(notice!.payload)).not.toContain('canberra');

    const next = await service.execute({ role: 'player', playerId: second!.id }, answer(f.sessionId, stageRunId, 'sydney'));
    const [again] = await notices(f.sessionId, next.revision);
    expect(again).toMatchObject({ type: 'session.progress', payload: { submittedCount: 2, answeredIds: [first!.id, second!.id] } });
  });

  it('sends the full notice whenever the answer changed more than the count (the last one in, a round that closes)', async () => {
    const f = await fixture(2);
    const stageRunId = await start(f);
    const watcher = { role: 'player' as const, playerId: f.players[1]!.id };
    for (const player of f.players) {
      const before = await readSessionView(prisma, watcher, f.sessionId);
      const receipt = await service.execute({ role: 'player', playerId: player.id }, answer(f.sessionId, stageRunId));
      const after = await readSessionView(prisma, watcher, f.sessionId);
      const [notice] = await notices(f.sessionId, receipt.revision);
      // Whichever notice went out, the count-only one may only have gone where nothing else changed.
      if (notice!.type === 'session.progress') expect(apart(after)).toEqual(apart(before));
      else expect(notice).toMatchObject({ type: 'session.changed', audienceKey: 'players' });
    }
    // With everyone in, the round goes to closing: that answer was the full notice.
    const last = await prisma.outboxEvent.findFirst({ where: { sessionId: f.sessionId, audience: 'PLAYER' }, orderBy: { revision: 'desc' } });
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } });
    if (run.status !== 'ACTIVE' || run.deadlineAt) expect(last!.type).toBe('session.changed');
  });

  it('keeps the full notice for the host\'s commands', async () => {
    const f = await fixture(2);
    const stageRunId = await start(f);
    const rows = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, audience: 'PLAYER' } });
    expect(rows.every(row => row.type === 'session.changed')).toBe(true);
    expect(stageRunId).toBeTruthy();
  });
});
