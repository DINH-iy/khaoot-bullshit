import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// Showing off what players made (page 41): captions, a video's length, the vote's winner first, and the shared screen
// skipping a video that will not play.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const actor = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const view = (f: World, index: number) => readSessionView(prisma, actor(f, index), f.sessionId);
const hostView = (f: World) => readSessionView(prisma, f.host, f.sessionId);
const send = (f: World, index: number, command: Record<string, unknown>) => service.execute(actor(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, ...command });
/** What the server runs for the shared screen's report (network.ts): the room's own host, without a credential. */
const screenReport = (f: World, stageRunId: string, cardId: string) => service.execute({ role: 'host', creatorId: f.creator.id },
  { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.cardFailed', stageRunId, cardId });
const file = (f: World, index: number, stageRunId: string, kind: 'IMAGE' | 'VIDEO' | 'DRAWING') => prisma.asset.create({ data: { sessionId: f.sessionId, playerId: f.players[index]!.id, stageRunId, kind, purpose: 'ANSWER',
  contentType: kind === 'VIDEO' ? 'video/mp4' : kind === 'IMAGE' ? 'image/jpeg' : 'application/json', byteSize: 20, sha256: '0'.repeat(64) } });

const uploads = parseDefinition({ formatVersion: 1, title: 'Selfies', startNodeKey: 'show', edges: [],
  nodes: [{ key: 'show', stages: [{ key: 'selfie', kind: 'collect', prompt: 'Your best selfie', durationMs: null, input: { kind: 'media', accept: ['image', 'video'] }, scoring: { kind: 'none' }, resultCards: 'manual' }] }] });

describe('captions and video lengths', () => {
  it('keeps a caption with the sent file until the reveal, and shows it with its length to everyone after', async () => {
    const f = await fixture(3, uploads); const round = (await hostCommand(f, 'session.start')).stageRunId!;
    const picture = await file(f, 0, round, 'IMAGE'); const video = await file(f, 1, round, 'VIDEO');
    // Nothing sent yet: nothing to caption.
    await expect(send(f, 0, { type: 'submission.caption', stageRunId: round, caption: 'Me' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await send(f, 0, { type: 'submission.submit', stageRunId: round, value: { kind: 'media', assetId: picture.id } });
    await send(f, 1, { type: 'submission.submit', stageRunId: round, value: { kind: 'media', assetId: video.id, durationMs: 12_000 } });
    await send(f, 0, { type: 'submission.caption', stageRunId: round, caption: '  Me and the snowman  ' });
    // Too long, or empty, is refused by the command itself.
    await expect(send(f, 0, { type: 'submission.caption', stageRunId: round, caption: 'x'.repeat(81) })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    expect((await view(f, 0)).ownSubmission!.value).toEqual({ kind: 'media', assetId: picture.id, caption: 'Me and the snowman' });
    // Replacing the picture keeps the caption; the caption can be taken away again.
    const second = await file(f, 0, round, 'IMAGE');
    await send(f, 0, { type: 'submission.submit', stageRunId: round, value: { kind: 'media', assetId: second.id } });
    expect((await view(f, 0)).ownSubmission!.value).toEqual({ kind: 'media', assetId: second.id, caption: 'Me and the snowman' });
    await send(f, 1, { type: 'submission.caption', stageRunId: round, caption: 'Reindeer, take 4' });
    await send(f, 1, { type: 'submission.caption', stageRunId: round, caption: null });
    // No one else sees a caption before the reveal.
    expect(JSON.stringify(await view(f, 2))).not.toContain('snowman');
    await hostCommand(f, 'stage.close', { stageRunId: round }); await hostCommand(f, 'stage.reveal', { stageRunId: round });
    const entries = ((await view(f, 2)).stage!.reveal!.answer as { entries: unknown[] }).entries;
    expect(entries).toEqual([
      { playerId: f.players[1]!.id, assetId: video.id, mediaKind: 'video', durationMs: 12_000 },
      { playerId: f.players[0]!.id, assetId: second.id, mediaKind: 'image', caption: 'Me and the snowman' },
    ]);
    // Once shown, a caption no longer changes.
    await expect(send(f, 0, { type: 'submission.caption', stageRunId: round, caption: 'Too late' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

describe('a video the shared screen cannot play', () => {
  async function shown() {
    const f = await fixture(3, uploads); const round = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const index of [0, 1, 2]) {
      const asset = await file(f, index, round, index === 1 ? 'VIDEO' : 'IMAGE');
      await send(f, index, { type: 'submission.submit', stageRunId: round, value: { kind: 'media', assetId: asset.id } });
    }
    await hostCommand(f, 'stage.close', { stageRunId: round }); await hostCommand(f, 'stage.reveal', { stageRunId: round });
    const cards = ((await hostView(f)).stage!.reveal!.answer as { entries: { assetId: string }[] }).entries.map(entry => entry.assetId);
    return { f, round, cards };
  }

  it('skips the card on show for the room and goes on to the next; the host can bring it back', async () => {
    const { f, round, cards } = await shown();
    await hostCommand(f, 'stage.nextResult', { stageRunId: round, index: 1 });
    await screenReport(f, round, cards[1]!);
    const host = (await hostView(f)).stage!;
    expect(host.resultMarks).toMatchObject({ skipped: [cards[1]] });
    expect(host.resultCards!.index).toBe(2);
    const room = (await view(f, 0)).stage!;
    expect((room.reveal!.answer as { entries: { assetId: string }[] }).entries.map(entry => entry.assetId)).toEqual([cards[0], cards[2]]);
    expect(room.resultCards!.index).toBe(1);
    await hostCommand(f, 'stage.resultCard', { stageRunId: round, cardId: cards[1], skipped: false });
    // No marks left: the view carries none (as before any mark).
    expect((await hostView(f)).stage!.resultMarks).toBeUndefined();
  });

  it('does nothing for a card that is not on show, a second report, or anyone but the room itself', async () => {
    const { f, round, cards } = await shown();
    // A late report, after the host already moved on.
    await expect(screenReport(f, round, cards[1]!)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await screenReport(f, round, cards[0]!);
    await expect(screenReport(f, round, cards[0]!)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(send(f, 0, { type: 'stage.cardFailed', stageRunId: round, cardId: cards[1] })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(hostCommand(f, 'stage.cardFailed', { stageRunId: round, cardId: cards[1] })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
  });

  it('is refused in a show that moves on by itself', async () => {
    const timed = parseDefinition({ ...uploads, nodes: [{ key: 'show', stages: [{ ...uploads.nodes[0]!.stages[0]!, resultCards: 5 }] }] });
    const f = await fixture(2, timed); const round = (await hostCommand(f, 'session.start')).stageRunId!;
    const asset = await file(f, 0, round, 'VIDEO');
    await send(f, 0, { type: 'submission.submit', stageRunId: round, value: { kind: 'media', assetId: asset.id } });
    await hostCommand(f, 'stage.close', { stageRunId: round }); await hostCommand(f, 'stage.reveal', { stageRunId: round });
    await expect(screenReport(f, round, asset.id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

describe('the vote\'s winner', () => {
  const drawingVote = parseDefinition({ formatVersion: 1, title: 'Draw', startNodeKey: 'draw', edges: [],
    nodes: [{ key: 'draw', stages: [{ key: 'pic', kind: 'collect', prompt: 'Draw your boss', durationMs: null, input: { kind: 'drawing', maxStrokes: 100 }, scoring: { kind: 'none' } },
      { key: 'vote', kind: 'vote', prompt: 'Best boss?', durationMs: null, source: { nodeKey: 'draw', stageKey: 'pic' }, awardPerVoteMilli: '5000', resultCards: 'manual' }] }] });
  async function voted(votes: boolean) {
    const f = await fixture(3, drawingVote); const draw = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const index of [0, 1]) {
      const asset = await file(f, index, draw, 'DRAWING');
      await send(f, index, { type: 'submission.submit', stageRunId: draw, value: { kind: 'drawing', assetId: asset.id } });
    }
    await send(f, 1, { type: 'submission.caption', stageRunId: draw, caption: 'My boss as a giraffe' });
    await hostCommand(f, 'stage.close', { stageRunId: draw });
    const vote = (await hostCommand(f, 'stage.advance', { stageRunId: draw })).stageRunId!;
    // The caption stays out of the anonymous ballot.
    expect(JSON.stringify(await view(f, 2))).not.toContain('giraffe');
    if (votes) await send(f, 2, { type: 'submission.submit', stageRunId: vote, value: { kind: 'vote', submissionId: (await prisma.submission.findFirstOrThrow({ where: { stageRunId: draw, playerId: f.players[1]!.id } })).id } });
    await hostCommand(f, 'stage.close', { stageRunId: vote }); await hostCommand(f, 'stage.reveal', { stageRunId: vote });
    return { f, vote };
  }

  it('opens the revealed vote on its winner, with its caption, until the host goes on to the cards', async () => {
    const { f, vote } = await voted(true);
    const room = (await view(f, 0)).stage!;
    expect(room.resultWinner).toBe(true);
    expect((room.reveal!.answer as { entries: unknown[] }).entries[0]).toMatchObject({ playerId: f.players[1]!.id, votes: 1, caption: 'My boss as a giraffe' });
    await expect(send(f, 0, { type: 'stage.winnerShown', stageRunId: vote, expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const before = (await hostView(f)).stage!.resultCards!.revealedAt;
    await hostCommand(f, 'stage.winnerShown', { stageRunId: vote });
    const after = (await view(f, 0)).stage!;
    expect(after.resultWinner).toBeUndefined();
    // A timed show would count from here: the cards start once the winner is gone.
    expect(Date.parse(after.resultCards!.revealedAt)).toBeGreaterThanOrEqual(Date.parse(before));
    await expect(hostCommand(f, 'stage.winnerShown', { stageRunId: vote })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('has no winner when nobody voted', async () => {
    const { f } = await voted(false);
    expect((await view(f, 0)).stage!.resultWinner).toBeUndefined();
  });
});
