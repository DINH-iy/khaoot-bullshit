import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const food = { key: 'food', stages: [{ key: 'main', kind: 'collect', prompt: 'Your favourite food?', durationMs: null, input: { kind: 'text', maxLength: 240 }, scoring: { kind: 'none' } }] };
const quiz = (extra: object = {}) => ({ key: 'quiz', stages: [{ key: 'main', kind: 'aboutplayer', prompt: 'How well do you know each other?', durationMs: 30000,
  sources: [{ nodeKey: 'food', stageKey: 'main' }], choices: 4, awardMilli: '2000', knownMilli: '1000', ...extra }] });
const outro = { key: 'outro', stages: [{ key: 'main', kind: 'info', title: 'Done', prompt: 'Done', durationMs: null }] };
const game = (nodes: { key: string; stages: object[] }[]) => parseDefinition({ formatVersion: 1, title: 'About you', startNodeKey: nodes[0]!.key, nodes,
  edges: nodes.slice(1).map((node, index) => ({ key: `e${index}`, from: nodes[index]!.key, to: node.key })) });
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const view = (f: World, index?: number) => readSessionView(prisma, index === undefined ? f.host : player(f, index), f.sessionId);
const advance = async (f: World, stageRunId: string) => (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId!;
const points = async (f: World) => new Map((await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } }))
  .map(row => [row.recipientPlayerId, Number(row._sum.amountMilli ?? 0n)]));
const foods = ['Sushi', 'Pancakes', 'Chili'];

describe('Quiz about a player', () => {
  it('refuses rounds that are not typed, are scored or come later', () => {
    expect(() => game([quiz(), food])).toThrow('INVALID_DEFINITION');
    const drawn = { ...food, stages: [{ ...food.stages[0], input: { kind: 'drawing' } }] };
    expect(() => game([drawn, quiz()])).toThrow('INVALID_DEFINITION');
    expect(() => game([quiz({ sources: [] }), outro])).toThrow('INVALID_DEFINITION');
    expect(() => game([food, quiz(), outro])).not.toThrow();
  });

  it('asks about each player in turn: they sit out, the others pick their answer among the others, right picks score for both', async () => {
    const f = await fixture(3, game([food, quiz(), outro]));
    const round = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const [index, text] of foods.entries()) await submit(f, index, round, { kind: 'text', text });
    await hostCommand(f, 'stage.close', { stageRunId: round });
    let run = await advance(f, round);
    const seen: string[] = [];
    for (let card = 0; card < 3; card++) {
      const shown = (await view(f)).stage!.aboutPlayer!;
      expect(shown).toMatchObject({ index: card, total: 3, question: 'Your favourite food?' });
      expect(shown.answerIndex).toBeUndefined();
      expect([...shown.options].sort()).toEqual([...foods].sort());
      const subject = f.players.findIndex(seat => seat.id === shown.subjectId); seen.push(foods[subject]!);
      const right = shown.options.indexOf(foods[subject]!);
      // The person sees which is theirs and sits the card out.
      expect((await view(f, subject)).stage!.aboutPlayer).toMatchObject({ own: true, answerIndex: right });
      await expect(submit(f, subject, run, { kind: 'pick', index: right })).rejects.toThrow('INELIGIBLE');
      const [first, second] = [0, 1, 2].filter(index => index !== subject) as [number, number];
      await expect(submit(f, first, run, { kind: 'pick', index: 3 })).rejects.toThrow('INVALID_SUBMISSION');
      await submit(f, first, run, { kind: 'pick', index: right });
      await submit(f, second, run, { kind: 'pick', index: (right + 1) % 3 });
      await hostCommand(f, 'stage.close', { stageRunId: run });
      await hostCommand(f, 'stage.reveal', { stageRunId: run });
      expect((await view(f, second)).stage!.reveal!.answer).toEqual({ kind: 'aboutPlayer', answerIndex: right,
        picks: [{ playerId: f.players[first]!.id, index: right }, { playerId: f.players[second]!.id, index: (right + 1) % 3 }] });
      // The round keeps its names until the last card.
      expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: round } })).revealedAt === null).toBe(card < 2);
      run = await advance(f, run);
    }
    expect(seen.sort()).toEqual([...foods].sort());
    expect((await view(f)).stage!.kind).toBe('info');
    // Each card: the first other player picks right (2), the person earns 1. Player 1 is first on the cards of 2 and 3,
    // player 2 on player 1's card, player 3 never: 2+2+1 = 5, 2+1 = 3, 1.
    const totals = await points(f);
    expect(f.players.map(seat => totals.get(seat.id))).toEqual([5000, 3000, 1000]);
  });

  it('asks about people from the answers given before the game, grouped by question, and leaves out answers with nothing to mix with', async () => {
    const f = await fixture(2, game([quiz({ sources: [], beforeGame: true, choices: 2 }), outro]));
    const ada = randomUUID(); const zoe = randomUUID(); const bo = randomUUID();
    const entries = [
      { id: randomUUID(), personId: ada, name: 'player 1', question: 'Dream job?', text: 'Astronaut' },
      { id: randomUUID(), personId: zoe, name: 'Zoë', question: 'Dream job?', text: 'Baker' },
      { id: randomUUID(), personId: bo, name: 'Bo', question: 'Pet?', text: 'Cat' }];
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await prisma.gameSession.update({ where: { id: f.sessionId }, data: { state: { ...(session.state as object), beforeAnswers: entries } } });
    let run = (await hostCommand(f, 'session.start')).stageRunId!;
    const people: string[] = [];
    for (let card = 0; card < 2; card++) {
      const shown = (await view(f, 1)).stage!.aboutPlayer!;
      expect(shown).toMatchObject({ total: 2, question: 'Dream job?' });
      expect([...shown.options].sort()).toEqual(['Astronaut', 'Baker']);
      people.push(shown.name ?? shown.subjectId);
      await hostCommand(f, 'stage.close', { stageRunId: run });
      await hostCommand(f, 'stage.reveal', { stageRunId: run });
      run = await advance(f, run);
    }
    // Player 1's own answer is about them (matched by name); Zoë is named; Bo's pet has no other answer to mix with.
    expect(people.sort()).toEqual([f.players[0]!.id, 'Zoë'].sort());
  });
});
