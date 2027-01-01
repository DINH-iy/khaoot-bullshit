import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma } from '../game-fixture.js';

// “Your best ever” (step 5.1): each person's best result per minigame, kept from live rooms only.
afterAll(async () => { await db.close(); });
const rounds = (game: string, count: number) => parseDefinition({ formatVersion: 2, title: 'Bests', startNodeKey: 'n0',
  edges: Array.from({ length: count - 1 }, (_, i) => ({ key: `e${i}`, from: `n${i}`, to: `n${i + 1}` })),
  nodes: Array.from({ length: count }, (_, i) => ({ key: `n${i}`, stages: [{ key: 'main', kind: 'minigame', prompt: game, durationMs: 600_000, game, ready: false }] })) });

async function room(game: string, count: number, mode: 'LIVE' | 'REHEARSAL') {
  const f = await fixture(2, rounds(game, count));
  await prisma.gameSession.update({ where: { id: f.sessionId }, data: { mode } });
  const name = `Best ${randomUUID().slice(0, 8)}`;
  const person = await prisma.person.create({ data: { name, nameKey: name.toLowerCase(), linkHash: randomUUID().replaceAll('-', '').padEnd(64, '1') } });
  await prisma.sessionPlayer.update({ where: { id: f.players[0]!.id }, data: { personId: person.id } });
  const as = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  // Results as the server records them (a tap race counts the taps itself; a reaction checks the network).
  const play = (index: number, stageRunId: string, value: number) => prisma.submission.create({ data: { id: randomUUID(), sessionId: f.sessionId, stageRunId,
    actorKey: `player:${f.players[index]!.id}`, playerId: f.players[index]!.id, slotKey: 'answer', value: { kind: 'minigame', value } } });
  const finish = async (stageRunId: string) => { await hostCommand(f, 'stage.close', { stageRunId }); await hostCommand(f, 'stage.reveal', { stageRunId }); };
  return { f, person, as, play, finish, best: () => prisma.minigameBest.findUnique({ where: { personId_game: { personId: person.id, game } } }) };
}

describe('a person’s best ever per minigame', () => {
  it('keeps the best of every live round (higher is better in a tap race) and shows it only after the reveal', async () => {
    const r = await room('tap-race', 3, 'LIVE');
    let stageRunId = (await hostCommand(r.f, 'session.start')).stageRunId!;
    await r.play(0, stageRunId, 120); await r.play(1, stageRunId, 200);
    expect((await readSessionView(prisma, r.as(0), r.f.sessionId)).ownBest).toBeUndefined();
    await r.finish(stageRunId);
    expect(await r.best()).toMatchObject({ value: 120 });
    expect((await readSessionView(prisma, r.as(0), r.f.sessionId)).ownBest).toBe(120);
    // A guest has no best.
    expect((await readSessionView(prisma, r.as(1), r.f.sessionId)).ownBest).toBeUndefined();
    stageRunId = (await hostCommand(r.f, 'stage.advance', { stageRunId })).stageRunId!;
    await r.play(0, stageRunId, 151); await r.finish(stageRunId);
    expect(await r.best()).toMatchObject({ value: 151 });
    stageRunId = (await hostCommand(r.f, 'stage.advance', { stageRunId })).stageRunId!;
    await r.play(0, stageRunId, 98); await r.finish(stageRunId);
    // A worse result keeps the best.
    expect(await r.best()).toMatchObject({ value: 151 });
    expect((await readSessionView(prisma, r.as(0), r.f.sessionId)).ownBest).toBe(151);
  });

  it('keeps the bests of everyone signed in from one round at once, each only when better', async () => {
    const r = await room('tap-race', 1, 'LIVE');
    const name = `Other ${randomUUID().slice(0, 8)}`;
    const other = await prisma.person.create({ data: { name, nameKey: name.toLowerCase(), linkHash: randomUUID().replaceAll('-', '').padEnd(64, '2') } });
    await prisma.sessionPlayer.update({ where: { id: r.f.players[1]!.id }, data: { personId: other.id } });
    await prisma.minigameBest.create({ data: { personId: other.id, game: 'tap-race', bestKey: -300, value: 300, achievedAt: new Date(0) } });
    const stageRunId = (await hostCommand(r.f, 'session.start')).stageRunId!;
    await r.play(0, stageRunId, 120); await r.play(1, stageRunId, 200); await r.finish(stageRunId);
    expect(await r.best()).toMatchObject({ value: 120, bestKey: -120 });
    expect(await prisma.minigameBest.findUnique({ where: { personId_game: { personId: other.id, game: 'tap-race' } } })).toMatchObject({ value: 300, achievedAt: new Date(0) });
  });

  it('lower is better in a reaction duel', async () => {
    const r = await room('reaction', 2, 'LIVE');
    let stageRunId = (await hostCommand(r.f, 'session.start')).stageRunId!;
    await r.play(0, stageRunId, 300);
    await r.finish(stageRunId);
    expect(await r.best()).toMatchObject({ value: 300 });
    stageRunId = (await hostCommand(r.f, 'stage.advance', { stageRunId })).stageRunId!;
    await r.play(0, stageRunId, 250);
    await r.finish(stageRunId);
    expect(await r.best()).toMatchObject({ value: 250 });
  });

  it('never counts a rehearsal', async () => {
    const r = await room('tap-race', 1, 'REHEARSAL');
    const stageRunId = (await hostCommand(r.f, 'session.start')).stageRunId!;
    await r.play(0, stageRunId, 500); await r.finish(stageRunId);
    expect(await r.best()).toBeNull();
    expect((await readSessionView(prisma, r.as(0), r.f.sessionId)).ownBest).toBeUndefined();
  });
});
