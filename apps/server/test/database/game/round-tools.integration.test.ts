import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service, start } from '../game-fixture.js';

// The host's round tools (canvas page 40): Give the rest 0, and the result cards' jump, skip, hide and name.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const actor = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const view = (f: World, index: number) => readSessionView(prisma, actor(f, index), f.sessionId);
const hostView = (f: World) => readSessionView(prisma, f.host, f.sessionId);
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(actor(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const asPlayer = async (f: World, index: number, type: string, extra: object) => service.execute(actor(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId,
  expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision, type, ...extra });

describe('Give the rest 0', () => {
  it('judges everyone not judged yet with 0, once the challenge is closed, and keeps earlier judgments', async () => {
    const f = await fixture(3); const quiz = await start(f);
    await hostCommand(f, 'stage.close', { stageRunId: quiz });
    const challenge = (await hostCommand(f, 'stage.advance', { stageRunId: quiz })).stageRunId!;
    await expect(hostCommand(f, 'stage.judgeRest', { stageRunId: challenge })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.close', { stageRunId: challenge });
    await hostCommand(f, 'stage.judge', { stageRunId: challenge, playerId: f.players[0]!.id, amountMilli: '10000' });
    await expect(asPlayer(f, 1, 'stage.judgeRest', { stageRunId: challenge })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await hostCommand(f, 'stage.judgeRest', { stageRunId: challenge });
    const given = (await hostView(f)).stage!.challenge!;
    expect(given.judgedPlayerIds).toHaveLength(3);
    expect(new Map(given.given!.map(row => [row.playerId, row.amountMilli]))).toEqual(new Map([[f.players[0]!.id, '10000'], [f.players[1]!.id, '0'], [f.players[2]!.id, '0']]));
    // What each got stays the host's: phones only see who has been judged.
    expect((await view(f, 1)).stage!.challenge!.given).toBeUndefined();
    // Nothing left: refused. A 0 can still change before the reveal.
    await expect(hostCommand(f, 'stage.judgeRest', { stageRunId: challenge })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.judge', { stageRunId: challenge, playerId: f.players[1]!.id, amountMilli: '6000' });
    expect(await prisma.scoreEntry.findMany({ where: { stageRunId: challenge }, select: { recipientPlayerId: true, amountMilli: true }, orderBy: { amountMilli: 'desc' } }))
      .toEqual([{ recipientPlayerId: f.players[0]!.id, amountMilli: 10000n }, { recipientPlayerId: f.players[1]!.id, amountMilli: 6000n }]);
  });
});

describe('result cards one by one', () => {
  const game = parseDefinition({
    formatVersion: 1, title: 'Jokes', startNodeKey: 'write',
    nodes: [
      { key: 'write', stages: [{ key: 'joke', kind: 'collect', prompt: 'Write a joke', durationMs: null, input: { kind: 'text', maxLength: 200 }, scoring: { kind: 'none' } }] },
      { key: 'vote', stages: [{ key: 'pick', kind: 'vote', prompt: 'Best joke?', durationMs: null, source: { nodeKey: 'write', stageKey: 'joke' }, awardPerVoteMilli: '5000', resultCards: 'manual' }] },
    ],
    edges: [{ key: 'write-to-vote', from: 'write', to: 'vote' }],
  });
  async function revealed() {
    const f = await fixture(4, game); const write = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const index of [0, 1, 2]) await submit(f, index, write, { kind: 'text', text: `Joke ${index}` });
    await hostCommand(f, 'stage.close', { stageRunId: write });
    const vote = (await hostCommand(f, 'stage.advance', { stageRunId: write })).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId: vote });
    await hostCommand(f, 'stage.reveal', { stageRunId: vote });
    const cards = ((await hostView(f)).stage!.reveal!.answer as { entries: { submissionId: string }[] }).entries.map(entry => entry.submissionId);
    return { f, vote, cards };
  }
  const roomCards = async (f: World) => { const stage = (await view(f, 3)).stage!; return { ids: (stage.reveal!.answer as { entries: { submissionId: string }[] }).entries.map(entry => entry.submissionId), cards: stage.resultCards! }; };

  it('jumps straight to a card, and the old forward and back still work', async () => {
    const { f, vote, cards } = await revealed();
    await hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 2 });
    expect((await view(f, 3)).stage!.resultCards!.index).toBe(2);
    await hostCommand(f, 'stage.nextResult', { stageRunId: vote, back: true });
    expect((await view(f, 3)).stage!.resultCards!.index).toBe(1);
    // Past the last card comes the round's result, also when a card was taken away; no further.
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[1], hidden: true });
    await hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 3 });
    expect(await roomCards(f)).toMatchObject({ ids: [cards[0], cards[2]], cards: { index: 2 } });
    await expect(hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 4 })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 0, back: true })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
  });

  it('leaves skipped cards out of the show and hidden ones out of the room; the host keeps every card with its marks', async () => {
    const { f, vote, cards } = await revealed();
    // An untouched room has no marks at all (as before page 40).
    expect((await hostView(f)).stage!.resultCards).toEqual({ mode: 'manual', revealedAt: expect.any(String), index: 0 });
    expect((await hostView(f)).stage!.resultMarks).toBeUndefined();
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[1], skipped: true });
    await hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 2 });
    expect((await hostView(f)).stage).toMatchObject({ resultCards: { index: 2 }, resultMarks: { skipped: [cards[1]], hidden: [], unnamed: [] } });
    // Skip this one: marked and moved on in one step.
    await hostCommand(f, 'stage.nextResult', { stageRunId: vote, index: 0 });
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], skipped: true, index: 2 });
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], skipped: false });
    expect((await hostView(f)).stage).toMatchObject({ resultCards: { index: 2 }, resultMarks: { skipped: [cards[1]] } });
    await expect(hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], skipped: true, index: 3 })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    // The room has two cards: the third is its second.
    let room = await roomCards(f);
    expect(room.ids).toEqual([cards[0], cards[2]]); expect(room.cards.index).toBe(1);
    expect((await view(f, 3)).stage!.resultMarks).toBeUndefined();

    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], hidden: true });
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[2], named: false });
    room = await roomCards(f);
    expect(room.ids).toEqual([cards[2]]); expect(room.cards).toMatchObject({ index: 0 });
    expect((await view(f, 3)).stage!.resultMarks).toEqual({ unnamed: [cards[2]] });
    expect(JSON.stringify((await view(f, 3)).stage)).not.toContain(cards[0]);
    expect(((await hostView(f)).stage!.reveal!.answer as { entries: unknown[] }).entries).toHaveLength(3);

    // All at once: the skipped card is back for the room, the hidden one is not; the host keeps the marks.
    await hostCommand(f, 'stage.resultCards', { stageRunId: vote, show: 'all' });
    expect((await hostView(f)).stage!.resultMarks).toMatchObject({ skipped: [cards[1]], hidden: [cards[0]] });
    expect(((await view(f, 3)).stage!.reveal!.answer as { entries: { submissionId: string }[] }).entries.map(entry => entry.submissionId)).toEqual([cards[1], cards[2]]);
    // Brought back: every card again.
    await hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], hidden: false });
    expect(((await view(f, 3)).stage!.reveal!.answer as { entries: unknown[] }).entries).toHaveLength(3);
  });

  it('refuses a card that is not this round’s, a change with nothing in it, and a player', async () => {
    const { f, vote, cards } = await revealed();
    await expect(hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: randomUUID(), hidden: true })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await expect(hostCommand(f, 'stage.resultCard', { stageRunId: vote, cardId: cards[0] })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await expect(asPlayer(f, 3, 'stage.resultCard', { stageRunId: vote, cardId: cards[0], hidden: true })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
