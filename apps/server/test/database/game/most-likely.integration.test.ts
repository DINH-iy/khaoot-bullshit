import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const writing = { key: 'dares', stages: [{ key: 'main', kind: 'collect', prompt: 'Who is most likely to…', durationMs: null, input: { kind: 'text', maxLength: 200 }, scoring: { kind: 'none' } }] };
const likely = (extra: object = {}) => ({ key: 'likely', stages: [{ key: 'main', kind: 'mostlikely', prompt: 'Who is most likely to…', durationMs: 30000,
  statements: ['forget their keys', 'win the lottery'], sources: [], awardMilli: '3000', ...extra }] });
const outro = { key: 'outro', stages: [{ key: 'main', kind: 'info', title: 'Done', prompt: 'Done', durationMs: null }] };
const game = (nodes: { key: string; stages: object[] }[]) => parseDefinition({ formatVersion: 1, title: 'Likely', startNodeKey: nodes[0]!.key, nodes,
  edges: nodes.slice(1).map((node, index) => ({ key: `e${index}`, from: nodes[index]!.key, to: node.key })) });
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const view = (f: World, index?: number) => readSessionView(prisma, index === undefined ? f.host : player(f, index), f.sessionId);
const advance = async (f: World, stageRunId: string) => (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId!;
const vote = (f: World, from: number, run: string, to: number) => submit(f, from, run, { kind: 'likely', playerId: f.players[to]!.id });
const points = async (f: World) => new Map((await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } }))
  .map(row => [row.recipientPlayerId, Number(row._sum.amountMilli ?? 0n)]));

describe('Most likely to…', () => {
  it('needs statements or a writing round before it', () => {
    expect(() => game([likely({ statements: [] }), outro])).toThrow('INVALID_DEFINITION');
    expect(() => game([likely({ sources: [{ nodeKey: 'dares', stageKey: 'main' }] }), writing])).toThrow('INVALID_DEFINITION');
    expect(() => game([writing, likely({ statements: [], sources: [{ nodeKey: 'dares', stageKey: 'main' }] }), outro])).not.toThrow();
  });

  it('plays the author\'s statements in order: everyone votes for someone else, votes with the room score, ties all count', async () => {
    const f = await fixture(3, game([likely(), outro]));
    let run = (await hostCommand(f, 'session.start')).stageRunId!;
    // Card 1: two vote for player 3, one for player 1: the two score.
    expect((await view(f, 0)).stage!.mostLikely).toEqual({ index: 0, total: 2, statement: 'forget their keys' });
    expect((await view(f)).stage!.eligibleCount).toBe(3);
    await expect(vote(f, 0, run, 0)).rejects.toThrow('INVALID_SUBMISSION');
    await vote(f, 0, run, 2); await vote(f, 1, run, 2); await vote(f, 2, run, 0);
    await expect(vote(f, 0, run, 1)).rejects.toThrow('ALREADY_SUBMITTED');
    await hostCommand(f, 'stage.close', { stageRunId: run });
    await hostCommand(f, 'stage.reveal', { stageRunId: run });
    expect((await view(f, 1)).stage!.reveal!.answer).toMatchObject({ kind: 'mostLikely', top: [f.players[2]!.id] });
    run = await advance(f, run);
    // Card 2: a tie between players 2 and 3 (player 1 did not vote): both votes on them score.
    expect((await view(f)).stage!.mostLikely).toMatchObject({ index: 1, statement: 'win the lottery' });
    await vote(f, 1, run, 2); await vote(f, 2, run, 1);
    await hostCommand(f, 'stage.close', { stageRunId: run });
    await hostCommand(f, 'stage.reveal', { stageRunId: run });
    expect(((await view(f)).stage!.reveal!.answer as { top: string[] }).top).toEqual([f.players[1]!.id, f.players[2]!.id].sort());
    await advance(f, run);
    expect((await view(f)).stage!.kind).toBe('info');
    const totals = await points(f);
    expect(f.players.map(seat => totals.get(seat.id) ?? 0)).toEqual([3000, 6000, 3000]);
  });

  it('adds the statements players wrote, after the author\'s', async () => {
    const f = await fixture(2, game([writing, likely({ statements: ['sing in the shower'], sources: [{ nodeKey: 'dares', stageKey: 'main' }] }), outro]));
    const round = (await hostCommand(f, 'session.start')).stageRunId!;
    await submit(f, 0, round, { kind: 'text', text: 'eat cake for breakfast' });
    await hostCommand(f, 'stage.close', { stageRunId: round });
    let run = await advance(f, round);
    const revealed = async () => (await prisma.stageRun.findUniqueOrThrow({ where: { id: round } })).revealedAt;
    // The writing round is not revealed on its own: its statements wait for their cards.
    expect(await revealed()).toBeNull();
    const seen: string[] = [];
    for (let card = 0; card < 2; card++) {
      seen.push((await view(f)).stage!.mostLikely!.statement);
      await hostCommand(f, 'stage.close', { stageRunId: run }); await hostCommand(f, 'stage.reveal', { stageRunId: run });
      expect(await revealed() === null).toBe(card === 0);
      run = await advance(f, run);
    }
    expect(seen).toEqual(['sing in the shower', 'eat cake for breakfast']);
  });
});
