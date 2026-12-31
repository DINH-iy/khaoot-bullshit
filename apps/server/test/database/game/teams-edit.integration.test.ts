import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition, type GameDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// The host changes the game's teams mid-game (Players → Edit teams, owner 31 Dec 2026): every total stays as it was,
// and the next team round plays in the new teams.
afterAll(async () => { await db.close(); });
const quiz = (key: string, play?: object) => ({ key, stages: [{ key: 'q', kind: 'collect', prompt: `Question ${key}`, durationMs: 30_000,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' }, ...(play ? { play } : {}) }] });
const chain = (nodes: { key: string }[]) => nodes.slice(1).map((node, index) => ({ key: `e${index}`, from: nodes[index]!.key, to: node.key }));
const game = (nodes: { key: string; stages: object[] }[], extra: object = {}): GameDefinition =>
  parseDefinition({ formatVersion: 1, title: 'Teams', startNodeKey: nodes[0]!.key, nodes, edges: chain(nodes), ...extra });
const teams = (answers: string, points: string) => ({ kind: 'teams', lineup: { kind: 'game' }, answers, points });
const twoByHost = { split: { kind: 'count', teams: 2 }, formation: 'host' };

type World = Awaited<ReturnType<typeof fixture>>;
const answer = (f: World, index: number, stageRunId: string, choiceKey = 'canberra') => service.execute({ role: 'player', playerId: f.players[index]!.id },
  { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey } });
const hostView = (f: World) => readSessionView(prisma, f.host, f.sessionId);
const close = async (f: World, stageRunId: string) => { await hostCommand(f, 'stage.close', { stageRunId }); await hostCommand(f, 'stage.reveal', { stageRunId }); };
const totals = async (f: World) => new Map((await hostView(f)).teamStandings.map(team => [team.name, team.amountMilli]));
const own = async (f: World) => (await hostView(f)).standings.map(row => [row.playerId, row.amountMilli]).sort();
const id = (f: World, index: number) => f.players[index]!.id;

/** Red: players 0 and 1, Blue: 2 and 3; Red answers right in the first round (Red 20, players 0 and 1 have 10 each). */
async function playFirst(f: World) {
  const first = (await hostCommand(f, 'session.start')).stageRunId!;
  for (const [index, team] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await hostCommand(f, 'teams.assign', { stageRunId: first, playerId: id(f, index), teamIndex: team });
  await hostCommand(f, 'teams.confirm', { stageRunId: first });
  await answer(f, 0, first); await answer(f, 1, first); await answer(f, 2, first, 'sydney');
  await close(f, first);
  return first;
}
const teamOf = async (f: World, name: string) => (await hostView(f)).teamStandings.find(team => team.name === name)!;

describe('changing the teams mid-game', () => {
  it('moves players, renames, recolours, adds a team and changes a captain, and every total stays as it was', async () => {
    const f = await fixture(4, game([quiz('a'), quiz('b')], { teams: twoByHost, play: teams('everyone', 'both') }));
    const first = await playFirst(f);
    expect(await totals(f)).toEqual(new Map([['Red', '20000'], ['Blue', '0']]));
    const before = await own(f);
    const red = await teamOf(f, 'Red'); const blue = await teamOf(f, 'Blue');
    // Red becomes Sharks (player 0 and 2, player 2 captain); Blue keeps player 3; a new team Owls gets player 1.
    await hostCommand(f, 'teams.edit', { teams: [
      { teamId: red.teamId, name: 'Sharks', color: '#2bb3a3', memberIds: [id(f, 0), id(f, 2)], captainId: id(f, 2) },
      { teamId: blue.teamId, name: 'Blue', color: blue.color, memberIds: [id(f, 3)], captainId: null },
      { teamId: null, name: 'Owls', color: '#8e5be8', memberIds: [id(f, 1)], captainId: id(f, 1) }] });
    expect(await totals(f)).toEqual(new Map([['Sharks', '20000'], ['Blue', '0'], ['Owls', '0']]));
    expect(await own(f)).toEqual(before);
    const sharks = await teamOf(f, 'Sharks');
    expect(sharks).toMatchObject({ teamId: red.teamId, color: '#2bb3a3', captainId: id(f, 2) });
    expect(sharks.memberIds.sort()).toEqual([id(f, 0), id(f, 2)].sort());
    // The next round plays in the new teams: Owls (player 1) answers right; Sharks' player 2 wrong.
    const second = (await hostCommand(f, 'stage.advance', { stageRunId: first })).stageRunId!;
    expect((await hostView(f)).stage!.teams!.teams.map(team => team.name).sort()).toEqual(['Blue', 'Owls', 'Sharks']);
    await answer(f, 1, second); await answer(f, 2, second, 'sydney');
    await close(f, second);
    const after = await totals(f);
    expect(after.get('Sharks')).toBe('20000'); expect(after.get('Blue')).toBe('0'); expect(after.get('Owls')).toBe('10000');
    // History is untouched: the first round keeps its lineup and its points.
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: first } })).lineupId).not.toBe((await prisma.stageRun.findUniqueOrThrow({ where: { id: second } })).lineupId);
  });

  it('keeps the totals when a team adds up its members\' own points, and counts what members earn afterwards for their new team', async () => {
    const f = await fixture(4, game([quiz('alone'), { key: 'pick', stages: [{ key: 'main', kind: 'teams', prompt: 'Teams', durationMs: null, follow: true, form: twoByHost, carryover: 'members' }] },
      quiz('b'), quiz('c')]));
    const alone = (await hostCommand(f, 'session.start')).stageRunId!;
    await answer(f, 0, alone); await close(f, alone);
    const pick = (await hostCommand(f, 'stage.advance', { stageRunId: alone })).stageRunId!;
    for (const [index, team] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await hostCommand(f, 'teams.assign', { stageRunId: pick, playerId: id(f, index), teamIndex: team });
    await hostCommand(f, 'teams.confirm', { stageRunId: pick });
    const b = (await hostCommand(f, 'stage.advance', { stageRunId: pick })).stageRunId!;
    expect(await totals(f)).toEqual(new Map([['Red', '10000'], ['Blue', '0']]));
    // Player 0 (10 points of their own) moves to Blue: Red keeps the 10, Blue does not get them.
    const red = await teamOf(f, 'Red'); const blue = await teamOf(f, 'Blue');
    await hostCommand(f, 'teams.edit', { teams: [
      { teamId: red.teamId, name: 'Red', color: red.color, memberIds: [id(f, 1)], captainId: null },
      { teamId: blue.teamId, name: 'Blue', color: blue.color, memberIds: [id(f, 0), id(f, 2), id(f, 3)], captainId: null }] });
    expect(await totals(f)).toEqual(new Map([['Red', '10000'], ['Blue', '0']]));
    // The round on screen still plays in the old teams; its 10 points (for the team and its member both), revealed after
    // the change, count once.
    await answer(f, 0, b); await close(f, b);
    const afterB = await totals(f);
    expect(BigInt(afterB.get('Red')!) + BigInt(afterB.get('Blue')!)).toBe(20000n);
    // From the next round on, player 0's points go to Blue.
    const c = (await hostCommand(f, 'stage.advance', { stageRunId: b })).stageRunId!;
    const blueBefore = BigInt(afterB.get('Blue')!);
    await answer(f, 0, c); await close(f, c);
    expect(BigInt((await totals(f)).get('Blue')!) - blueBefore).toBe(10000n);
    expect((await totals(f)).get('Red')).toBe(afterB.get('Red'));
  });

  it('removes a team: its members go to the other teams, its points stay in the history', async () => {
    const f = await fixture(4, game([quiz('a'), quiz('b')], { teams: twoByHost, play: teams('everyone', 'team') }));
    await playFirst(f);
    const blue = await teamOf(f, 'Blue');
    await hostCommand(f, 'teams.edit', { teams: [{ teamId: blue.teamId, name: 'Blue', color: blue.color, memberIds: [0, 1, 2, 3].map(index => id(f, index)), captainId: null }] });
    expect(await totals(f)).toEqual(new Map([['Blue', '0']]));
    const red = await prisma.sessionTeam.findFirstOrThrow({ where: { sessionId: f.sessionId, name: 'Red' } });
    expect((await prisma.scoreEntry.aggregate({ where: { recipientTeamId: red.id }, _sum: { amountMilli: true } }))._sum.amountMilli).toBe(20000n);
  });

  it('refuses a change that leaves someone out, repeats a name or a player, an empty team, a captain from elsewhere, and is the host\'s alone', async () => {
    const f = await fixture(4, game([quiz('a'), quiz('b')], { teams: twoByHost, play: teams('everyone', 'team') }));
    const lobby = { teams: [{ teamId: null, name: 'All', color: '#e8505b', memberIds: [0, 1, 2, 3].map(index => id(f, index)), captainId: null }] };
    // Before the game has teams there is nothing to change.
    await expect(hostCommand(f, 'teams.edit', lobby)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const first = (await hostCommand(f, 'session.start')).stageRunId!;
    // While the teams are being made, the teams screen does that.
    await expect(hostCommand(f, 'teams.edit', lobby)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    for (const [index, team] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await hostCommand(f, 'teams.assign', { stageRunId: first, playerId: id(f, index), teamIndex: team });
    await hostCommand(f, 'teams.confirm', { stageRunId: first });
    const red = await teamOf(f, 'Red'); const blue = await teamOf(f, 'Blue');
    const edit = (redMembers: number[], blueMembers: number[], extra: { name?: string; captain?: number } = {}) => ({ teams: [
      { teamId: red.teamId, name: extra.name ?? 'Red', color: red.color, memberIds: redMembers.map(index => id(f, index)), captainId: extra.captain === undefined ? null : id(f, extra.captain) },
      { teamId: blue.teamId, name: 'Blue', color: blue.color, memberIds: blueMembers.map(index => id(f, index)), captainId: null }] });
    for (const bad of [edit([0, 1], [2]), edit([0, 1], [1, 2, 3]), edit([0, 1], [2, 3], { name: 'blue' }), edit([], [0, 1, 2, 3]), edit([0, 1], [2, 3], { captain: 3 })])
      await expect(hostCommand(f, 'teams.edit', bad)).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    const revision = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    const command = { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: revision, type: 'teams.edit', ...edit([0, 2], [1, 3]) };
    await expect(service.execute({ role: 'player', playerId: id(f, 0) }, command)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute({ ...f.host, actingPlayerId: id(f, 0) }, command)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    // Swapping the two teams' names is allowed (each keeps its own points under the other name).
    await hostCommand(f, 'teams.edit', { teams: [
      { teamId: red.teamId, name: 'Blue', color: red.color, memberIds: [id(f, 0), id(f, 1)], captainId: null },
      { teamId: blue.teamId, name: 'Red', color: blue.color, memberIds: [id(f, 2), id(f, 3)], captainId: null }] });
    expect((await teamOf(f, 'Blue')).teamId).toBe(red.teamId);
  });
});
