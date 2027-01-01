import { createHash, randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { answer, db, fixture, prisma, service, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

// A player's command is checked in the same read as the room and its round (game/command-read.ts): the sign-in must be
// this player's own, not revoked, not expired, and the player must still be in the room.
describe('a player\'s sign-in checked with the room in one read', () => {
  it('takes a valid sign-in and refuses a wrong, expired, revoked or someone else\'s one, or a player who left', async () => {
    const f = await fixture(3); const stageRunId = await start(f);
    const credential = async (playerIndex: number, extra: { expiresAt?: Date; revokedAt?: Date } = {}) => {
      const token = randomUUID(); const tokenHash = createHash('sha256').update(token).digest('hex');
      const row = await prisma.playerCredential.create({ data: { sessionId: f.sessionId, playerId: f.players[playerIndex]!.id, tokenHash, expiresAt: extra.expiresAt ?? new Date(Date.now() + 3600_000), createdAt: new Date(Date.now() - 10_000), ...(extra.revokedAt ? { revokedAt: extra.revokedAt } : {}) } });
      return { kind: 'player' as const, id: row.id, tokenHash };
    };
    const as = (playerIndex: number, credentialProof: Awaited<ReturnType<typeof credential>>) => ({ role: 'player' as const, playerId: f.players[playerIndex]!.id, credentialProof });

    const mine = await credential(0);
    await expect(service.execute(as(0, { ...mine, tokenHash: 'f'.repeat(64) }), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute(as(0, await credential(0, { expiresAt: new Date(Date.now() - 1000) })), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute(as(0, await credential(0, { revokedAt: new Date() })), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    // Another player's sign-in never answers for this one.
    await expect(service.execute(as(0, await credential(1)), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(0);
    await service.execute(as(0, mine), answer(f.sessionId, stageRunId));
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(1);

    // A player who left is refused, with a valid sign-in too.
    const gone = await credential(2);
    await prisma.sessionPlayer.update({ where: { id: f.players[2]!.id }, data: { leftAt: new Date() } });
    await expect(service.execute(as(2, gone), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute({ role: 'player', playerId: f.players[2]!.id }, answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    // A room that does not exist.
    await expect(service.execute(as(0, mine), answer(randomUUID(), stageRunId))).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
