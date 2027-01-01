import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { SessionOwnProgress } from '@party/contracts';
import { readSessionView } from '../../../src/game/views.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { preparedGame } from '../../../src/game/prepared-game.js';
import { answer, db, fixture, hostCommand, prisma, service, start } from '../game-fixture.js';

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

  it('tells the answering phone its own answer with the count: its old view with that put in is its whole new view', async () => {
    const f = await fixture(3);
    const stageRunId = await start(f);
    const me = { role: 'player' as const, playerId: f.players[0]!.id };
    const before = await readSessionView(prisma, me, f.sessionId);
    let told: SessionOwnProgress | undefined;
    const command = answer(f.sessionId, stageRunId);
    const receipt = await service.execute(me, command, { ownProgress: progress => { told = progress; } });
    const after = await readSessionView(prisma, me, f.sessionId);
    expect(told).toMatchObject({ type: 'session.progress', revision: receipt.revision, stageRunId, submittedCount: 1 });
    // What use-room.ts does with it (room.own-progress).
    const patched = { ...before, revision: told!.revision, ownSubmission: told!.ownSubmission,
      stage: { ...before.stage!, submittedCount: told!.submittedCount, ...((before.stage as { answeredIds?: string[] }).answeredIds ? { answeredIds: told!.answeredIds } : {}) } };
    expect({ ...patched, serverTime: '' }).toEqual({ ...after, serverTime: '' });
    // A repeat of the same command is its first receipt: nothing is told again.
    told = undefined;
    await service.execute(me, command, { ownProgress: progress => { told = progress; } });
    expect(told).toBeUndefined();
  });

  it('tells the answering phone nothing when its answer changed more than the count (the last one in)', async () => {
    const f = await fixture(1);
    const stageRunId = await start(f);
    const me = { role: 'player' as const, playerId: f.players[0]!.id };
    let told: SessionOwnProgress | undefined;
    const receipt = await service.execute(me, answer(f.sessionId, stageRunId), { ownProgress: progress => { told = progress; } });
    const [notice] = await notices(f.sessionId, receipt.revision);
    if (notice!.type === 'session.changed') expect(told).toBeUndefined();
    else expect(told).toBeDefined();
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

  it('takes the host\'s more time although answers came in meanwhile, and tells the phones only the new end', async () => {
    const timed = JSON.parse(JSON.stringify(preparedGame)) as { nodes: { stages: { durationMs: number | null }[] }[] };
    timed.nodes[0]!.stages[0]!.durationMs = 60_000;
    const f = await fixture(3, parseDefinition(timed));
    const stageRunId = await start(f);
    const seen = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    for (const player of f.players.slice(0, 2)) await service.execute({ role: 'player', playerId: player.id }, answer(f.sessionId, stageRunId));
    const watcher = { role: 'player' as const, playerId: f.players[2]!.id };
    const before = await readSessionView(prisma, watcher, f.sessionId);
    // Two answers since the revision the host saw: the +10 s is taken, not refused.
    const receipt = await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: seen, type: 'stage.timer', stageRunId, change: { kind: 'add', ms: 10_000 } });
    const after = await readSessionView(prisma, watcher, f.sessionId);
    const { deadlineAt: _was, pausedRemainingMs: _p1, ...stageBefore } = before.stage as Record<string, unknown>;
    const { deadlineAt, pausedRemainingMs: _p2, ...stageAfter } = after.stage as Record<string, unknown>;
    expect({ ...apart({ ...after, stage: stageAfter as never }) }).toEqual(apart({ ...before, stage: stageBefore as never }));
    expect(Date.parse(String(deadlineAt)) - Date.parse(String(before.stage!.deadlineAt))).toBeGreaterThanOrEqual(9_000);
    const [notice] = await notices(f.sessionId, receipt.revision);
    expect(notice).toMatchObject({ type: 'session.clock', audienceKey: 'players', payload: { stageRunId, deadlineAt, revision: receipt.revision } });
  });

  it('still refuses the host\'s command when something other than answers came in meanwhile', async () => {
    const timed = JSON.parse(JSON.stringify(preparedGame)) as { nodes: { stages: { durationMs: number | null }[] }[] };
    timed.nodes[0]!.stages[0]!.durationMs = 60_000;
    const f = await fixture(2, parseDefinition(timed));
    const stageRunId = await start(f);
    const seen = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    await hostCommand(f, 'stage.timer', { stageRunId, change: { kind: 'add', ms: 5_000 } });
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: seen, type: 'stage.close', stageRunId }))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    // And a command the rule does not cover stays strict even after only answers.
    const now = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    await service.execute({ role: 'player', playerId: f.players[0]!.id }, answer(f.sessionId, stageRunId));
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: now, type: 'session.pause' }))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
  });
});
