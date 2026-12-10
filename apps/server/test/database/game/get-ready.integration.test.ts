import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// "Get ready" (redesign step 4.4, board MPhone_ready): a countdown before every answer round; answers wait for it and
// the round's own time starts after it.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const actor = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, stageRunId: string) => service.execute(actor(f, 0), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey: 'a' } });
const quiz = (extra: object = {}, stage: object = {}) => parseDefinition({ formatVersion: 1, title: 'Ready', startNodeKey: 'q', edges: [], ...extra, nodes: [{ key: 'q', stages: [{
  key: 'main', kind: 'collect', prompt: 'Which?', durationMs: 10_000, input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' }, ...stage }] }] });

describe('Get ready', () => {
  it('counts down before an answer round, refuses answers until it ends and adds it to the round time', async () => {
    const f = await fixture(1, quiz({ getReadySeconds: 3 }));
    const before = Date.now(); const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    const view = await readSessionView(prisma, actor(f, 0), f.sessionId);
    const until = Date.parse(view.stage!.countdownUntil!);
    expect(until - before).toBeGreaterThanOrEqual(2_900); expect(until - before).toBeLessThan(4_000);
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } });
    expect(run.deadlineAt!.getTime() - until).toBeGreaterThanOrEqual(9_900);
    await expect(submit(f, stage)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    // Once the count is over, answers are taken.
    await prisma.stageRun.update({ where: { id: stage }, data: { presentation: { ...(run.presentation as object), drawingStartsAt: new Date(Date.now() - 1).toISOString() } } });
    await submit(f, stage);
  });

  it('a scene can set its own countdown, and a game without one starts at once', async () => {
    const own = await fixture(1, quiz({ getReadySeconds: 3 }, { countdownSeconds: 0 }));
    await hostCommand(own, 'session.start');
    expect((await readSessionView(prisma, actor(own, 0), own.sessionId)).stage!.countdownUntil).toBeUndefined();
    const plain = await fixture(1, quiz());
    const stage = (await hostCommand(plain, 'session.start')).stageRunId!;
    expect((await readSessionView(prisma, actor(plain, 0), plain.sessionId)).stage!.countdownUntil).toBeUndefined();
    await submit(plain, stage);
  });

  it('rejects a countdown longer than ten seconds', () => {
    expect(() => quiz({ getReadySeconds: 11 })).toThrow();
  });
});
