import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
// A poll (page 53, 18): no right answer, so the phones may show who picked what, but only once the host reveals it.
const poll = (extra: object = {}) => parseDefinition({ formatVersion: 1, title: 'Poll', startNodeKey: 'p', edges: [], nodes: [{ key: 'p', stages: [{ key: 'q', kind: 'collect', prompt: 'Pineapple on pizza?', durationMs: 30_000,
  input: { kind: 'choice', options: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }] }, scoring: { kind: 'none' }, ...extra }] }],
  ...('play' in extra ? { teams: { split: { kind: 'count', teams: 2 }, formation: 'host' } } : {}) });
type World = Awaited<ReturnType<typeof fixture>>;
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const pick = (f: World, index: number, stageRunId: string, choiceKey: string) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey } });

describe('who picked what in a poll', () => {
  it('stays private until the reveal, then names every pick', async () => {
    const f = await fixture(3, poll());
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await pick(f, 0, stageRunId, 'yes'); await pick(f, 1, stageRunId, 'no'); await pick(f, 2, stageRunId, 'yes');
    await hostCommand(f, 'stage.close', { stageRunId });
    // Closed but not revealed: a phone sees who answered, never what.
    const closed = (await readSessionView(prisma, player(f, 1), f.sessionId)).stage!;
    expect(closed.reveal ?? null).toBeNull();
    expect(JSON.stringify(closed)).not.toContain('pickers');
    await hostCommand(f, 'stage.reveal', { stageRunId });
    const answer = (await readSessionView(prisma, player(f, 1), f.sessionId)).stage!.reveal!.answer;
    const [ada, ben, cas] = f.players.map(row => row.id);
    expect(answer).toMatchObject({ kind: 'choice', correctChoiceKey: null, pickers: [{ choiceKey: 'yes', playerIds: [ada, cas] }, { choiceKey: 'no', playerIds: [ben] }] });
  });

  it('names nobody when a captain answers for the team', async () => {
    const f = await fixture(2, poll({ play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'captain', points: 'both' } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const index of [0, 1]) await hostCommand(f, 'teams.assign', { stageRunId, playerId: f.players[index]!.id, teamIndex: 0 });
    await hostCommand(f, 'teams.captain', { stageRunId, playerId: f.players[0]!.id });
    await hostCommand(f, 'teams.confirm', { stageRunId });
    await pick(f, 0, stageRunId, 'yes');
    await hostCommand(f, 'stage.close', { stageRunId }); await hostCommand(f, 'stage.reveal', { stageRunId });
    const answer = (await readSessionView(prisma, player(f, 1), f.sessionId)).stage!.reveal!.answer;
    expect(answer).toMatchObject({ kind: 'choice', correctChoiceKey: null });
    expect(answer).not.toHaveProperty('pickers');
  });
});
