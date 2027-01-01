import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { answerDesk, type AnswerRefusal, type OwnAnswer } from '../../../src/game/answer-desk.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { answer, db, fixture, hostCommand, prisma, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

// Answers confirmed from the room in memory and written behind, together (game/answer-desk.ts; AGENTS.md, owner 1 Jan 2027).
const refusals: { playerId: string; refusal: AnswerRefusal }[] = [];
const desk = createGameService(prisma, undefined, undefined, undefined, { answerRefused: (_sessionId, playerId, refusal) => { refusals.push({ playerId, refusal }); } });
const early = (f: Awaited<ReturnType<typeof fixture>>, index: number, command: ReturnType<typeof answer>) => {
  let own: OwnAnswer | undefined;
  return desk.execute({ role: 'player', playerId: f.players[index]!.id }, command, { early: given => { own = given; } }).then(receipt => ({ receipt, own }));
};
const revision = async (sessionId: string) => (await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } })).revision;

describe('the answer desk', () => {
  it('confirms answers from memory, then writes them together with their points, commands and one notice', async () => {
    // Four players, three answer: the last in would start the closing (a full notice).
    const f = await fixture(4); const stageRunId = await start(f); const before = await revision(f.sessionId);
    const commands = [answer(f.sessionId, stageRunId), answer(f.sessionId, stageRunId, 'sydney'), answer(f.sessionId, stageRunId)];
    const taken = await Promise.all(commands.map((command, index) => early(f, index, command)));
    // Confirmed with the answer as the phone's view shows it, before anything is written.
    for (const [index, { receipt, own }] of taken.entries()) expect(own).toEqual({ stageRunId, ownSubmission: { id: receipt.submissionId, value: commands[index]!.value } });
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(0);
    expect(desk.desk.pending(f.sessionId, f.players[1]!.id)?.ownSubmission.id).toBe(taken[1]!.receipt.submissionId);
    expect(desk.desk.receipt(f.sessionId, [`player:${f.players[0]!.id}`], commands[0]!.commandId)).toEqual(taken[0]!.receipt);

    await answerDesk.settle(f.sessionId);
    const saved = await prisma.submission.findMany({ where: { stageRunId }, orderBy: { receivedAt: 'asc' } });
    expect(saved.map(row => row.id).sort()).toEqual(taken.map(item => item.receipt.submissionId).sort());
    // One new revision for all three, one notice with the count for every phone.
    expect(await revision(f.sessionId)).toBe(before + 1);
    const notices = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, revision: before + 1 } });
    expect(notices.map(row => [row.audienceKey, row.type]).sort()).toEqual([['display', 'session.progress'], ['host', 'session.progress'], ['players', 'session.progress']]);
    expect((notices[0]!.payload as { submittedCount: number }).submittedCount).toBe(3);
    // The correct answers earned their points, each under its own command.
    const points = await prisma.scoreEntry.findMany({ where: { stageRunId } });
    expect(points.map(row => row.recipientPlayerId).sort()).toEqual([f.players[0]!.id, f.players[2]!.id].sort());
    expect(await prisma.gameCommand.count({ where: { sessionId: f.sessionId, commandKey: { in: commands.map(command => command.commandId) } } })).toBe(3);
    expect(desk.desk.pending(f.sessionId, f.players[1]!.id)).toBeNull();
    // Sent again after it was written: the same answer, its confirmation from the database.
    const replay = await desk.execute({ role: 'player', playerId: f.players[0]!.id }, commands[0]!, { early: () => undefined });
    expect(replay).toMatchObject({ submissionId: taken[0]!.receipt.submissionId, revision: before + 1 });
  });

  it('gives an answer sent again while in memory its first confirmation, and sends a second answer the usual way', async () => {
    const f = await fixture(2); const stageRunId = await start(f);
    const command = answer(f.sessionId, stageRunId);
    const first = await early(f, 0, command); const again = await early(f, 0, command);
    expect(again.receipt).toEqual(first.receipt);
    await expect(early(f, 0, { ...command, value: { kind: 'choice', choiceKey: 'sydney' } })).rejects.toMatchObject({ code: 'COMMAND_KEY_REUSED' });
    // Another answer of the same player waits for the first to be written, and is refused as the usual way refuses it.
    await expect(early(f, 0, answer(f.sessionId, stageRunId, 'sydney'))).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(1);
  });

  it('writes the answers in memory before a host command, which comes after them', async () => {
    const f = await fixture(2); const stageRunId = await start(f);
    const taken = await early(f, 0, answer(f.sessionId, stageRunId));
    expect(answerDesk.waiting(f.sessionId)).toBe(1);
    const closed = await hostCommand(f, 'stage.close', { stageRunId });
    const saved = await prisma.submission.findUniqueOrThrow({ where: { id: taken.receipt.submissionId! } });
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } });
    expect(run.status).toBe('CLOSED'); expect(saved.receivedAt.getTime()).toBeLessThanOrEqual(run.closedAt!.getTime());
    expect((await prisma.gameCommand.findFirstOrThrow({ where: { commandKey: taken.receipt.commandId } })).result).toMatchObject({ revision: closed.revision - 1 });
    // The round is closed: an answer now goes the usual way and is refused there, nothing is confirmed.
    await expect(early(f, 1, answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('tells the phone when an answer confirmed from memory is refused after all', async () => {
    const f = await fixture(2); const stageRunId = await start(f);
    const taken = await early(f, 1, answer(f.sessionId, stageRunId));
    // Something outside the room's commands changed it meanwhile: this player left.
    await prisma.sessionPlayer.update({ where: { id: f.players[1]!.id }, data: { leftAt: new Date() } });
    await answerDesk.settle(f.sessionId);
    expect(refusals).toContainEqual({ playerId: f.players[1]!.id, refusal: { commandId: taken.receipt.commandId, stageRunId, submissionId: taken.receipt.submissionId, code: 'FORBIDDEN' } });
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(0);
    expect(desk.desk.pending(f.sessionId, f.players[1]!.id)).toBeNull();
  });

  it('takes only what it can check from memory: without `early`, or another kind of answer, it is saved first', async () => {
    const f = await fixture(2); const stageRunId = await start(f);
    const receipt = await desk.execute({ role: 'player', playerId: f.players[0]!.id }, answer(f.sessionId, stageRunId));
    expect(await prisma.submission.findUnique({ where: { id: receipt.submissionId! } })).not.toBeNull();
    // A value this question does not take: not confirmed, refused the usual way.
    await expect(early(f, 1, { ...answer(f.sessionId, stageRunId), value: { kind: 'choice', choiceKey: 'nowhere' } })).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await expect(early(f, 1, { ...answer(f.sessionId, randomUUID()) })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(answerDesk.waiting(f.sessionId)).toBe(0);
  });

  it('confirms votes from memory and pays the answers voted for when they are written; never a vote for your own answer', async () => {
    const jokes = parseDefinition({ formatVersion: 1, title: 'Jokes', startNodeKey: 'write', edges: [{ key: 'on', from: 'write', to: 'vote' }], nodes: [
      { key: 'write', stages: [{ key: 'joke', kind: 'collect', prompt: 'Write a joke', durationMs: null, input: { kind: 'text', maxLength: 200 }, scoring: { kind: 'none' } }] },
      { key: 'vote', stages: [{ key: 'pick', kind: 'vote', prompt: 'Vote for the best joke', durationMs: null, source: { nodeKey: 'write', stageKey: 'joke' }, awardPerVoteMilli: '5000' }] }] });
    const f = await fixture(4, jokes); const write = await start(f);
    const written = await Promise.all([0, 1].map(index => early(f, index, { ...answer(f.sessionId, write), value: { kind: 'text', text: `Joke ${index}` } } as never)));
    await hostCommand(f, 'stage.close', { stageRunId: write });
    const vote = (await hostCommand(f, 'stage.advance', { stageRunId: write })).stageRunId!;
    const ballot = (_index: number, submissionId: string) => ({ ...answer(f.sessionId, vote), value: { kind: 'vote', submissionId } }) as never;
    const votes = await Promise.all([early(f, 2, ballot(2, written[0]!.receipt.submissionId!)), early(f, 3, ballot(3, written[0]!.receipt.submissionId!))]);
    expect(votes.every(taken => taken.own)).toBe(true);
    // Your own answer: not taken from memory, refused the usual way.
    await expect(early(f, 0, ballot(0, written[0]!.receipt.submissionId!))).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await answerDesk.settle(f.sessionId);
    const points = await prisma.scoreEntry.findMany({ where: { stageRunId: vote } });
    expect(points.map(row => [row.recipientPlayerId, row.amountMilli])).toEqual([[f.players[0]!.id, 5000n], [f.players[0]!.id, 5000n]]);
    expect(points.map(row => row.awardKey).sort()).toEqual(votes.map(taken => `vote:${taken.receipt.submissionId}:${written[0]!.receipt.submissionId}`).sort());
  });

  it('confirms a Most likely to… vote for a player in the room, and refuses one for a player who left when it is written', async () => {
    const likely = parseDefinition({ formatVersion: 1, title: 'Likely', startNodeKey: 'n', edges: [], nodes: [{ key: 'n', stages: [{ key: 'm', kind: 'mostlikely', prompt: 'Most likely to…', durationMs: 20000, statements: ['forget their keys', 'win the lottery'], sources: [], awardMilli: '3000' }] }] });
    const f = await fixture(3, likely); const stageRunId = await start(f);
    const vote = (index: number, playerId: string) => early(f, index, { ...answer(f.sessionId, stageRunId), value: { kind: 'likely', playerId } } as never);
    expect((await vote(0, f.players[1]!.id)).own).toBeDefined();
    const taken = await vote(2, f.players[1]!.id);
    await prisma.sessionPlayer.update({ where: { id: f.players[1]!.id }, data: { leftAt: new Date() } });
    await answerDesk.settle(f.sessionId);
    // Both were for a player who left by the time they were written: refused after all.
    expect(refusals.filter(entry => entry.refusal.stageRunId === stageRunId).map(entry => entry.refusal.code)).toEqual(['INVALID_SUBMISSION', 'INVALID_SUBMISSION']);
    expect(refusals.some(entry => entry.refusal.submissionId === taken.receipt.submissionId)).toBe(true);
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(0);
  });

  it('judges a minigame result as it comes in and shows the player only what their view may show before the reveal', async () => {
    const dots = parseDefinition({ formatVersion: 2, title: 'Dots', startNodeKey: 'mini', edges: [], nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', prompt: 'Go!', durationMs: 15_000, ready: false,
      game: 'count-the-dots', settings: { viewSeconds: 5, count: { mode: 'exact', value: 500 } } }] }] });
    let now = Date.now(); const timed = createGameService(prisma, undefined, () => new Date(now));
    const f = await fixture(3, dots);
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    const stageRunId = (await timed.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'session.start' })).stageRunId!;
    const guess = (index: number, value: number) => { let own: OwnAnswer | undefined;
      return timed.execute({ role: 'player', playerId: f.players[index]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'minigame', value } }, { early: given => { own = given; } }).then(receipt => ({ receipt, own })); };
    // Before the dots show: the judge refuses it, the usual way says so.
    await expect(guess(0, 480)).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    now += 3000;
    const taken = await guess(0, 480);
    // The phone gets its guess, never how far off it is.
    expect(taken.own?.ownSubmission.value).toEqual({ kind: 'minigame', value: 480 });
    await answerDesk.settle(f.sessionId);
    const saved = await prisma.submission.findUniqueOrThrow({ where: { id: taken.receipt.submissionId! } });
    expect(saved.value).toMatchObject({ kind: 'minigame', value: 20, dotGuess: 480 });
    await expect(guess(0, 490)).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
  });

  it('confirms from memory an answer that came in while the host\'s command ran, once it is done', async () => {
    const timed = parseDefinition({ formatVersion: 1, title: 'Timed', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{ key: 'a', kind: 'collect', prompt: 'Capital?', durationMs: 30_000,
      input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000' } }] }] });
    const f = await fixture(3, timed); const stageRunId = await start(f);
    const seen = await revision(f.sessionId);
    // The host's +30 s is on its way when the answer comes in.
    const more = desk.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: seen, type: 'stage.timer', stageRunId, change: { kind: 'add', ms: 30_000 } });
    const taken = await early(f, 0, answer(f.sessionId, stageRunId));
    await more;
    expect(taken.own).toBeDefined();
    expect(answerDesk.waiting(f.sessionId)).toBe(1);
    await answerDesk.settle(f.sessionId);
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(1);
  });

  it('confirms a drawing from memory and makes its file the answer\'s when written; never another player\'s file', async () => {
    const draw = parseDefinition({ formatVersion: 1, title: 'Draw', startNodeKey: 'draw', edges: [], nodes: [{ key: 'draw', stages: [{ key: 'pic', kind: 'collect', prompt: 'Draw a cat', durationMs: null,
      input: { kind: 'drawing', maxStrokes: 100 }, scoring: { kind: 'none' } }] }] });
    const f = await fixture(3, draw); const stageRunId = await start(f);
    const file = (index: number) => prisma.asset.create({ data: { sessionId: f.sessionId, playerId: f.players[index]!.id, stageRunId, kind: 'DRAWING', purpose: 'ANSWER', contentType: 'application/json', byteSize: 20, sha256: '0'.repeat(64) } });
    const mine = await file(0); const theirs = await file(1);
    const drawing = (assetId: string) => ({ ...answer(f.sessionId, stageRunId), value: { kind: 'drawing', assetId } }) as never;
    await expect(early(f, 0, drawing(theirs.id))).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    const taken = await early(f, 0, drawing(mine.id));
    expect(taken.own?.ownSubmission.value).toEqual({ kind: 'drawing', assetId: mine.id });
    await answerDesk.settle(f.sessionId);
    expect((await prisma.asset.findUniqueOrThrow({ where: { id: mine.id } })).submissionId).toBe(taken.receipt.submissionId);
    expect((await prisma.asset.findUniqueOrThrow({ where: { id: theirs.id } })).submissionId).toBeNull();
  });
});
