import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { answer, db, fixture, hostCommand, prisma, service, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const version = async (sessionId: string) => (await prisma.roomVersion.findUnique({ where: { sessionId } }))?.version ?? null;

// The counter the database raises for every change to what the game reads of a room (migration room_versions): the
// server's memory copy of a room is only trusted while it is unchanged (AGENTS.md).
describe('a room\'s version, raised by the database', () => {
  it('goes up with every command, answer and direct write, once per statement, and not for records, audit or notices', async () => {
    const f = await fixture(3);
    const created = await version(f.sessionId); expect(created).not.toBeNull();
    const stageRunId = await start(f);
    const started = (await version(f.sessionId))!; expect(started).toBeGreaterThan(created!);
    await service.execute({ role: 'player', playerId: f.players[0]!.id }, answer(f.sessionId, stageRunId));
    const answered = (await version(f.sessionId))!; expect(answered).toBeGreaterThan(started);
    // A write the command service never made (a direct SQL one too) still counts.
    await prisma.$executeRaw`UPDATE stage_runs SET presentation = presentation WHERE id = ${stageRunId}::uuid`;
    const direct = (await version(f.sessionId))!; expect(direct).toBe(answered + 1n);
    await prisma.sessionPlayer.update({ where: { id: f.players[2]!.id }, data: { leftAt: new Date() } });
    expect(await version(f.sessionId)).toBe(direct + 1n);
    // One statement of many rows: once.
    await prisma.sessionPlayer.createMany({ data: Array.from({ length: 5 }, (_, i) => ({ sessionId: f.sessionId, displayName: `Late ${i}` })) });
    expect(await version(f.sessionId)).toBe(direct + 2n);
    // What does not change the room: the notices being sent, and another room's writes.
    await prisma.outboxEvent.updateMany({ where: { sessionId: f.sessionId }, data: { publishedAt: new Date() } });
    const other = await fixture(1); await hostCommand(other, 'session.start');
    expect(await version(f.sessionId)).toBe(direct + 2n);
    expect(await version(randomUUID())).toBeNull();
  });
});
