import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { matchName } from '@party/contracts';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { whoWroteResults } from '../../../src/game/show/who-wrote.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const writing = { key: 'jokes', stages: [{ key: 'main', kind: 'collect', prompt: 'Your best joke', durationMs: null, input: { kind: 'text', maxLength: 240 }, scoring: { kind: 'none' } }] };
const guessing = (extra: object = {}) => ({ key: 'guess', stages: [{ key: 'main', kind: 'whowrote', prompt: 'Who wrote this?', durationMs: 30000,
  sources: [{ nodeKey: 'jokes', stageKey: 'main' }], awardMilli: '2000', foolMilli: '1000', ...extra }] });
const outro = { key: 'outro', stages: [{ key: 'main', kind: 'info', title: 'Done', prompt: 'Done', durationMs: null }] };
const game = (nodes: { key: string; stages: object[] }[]) => parseDefinition({ formatVersion: 1, title: 'Who wrote', startNodeKey: nodes[0]!.key, nodes,
  edges: nodes.slice(1).map((node, index) => ({ key: `e${index}`, from: nodes[index]!.key, to: node.key })) });
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const view = (f: World, index?: number) => readSessionView(prisma, index === undefined ? f.host : player(f, index), f.sessionId);
const advance = async (f: World, stageRunId: string) => (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId!;
const points = async (f: World) => new Map((await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } }))
  .map(row => [row.recipientPlayerId, Number(row._sum.amountMilli ?? 0n)]));

/** Three players write a joke; the game moves on to Who wrote this?. */
async function played(nodes = [writing, guessing(), outro]) {
  const f = await fixture(3, game(nodes));
  const jokes = (await hostCommand(f, 'session.start')).stageRunId!;
  for (const [index, text] of ['Knock knock', 'A pun', 'Dad joke'].entries()) await submit(f, index, jokes, { kind: 'text', text });
  await hostCommand(f, 'stage.close', { stageRunId: jokes });
  return { f, jokes, card: await advance(f, jokes) };
}
const texts = ['Knock knock', 'A pun', 'Dad joke'];

describe('Who wrote this?', () => {
  it('refuses rounds that are scored, come later or are also voted on', () => {
    expect(() => game([guessing(), writing])).toThrow('INVALID_DEFINITION');
    const judged = { ...writing, stages: [{ ...writing.stages[0], scoring: { kind: 'judged', maxAwardMilli: '5000' } }] };
    expect(() => game([judged, guessing()])).toThrow('INVALID_DEFINITION');
    const vote = { key: 'vote', stages: [{ key: 'main', kind: 'vote', prompt: 'Funniest?', durationMs: null, source: { nodeKey: 'jokes', stageKey: 'main' }, awardPerVoteMilli: '1000' }] };
    expect(() => game([writing, vote, guessing()])).toThrow('INVALID_DEFINITION');
    expect(() => game([writing, guessing(), outro])).not.toThrow();
    // Played alone, whatever the game's play.
    expect(() => game([writing, guessing({ play: { kind: 'solo' } })])).toThrow('INVALID_DEFINITION');
  });

  it('plays each card in turn: the author sits out, right guesses and fooling score, names wait for the last card', async () => {
    const { f, jokes, card } = await played();
    let run = card; const seen: string[] = [];
    for (let index = 0; index < 3; index++) {
      const stage = (await view(f)).stage!;
      expect(stage.kind).toBe('whowrote');
      const shown = stage.whoWrote!;
      expect(shown).toMatchObject({ index, total: 3 });
      expect(shown.authorId).toBeUndefined();
      expect(shown.content.kind).toBe('text');
      const text = (shown.content as { text: string }).text; seen.push(text);
      const author = texts.indexOf(text);
      // The author sees their own card and sits it out; the others pick from every author but themselves.
      expect((await view(f, author)).stage!.whoWrote).toMatchObject({ own: true, authorId: f.players[author]!.id });
      const others = [0, 1, 2].filter(other => other !== author);
      expect((await view(f, others[0]!)).stage!.whoWrote!.candidates.sort()).toEqual(others.filter(other => other !== others[0]).map(other => f.players[other]!.id).concat(f.players[author]!.id).sort());
      await expect(submit(f, author, run, { kind: 'author', playerId: f.players[others[0]!]!.id })).rejects.toThrow('INELIGIBLE');
      await expect(submit(f, others[0]!, run, { kind: 'author', playerId: f.players[others[0]!]!.id })).rejects.toThrow('INVALID_SUBMISSION');
      // One guesses right, the other is fooled.
      await submit(f, others[0]!, run, { kind: 'author', playerId: f.players[author]!.id });
      await submit(f, others[1]!, run, { kind: 'author', playerId: f.players[others[0]!]!.id });
      await hostCommand(f, 'stage.close', { stageRunId: run });
      await hostCommand(f, 'stage.reveal', { stageRunId: run });
      const revealed = (await view(f, others[1]!)).stage!;
      expect(revealed.whoWrote!.authorId).toBe(f.players[author]!.id);
      expect(revealed.reveal!.answer).toEqual({ kind: 'whoWrote', authorId: f.players[author]!.id,
        guesses: [{ playerId: f.players[others[0]!]!.id, guessId: f.players[author]!.id }, { playerId: f.players[others[1]!]!.id, guessId: f.players[others[0]!]!.id }] });
      // The writing round keeps its names until the last card is revealed.
      expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: jokes } })).revealedAt === null).toBe(index < 2);
      run = await advance(f, run);
    }
    expect(seen.sort()).toEqual([...texts].sort());
    expect((await view(f)).stage!.kind).toBe('info');
    // The first guesser on each card is right (2), the second fooled (1 for the author): player 1 is always first,
    // player 2 first only on player 1's card, player 3 never.
    const totals = await points(f);
    expect(f.players.map(seat => totals.get(seat.id))).toEqual([5000, 3000, 1000]);
  });

  it('plays answers given before the game: a name that is a player sits out, another name is one to pick', async () => {
    const f = await fixture(2, game([guessing({ sources: [], beforeGame: true }), outro]));
    const ada = randomUUID(); const zoe = randomUUID();
    const entries = [{ id: randomUUID(), personId: ada, name: 'player 1', question: 'Best holiday?', text: 'Lapland' }, { id: randomUUID(), personId: zoe, name: 'Zoë Unknown', question: 'Best holiday?', text: 'Mars' }];
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await prisma.gameSession.update({ where: { id: f.sessionId }, data: { state: { ...(session.state as object), beforeAnswers: entries } } });
    let run = (await hostCommand(f, 'session.start')).stageRunId!;
    const [one, two] = f.players.map(seat => seat.id) as [string, string];
    for (let index = 0; index < 2; index++) {
      const card = (await view(f, 1)).stage!.whoWrote!;
      expect(card.question).toBe('Best holiday?');
      expect(card.people).toEqual([{ id: zoe, name: 'Zoë Unknown' }]);
      expect(card.candidates.sort()).toEqual([one, zoe].sort());
      if ((card.content as { text: string }).text === 'Lapland') {
        // Player 1 wrote it (the name matched): they sit it out; player 2 is fooled.
        expect((await view(f, 0)).stage!.whoWrote!.own).toBe(true);
        await submit(f, 1, run, { kind: 'author', playerId: zoe });
      } else {
        await submit(f, 0, run, { kind: 'author', playerId: zoe });
        await submit(f, 1, run, { kind: 'author', playerId: one });
      }
      await hostCommand(f, 'stage.close', { stageRunId: run });
      await hostCommand(f, 'stage.reveal', { stageRunId: run });
      run = await advance(f, run);
    }
    // Player 1: fooled player 2 on their own card (1), guessed Zoë right (2). Nobody scores for fooling on Zoë's card.
    const totals = await points(f);
    expect([totals.get(one), totals.get(two) ?? 0]).toEqual([3000, 0]);
  });

  it('plays the spreadsheet the scene comes with unless the room has answers of its own, and lays out the results', async () => {
    const sheet = randomUUID(); const ada = randomUUID();
    await prisma.gameMedia.create({ data: { id: sheet, kind: 'SHEET', contentType: 'text/csv', byteSize: 10, sha256: '0'.repeat(64), name: 'answers.csv',
      answers: [{ id: randomUUID(), personId: ada, name: 'Ada', question: 'Secret talent?', text: 'Juggling' }] } });
    const scene = guessing({ sources: [], beforeGame: true, answersFile: sheet });
    const f = await fixture(2, game([scene, outro]));
    let run = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f, 0)).stage!.whoWrote).toMatchObject({ content: { kind: 'text', text: 'Juggling' }, question: 'Secret talent?', total: 1, people: [{ id: ada, name: 'Ada' }] });
    await submit(f, 0, run, { kind: 'author', playerId: ada });
    // Only the writers of the cards can be picked: a player who wrote none is not one.
    await expect(submit(f, 1, run, { kind: 'author', playerId: f.players[0]!.id })).rejects.toThrow('INVALID_SUBMISSION');
    await hostCommand(f, 'stage.close', { stageRunId: run });
    await hostCommand(f, 'stage.reveal', { stageRunId: run });
    const last = run; run = await advance(f, run);
    expect(await whoWroteResults(prisma, f.sessionId, last)).toEqual({ title: 'Who wrote', rows: [
      ['Card', 'Question', 'Answer', 'Written by', 'Guessed right', 'Player 1', 'Player 2'],
      ['1', 'Secret talent?', 'Juggling', 'Ada', '1', 'Ada', ''],
    ] });
    // The room's own answers win over the game's spreadsheet.
    const other = await fixture(2, game([scene, outro]));
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: other.sessionId } });
    await prisma.gameSession.update({ where: { id: other.sessionId }, data: { state: { ...(session.state as object),
      beforeAnswers: [{ id: randomUUID(), personId: randomUUID(), name: 'Bo', question: '', text: 'Whistling' }] } } });
    await hostCommand(other, 'session.start');
    expect((await view(other, 0)).stage!.whoWrote).toMatchObject({ content: { kind: 'text', text: 'Whistling' }, total: 1 });
    // A spreadsheet of answers needs answers from before the game.
    expect(() => game([writing, guessing({ answersFile: sheet }), outro])).toThrow('INVALID_DEFINITION');
  });

  it('matches names without case or accents, or by the first name when only one player fits', () => {
    const players = [{ id: 'a', displayName: 'Zoë' }, { id: 'b', displayName: 'Sam de Vries' }, { id: 'c', displayName: 'Sam' }];
    expect(matchName('zoe', players)?.id).toBe('a');
    expect(matchName('Zoë van Dam', players)?.id).toBe('a');
    expect(matchName('sam', players)?.id).toBe('c');
    expect(matchName('Sam Jansen', players)?.id).toBe('c');
    expect(matchName('Sam', [{ id: 'd', displayName: 'Sam de Vries' }, { id: 'e', displayName: 'Sam Smit' }])).toBeNull();
    expect(matchName('Bo', players)).toBeNull();
  });

  it('goes straight on when there are no answers', async () => {
    const f = await fixture(2, game([writing, guessing(), outro]));
    const jokes = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId: jokes });
    const card = await advance(f, jokes);
    const stage = (await view(f)).stage!;
    expect(stage.whoWrote).toBeUndefined();
    expect(stage.eligibleCount).toBe(0);
    await advance(f, card);
    expect((await view(f)).stage!.kind).toBe('info');
  });
});
