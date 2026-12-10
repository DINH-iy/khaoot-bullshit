import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { UNDO_SECONDS } from '@party/contracts';
import { createDatabase } from '../../../src/database/client.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { readUndoOffer, UNDO_GRACE_MS } from '../../../src/game/undo.js';
import { db, fixture, hostCommand, prisma, service, testConnection } from '../game-fixture.js';

// Undo of the host's Close answers, Reveal and Next (canvas page 16), through the real command service and ledger.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;

const places = { kind: 'list', pointsMilli: ['10000', '5000'] };
// Two quiz questions in a row: points for a right answer as it comes in, and places paid at the reveal.
const quiz = parseDefinition({ formatVersion: 1, title: 'Undo', startNodeKey: 'q1', edges: [{ key: 'q1-q2', from: 'q1', to: 'q2' }], nodes: [
  { key: 'q1', stages: [{ key: 'main', kind: 'collect', prompt: 'Capital of Australia?', durationMs: 60_000,
    input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000', places } }] },
  { key: 'q2', stages: [{ key: 'main', kind: 'collect', prompt: 'Capital of Canada?', durationMs: null,
    input: { kind: 'choice', options: [{ key: 'ottawa', label: 'Ottawa' }, { key: 'toronto', label: 'Toronto' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'ottawa', awardMilli: '1000' } }] }] });

const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, choiceKey = 'canberra') =>
  service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey } });
const revision = async (f: World) => (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
const undoCommand = async (f: World, stepCommandId: string, commandId = randomUUID()) =>
  ({ formatVersion: 1, commandId, sessionId: f.sessionId, type: 'stage.undo', expectedRevision: await revision(f), stepCommandId });
/** A host step with its own command id, so the test can undo it. */
async function step(f: World, type: string, stageRunId: string, run = service) {
  const commandId = randomUUID();
  const receipt = await run.execute(f.host, { formatVersion: 1, commandId, sessionId: f.sessionId, expectedRevision: await revision(f), type, stageRunId });
  return { commandId, receipt };
}
/** Every player's total over the whole ledger, and over what the room may see (revealed stages and corrections). */
async function totals(f: World) {
  const rows = await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } });
  return f.players.map(p => (rows.find(row => row.recipientPlayerId === p.id)?._sum.amountMilli ?? 0n).toString());
}
async function shown(f: World) {
  const view = await readSessionView(prisma, f.host, f.sessionId);
  return f.players.map(p => view.standings.find(row => row.playerId === p.id)?.amountMilli ?? '0');
}
/** Three right answers in order (players 3, 1, 4) and one wrong one (player 2). */
async function answered(f: World) {
  const stage = (await hostCommand(f, 'session.start')).stageRunId!;
  await submit(f, 1, stage, 'sydney'); await submit(f, 2, stage); await submit(f, 0, stage); await submit(f, 3, stage);
  return stage;
}

describe('undo of the host’s steps', () => {
  it('Close answers: the round opens again with the time it had left, for every phone, and answers count again', async () => {
    const f = await fixture(2, quiz);
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    const before = await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } });
    const close = await step(f, 'stage.close', stage);
    expect(await readUndoOffer(prisma, f.sessionId)).toMatchObject({ commandId: close.commandId, step: 'close' });
    const undo = await undoCommand(f, close.commandId);
    const receipt = await service.execute(f.host, undo);
    const after = await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } });
    expect(after).toMatchObject({ status: 'ACTIVE', closedAt: null, revealedAt: null });
    // About the minute it had (less the moments the test took), never more.
    const left = after.deadlineAt!.getTime() - Date.now();
    expect(left).toBeGreaterThan(55_000); expect(after.deadlineAt!.getTime()).toBeLessThanOrEqual(before.deadlineAt!.getTime() + 5_000);
    // A phone sees the open round, and can answer it.
    const phone = await readSessionView(prisma, player(f, 0), f.sessionId);
    expect(phone.stage).toMatchObject({ id: stage, status: 'ACTIVE' });
    await expect(submit(f, 0, stage)).resolves.toMatchObject({ stageRunId: stage });
    // The same Undo again changes nothing and answers with its first receipt.
    const at = await revision(f);
    expect(await service.execute(f.host, undo)).toEqual(receipt);
    expect(await revision(f)).toBe(at);
    expect(await prisma.gameCommand.count({ where: { sessionId: f.sessionId, type: 'stage.undo' } })).toBe(1);
    // Nothing left to undo: the offer is gone and a new Undo of the same step is refused.
    expect(await readUndoOffer(prisma, f.sessionId)).toBeNull();
    await expect(service.execute(f.host, await undoCommand(f, close.commandId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('Reveal: the points it paid are taken back with new entries, and a second Reveal pays the same again', async () => {
    const f = await fixture(4, quiz);
    const stage = await answered(f);
    await step(f, 'stage.close', stage);
    expect(await totals(f)).toEqual(['1000', '0', '1000', '1000']);
    const reveal = await step(f, 'stage.reveal', stage);
    expect(await totals(f)).toEqual(['6000', '0', '11000', '1000']);
    expect(await shown(f)).toEqual(['6000', '0', '11000', '1000']);
    const paid = await prisma.scoreEntry.findMany({ where: { sessionId: f.sessionId, kind: 'AWARD' } });
    await service.execute(f.host, await undoCommand(f, reveal.commandId));
    expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } })).toMatchObject({ status: 'CLOSED', revealedAt: null });
    expect(await totals(f)).toEqual(['1000', '0', '1000', '1000']);
    // History: every earlier entry is still there, unchanged; each place award has one reversal of its own.
    expect(await prisma.scoreEntry.findMany({ where: { id: { in: paid.map(entry => entry.id) } } })).toEqual(expect.arrayContaining(paid));
    const reversals = await prisma.scoreEntry.findMany({ where: { sessionId: f.sessionId, kind: 'REVERSAL' } });
    expect(reversals).toHaveLength(2);
    for (const entry of reversals) {
      const original = paid.find(row => row.id === entry.reversesEntryId)!;
      expect(entry).toMatchObject({ amountMilli: -original.amountMilli, recipientPlayerId: original.recipientPlayerId, stageRunId: stage });
    }
    // Revealed again: the same places, paid under new keys.
    await step(f, 'stage.reveal', stage);
    expect(await totals(f)).toEqual(['6000', '0', '11000', '1000']);
    expect(await shown(f)).toEqual(['6000', '0', '11000', '1000']);
  });

  it('Next: the scene it opened goes again, the scene before is as it was, and its points are taken back', async () => {
    const f = await fixture(4, quiz);
    const stage = await answered(f);
    await step(f, 'stage.close', stage);
    // Next without a Reveal first: Next reveals the round (and pays its places) as it moves on.
    const next = await step(f, 'stage.advance', stage);
    const opened = next.receipt.stageRunId!;
    expect(await totals(f)).toEqual(['6000', '0', '11000', '1000']);
    expect(await readUndoOffer(prisma, f.sessionId)).toMatchObject({ commandId: next.commandId, step: 'next' });
    await service.execute(f.host, await undoCommand(f, next.commandId));
    expect(await prisma.stageRun.count({ where: { id: opened } })).toBe(0);
    expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } })).toMatchObject({ status: 'CLOSED', revealedAt: null });
    expect(await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).toMatchObject({ status: 'RUNNING', currentNodeKey: 'q1' });
    expect(await totals(f)).toEqual(['1000', '0', '1000', '1000']);
    // Phones and the shared screen are back on the first question.
    for (const actor of [player(f, 0), { role: 'display' as const, sessionId: f.sessionId }]) {
      expect((await readSessionView(prisma, actor, f.sessionId)).stage).toMatchObject({ id: stage, status: 'CLOSED', revealed: false });
    }
    // Next again opens the next scene in the same place and pays the places once.
    const again = await step(f, 'stage.advance', stage);
    expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: again.receipt.stageRunId! } })).toMatchObject({ number: 2, nodeKey: 'q2' });
    expect(await totals(f)).toEqual(['6000', '0', '11000', '1000']);
  });

  it('refuses anyone but the host’s own screen', async () => {
    const f = await fixture(2, quiz);
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    const close = await step(f, 'stage.close', stage);
    const undo = await undoCommand(f, close.commandId);
    await expect(service.execute(player(f, 0), undo)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute({ role: 'display', sessionId: f.sessionId }, undo)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    // Another host's account, and the phone holding the host's controls.
    const stranger = await prisma.creator.create({ data: { issuer: 'https://identity.example/', subject: randomUUID() } });
    await expect(service.execute({ role: 'host', creatorId: stranger.id }, undo)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute({ role: 'host', creatorId: f.creator.id, actingPlayerId: f.players[0]!.id }, undo)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } })).toMatchObject({ status: 'CLOSED' });
    // The host still can.
    await expect(service.execute(f.host, undo)).resolves.toMatchObject({ type: 'stage.undo' });
  });

  it('refuses once the window is over, or once anything else happened in the room', async () => {
    const f = await fixture(2, quiz);
    let now = Date.now(); const clock = () => new Date(now);
    const timed = createGameService(prisma, undefined, clock);
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    // Too late: the toast's seconds and the grace for a slow connection have passed.
    const close = await step(f, 'stage.close', stage, timed);
    now += UNDO_SECONDS * 1000 + UNDO_GRACE_MS + 1;
    expect(await readUndoOffer(prisma, f.sessionId, new Date(now))).toBeNull();
    await expect(timed.execute(f.host, await undoCommand(f, close.commandId))).rejects.toMatchObject({ code: 'TOO_LATE' });
    // After another step: the Reveal is the latest step now, so Close answers cannot be undone.
    await step(f, 'stage.reveal', stage, timed);
    await expect(timed.execute(f.host, await undoCommand(f, close.commandId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    // After Next, once a player answered the new question.
    const next = await step(f, 'stage.advance', stage, timed);
    await submit(f, 0, next.receipt.stageRunId!, 'ottawa');
    await expect(timed.execute(f.host, await undoCommand(f, next.commandId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await readUndoOffer(prisma, f.sessionId, new Date(now))).toBeNull();
    // An unknown step, or a step that is not one of the three.
    await expect(timed.execute(f.host, await undoCommand(f, randomUUID()))).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('still undoes after a server restart: what to put back is in the database, not in the process', async () => {
    const f = await fixture(4, quiz);
    const stage = await answered(f);
    await step(f, 'stage.close', stage);
    const reveal = await step(f, 'stage.reveal', stage);
    // A new process: its own database pool and command service, nothing carried over in memory.
    const restarted = createDatabase(testConnection, 2);
    try {
      const fresh = createGameService(restarted.client);
      expect(await readUndoOffer(restarted.client, f.sessionId)).toMatchObject({ commandId: reveal.commandId, step: 'reveal' });
      const undo = await undoCommand(f, reveal.commandId);
      const receipt = await fresh.execute(f.host, undo);
      // The phone that sent it before the restart repeats it: the first receipt, nothing twice.
      expect(await fresh.execute(f.host, undo)).toEqual(receipt);
      expect(await totals(f)).toEqual(['1000', '0', '1000', '1000']);
      expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: stage } })).toMatchObject({ revealedAt: null });
    } finally { await restarted.close(); }
  });

  it('offers no undo for steps that set up more than their scene (a timed-out round, the end of the game)', async () => {
    const f = await fixture(2, quiz);
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    await step(f, 'stage.close', stage);
    await step(f, 'stage.reveal', stage);
    const toLast = await step(f, 'stage.advance', stage);
    await step(f, 'stage.close', toLast.receipt.stageRunId!);
    // Next on the last scene ends the game (and pays chips): that cannot be undone.
    const end = await step(f, 'stage.advance', toLast.receipt.stageRunId!);
    expect(await readUndoOffer(prisma, f.sessionId)).toBeNull();
    await expect(service.execute(f.host, await undoCommand(f, end.commandId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});
