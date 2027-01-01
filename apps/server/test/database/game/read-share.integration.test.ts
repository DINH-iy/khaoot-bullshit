import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { readSessionView } from '../../../src/game/views.js';
import { forgetRoom } from '../../../src/game/read-share.js';
import { builtInGames } from '../../../src/game/templates.js';
import { db, fixture, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

type Actor = Parameters<typeof readSessionView>[1];

// A reader served what another screen read first (game/read-share.ts) must see exactly what it would see alone.
async function sameAlone(sessionId: string, readers: Actor[]) {
  forgetRoom(sessionId);
  const together = [];
  for (const reader of readers) together.push(await readSessionView(prisma, reader, sessionId));
  for (const [index, reader] of readers.entries()) {
    forgetRoom(sessionId);
    const alone = await readSessionView(prisma, reader, sessionId);
    const { serverTime: _a, ...was } = together[index]!; const { serverTime: _b, ...is } = alone;
    expect(was, `${reader.role} ${index} at revision ${alone.revision}`).toEqual(is);
  }
}

async function step(sessionId: string, host: Actor, type: string, extra: Record<string, unknown> = {}) {
  const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
  try { await service.execute(host, { formatVersion: 1, commandId: randomUUID(), sessionId, expectedRevision: session.revision, type, ...extra }); return true; }
  catch { return false; }
}

describe('what every screen reads alike, read once', () => {
  it.each(builtInGames.map(game => [game.key, game.definition] as const))('gives every phone and the host the view they get alone: %s', async (_key, definition) => {
    const f = await fixture(4, definition);
    const readers: Actor[] = [f.host, ...f.players.map(player => ({ role: 'player' as const, playerId: player.id })), { role: 'display', sessionId: f.sessionId }];
    await sameAlone(f.sessionId, readers);
    await step(f.sessionId, f.host, 'session.start');
    // Through the first scenes: as it opens, after one player's answer, closed, revealed; then on to the next.
    for (let scene = 0; scene < 6; scene++) {
      await sameAlone(f.sessionId, readers);
      const run = await prisma.stageRun.findFirst({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
      if (!run) break;
      const view = await readSessionView(prisma, readers[1]!, f.sessionId);
      const options = (view.stage?.input as { options?: { key: string }[] } | null | undefined)?.options;
      if (options?.length) {
        await service.execute(readers[1]!, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: run.id, value: { kind: 'choice', choiceKey: options[0]!.key } }).catch(() => undefined);
        await sameAlone(f.sessionId, readers);
      }
      // A teams scene: made as the host confirms them (what the team rounds after it read alike).
      if (view.stage?.kind === 'teams' && await step(f.sessionId, f.host, 'teams.confirm', { stageRunId: run.id })) await sameAlone(f.sessionId, readers);
      if (await step(f.sessionId, f.host, 'stage.close', { stageRunId: run.id })) await sameAlone(f.sessionId, readers);
      if (await step(f.sessionId, f.host, 'stage.reveal', { stageRunId: run.id })) await sameAlone(f.sessionId, readers);
      if (!await step(f.sessionId, f.host, 'stage.advance', { stageRunId: run.id })) break;
    }
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId } })).toBeGreaterThan(1);
  }, 120_000);

  it('never answers from before a new revision, and forgets a room when asked', async () => {
    const f = await fixture(2);
    const reader = { role: 'player' as const, playerId: f.players[0]!.id };
    const before = await readSessionView(prisma, reader, f.sessionId);
    await step(f.sessionId, f.host, 'session.start');
    const after = await readSessionView(prisma, reader, f.sessionId);
    expect(after.revision).toBeGreaterThan(before.revision);
    expect(after.stage).not.toBeNull();
  });
});
