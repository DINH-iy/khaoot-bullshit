import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const criteria = [{ key: 'naam', name: 'Naam', awardMilli: '3000' }, { key: 'smaak', name: 'Smaak', awardMilli: '10000' }];
const cocktail = (extra: object = {}) => parseDefinition({ formatVersion: 1, title: 'Cocktails', startNodeKey: 'c', edges: [], ...extra,
  nodes: [{ key: 'c', stages: [{ key: 'main', kind: 'challenge', prompt: 'Cocktail ronde', durationMs: null, maxAwardMilli: '0', criteria }] }] });
type World = Awaited<ReturnType<typeof fixture>>;
// Score history, before the reveal hides nothing from the host's books.
const totals = async (f: World) => {
  const rows = await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } });
  return f.players.map(player => (rows.find(row => row.recipientPlayerId === player.id)?._sum.amountMilli ?? 0n).toString());
};
const give = (f: World, stageRunId: string, criterionKey: string, indexes: number[]) =>
  hostCommand(f, 'stage.criterion', { stageRunId, criterionKey, playerIds: indexes.map(index => f.players[index]!.id), teamIds: [] });

describe('judging criteria', () => {
  it('refuses criteria next to places, on rounds the host does not score, and duplicate keys', () => {
    const places = { kind: 'list', pointsMilli: ['5000'] };
    expect(() => parseDefinition({ formatVersion: 1, title: 'x', startNodeKey: 'c', edges: [], nodes: [{ key: 'c', stages: [{ key: 'main', kind: 'challenge', prompt: 'x', durationMs: null, maxAwardMilli: '0', criteria, places }] }] })).toThrow('INVALID_DEFINITION');
    expect(() => parseDefinition({ formatVersion: 1, title: 'x', startNodeKey: 'c', edges: [], nodes: [{ key: 'c', stages: [{ key: 'main', kind: 'collect', prompt: 'x', durationMs: null, input: { kind: 'text', maxLength: 50 }, scoring: { kind: 'none' }, criteria }] }] })).toThrow('INVALID_DEFINITION');
    expect(() => parseDefinition({ formatVersion: 1, title: 'x', startNodeKey: 'c', edges: [], nodes: [{ key: 'c', stages: [{ key: 'main', kind: 'challenge', prompt: 'x', durationMs: null, maxAwardMilli: '0', criteria: [criteria[0], criteria[0]] }] }] })).toThrow('INVALID_DEFINITION');
  });

  it('gives each criterion to its winners, changes and takes it back through reversals, and keeps free judging off', async () => {
    const f = await fixture(3, cocktail()); const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    // Only once the round is closed.
    await expect(give(f, stage, 'naam', [0])).rejects.toThrow('INVALID_STATE');
    await hostCommand(f, 'stage.close', { stageRunId: stage });
    await expect(hostCommand(f, 'stage.judge', { stageRunId: stage, playerId: f.players[0]!.id, amountMilli: '1000' })).rejects.toThrow('INVALID_STATE');
    await expect(give(f, stage, 'presentatie', [0])).rejects.toThrow('INVALID_STATE');
    await expect(give(f, stage, 'naam', [0, 0])).rejects.toThrow('INVALID_SUBMISSION');

    await give(f, stage, 'naam', [0]);
    await give(f, stage, 'smaak', [1]);
    expect(await totals(f)).toEqual(['3000', '10000', '0']);
    // Changing the winner reverses the earlier award; history keeps both.
    await give(f, stage, 'naam', [2]);
    expect(await totals(f)).toEqual(['0', '10000', '3000']);
    // A tie: each winner gets the full points.
    await give(f, stage, 'smaak', [0, 1]);
    const host = (await readSessionView(prisma, f.host, f.sessionId)).stage!.challenge!;
    expect(host.criteria).toEqual([
      { key: 'naam', name: 'Naam', awardMilli: '3000', playerIds: [f.players[2]!.id], teamIds: [] },
      { key: 'smaak', name: 'Smaak', awardMilli: '10000', playerIds: [f.players[0]!.id, f.players[1]!.id].sort(), teamIds: [] }]);
    // Winners stay hidden from phones until the reveal.
    const phone = (await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId)).stage!.challenge;
    expect(phone?.criteria?.every(entry => entry.playerIds.length === 0) ?? true).toBe(true);
    // Reopening would make the awards stale.
    await expect(hostCommand(f, 'stage.reopen', { stageRunId: stage, durationMs: null })).rejects.toThrow('ALREADY_JUDGED');
    // Nobody: taken back.
    await give(f, stage, 'smaak', []);
    const entries = await prisma.scoreEntry.findMany({ where: { stageRunId: stage } });
    expect(entries.reduce((sum, entry) => sum + entry.amountMilli, 0n)).toBe(3000n);
    expect(entries.filter(entry => entry.kind === 'REVERSAL')).toHaveLength(4);
    await hostCommand(f, 'stage.reveal', { stageRunId: stage });
    const shown = (await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId)).stage!.challenge!;
    expect(shown.criteria!.map(entry => entry.playerIds)).toEqual([[f.players[2]!.id], []]);
  });

  it('gives a criterion to whole teams in a team round', async () => {
    const f = await fixture(4, cocktail({ teams: { split: { kind: 'count', teams: 2 }, formation: 'random' }, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' } }));
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'teams.confirm', { stageRunId: stage });
    await hostCommand(f, 'stage.close', { stageRunId: stage });
    const [red, blue] = (await readSessionView(prisma, f.host, f.sessionId)).stage!.teams!.teams;
    await expect(give(f, stage, 'naam', [0])).rejects.toThrow('INVALID_SUBMISSION');
    await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'smaak', playerIds: [], teamIds: [red!.teamId] });
    await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'naam', playerIds: [], teamIds: [red!.teamId, blue!.teamId] });
    await hostCommand(f, 'stage.reveal', { stageRunId: stage });
    const view = await readSessionView(prisma, f.host, f.sessionId);
    expect(new Map(view.teamStandings.map(team => [team.teamId, team.amountMilli]))).toEqual(new Map([[red!.teamId, '13000'], [blue!.teamId, '3000']]));
    expect(view.stage!.challenge!.criteria!.find(entry => entry.key === 'naam')!.teamIds.sort()).toEqual([red!.teamId, blue!.teamId].sort());
  });

  it('takes a team\'s criterion back when the host taps it again, with the points going to the members (owner, 16 Dec 2026)', async () => {
    for (const points of ['members', 'team', 'both'] as const) {
      const f = await fixture(4, cocktail({ teams: { split: { kind: 'count', teams: 2 }, formation: 'random' }, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points } }));
      const stage = (await hostCommand(f, 'session.start')).stageRunId!;
      await hostCommand(f, 'teams.confirm', { stageRunId: stage });
      await hostCommand(f, 'stage.close', { stageRunId: stage });
      const [red, blue] = (await readSessionView(prisma, f.host, f.sessionId)).stage!.teams!.teams;
      await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'naam', playerIds: [], teamIds: [red!.teamId] });
      await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'naam', playerIds: [], teamIds: [red!.teamId, blue!.teamId] });
      await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'naam', playerIds: [], teamIds: [blue!.teamId] });
      await hostCommand(f, 'stage.criterion', { stageRunId: stage, criterionKey: 'naam', playerIds: [], teamIds: [] });
      const entries = await prisma.scoreEntry.findMany({ where: { stageRunId: stage } });
      expect(entries.reduce((sum, entry) => sum + entry.amountMilli, 0n)).toBe(0n);
    }
  });
});
