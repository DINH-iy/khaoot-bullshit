import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { benchQuestions } from '../../../src/game/bench-jump.js';
import { readRunningOrder } from '../../../src/game/running-order.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// Question navigation on the test bench (stage.jump), through the real command service and score ledger.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;

const choice = (key: string, prompt: string, right: string, wrong: string) => ({ key, stages: [{ key: 'main', kind: 'collect', prompt, durationMs: 60_000,
  input: { kind: 'choice', options: [{ key: right, label: right }, { key: wrong, label: wrong }] }, scoring: { kind: 'correct-choice', correctChoiceKey: right, awardMilli: '1000' } }] });
const game = parseDefinition({ formatVersion: 1, title: 'Bench jump', startNodeKey: 'q1',
  edges: [{ key: 'a', from: 'q1', to: 'q2' }, { key: 'b', from: 'q2', to: 'q3' }],
  nodes: [choice('q1', 'Capital of Australia?', 'canberra', 'sydney'), choice('q2', 'Capital of Canada?', 'ottawa', 'toronto'), choice('q3', 'Capital of Peru?', 'lima', 'cusco')] });

const revision = async (f: World) => (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
const jumpCommand = async (f: World, nodeKey: string, commandId = randomUUID()) =>
  ({ formatVersion: 1, commandId, sessionId: f.sessionId, expectedRevision: await revision(f), type: 'stage.jump', nodeKey, stageKey: 'main' });
const jump = async (f: World, nodeKey: string) => (await service.execute(f.host, await jumpCommand(f, nodeKey))).stageRunId!;
const submit = (f: World, index: number, stageRunId: string, choiceKey: string) => service.execute({ role: 'player', playerId: f.players[index]!.id },
  { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey } });
/** Every player's total over the whole ledger, and what the room sees. */
async function totals(f: World) {
  const rows = await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } });
  return f.players.map(p => (rows.find(row => row.recipientPlayerId === p.id)?._sum.amountMilli ?? 0n).toString());
}
async function shown(f: World) {
  const view = await readSessionView(prisma, f.host, f.sessionId);
  return f.players.map(p => view.standings.find(row => row.playerId === p.id)?.amountMilli ?? '0');
}
async function playQ1(f: World) {
  const q1 = (await hostCommand(f, 'session.start')).stageRunId!;
  await submit(f, 0, q1, 'canberra'); await submit(f, 1, q1, 'sydney');
  await hostCommand(f, 'stage.close', { stageRunId: q1 }); await hostCommand(f, 'stage.reveal', { stageRunId: q1 });
  return q1;
}

describe('test bench question navigation', () => {
  it('lists every question in playing order, named by scene and kind; the prompt only as its own short field', () => {
    const list = benchQuestions(game);
    expect(list.map(q => q.nodeKey)).toEqual(['q1', 'q2', 'q3']);
    expect(list.some(q => q.title?.includes('Capital'))).toBe(false);
    expect(list[0]!.prompt).toContain('Capital');
    const long = structuredClone(game);
    (long.nodes[0]!.stages[0] as { prompt: string }).prompt = `Why\n  ${'very '.repeat(40)}long`;
    const prompt = benchQuestions(long)[0]!.prompt!;
    expect(prompt.length).toBeLessThanOrEqual(120); expect(prompt).toMatch(/^Why very .*…$/);
  });

  it('is refused in a real game, to players and to a host phone, and changes nothing', async () => {
    const f = await fixture(2, game);
    const live = randomUUID();
    await service.execute(f.host, { formatVersion: 1, sessionId: live, commandId: randomUUID(), type: 'session.create', gameVersionId: f.version.id, mode: 'LIVE', expectedRevision: 0 });
    await prisma.sessionPlayer.create({ data: { sessionId: live, displayName: 'Real' } });
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: live, expectedRevision: 1, type: 'stage.jump', nodeKey: 'q2', stageKey: 'main' }))
      .rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.stageRun.count({ where: { sessionId: live } })).toBe(0);
    await expect(service.execute({ role: 'player', playerId: f.players[0]!.id }, await jumpCommand(f, 'q2'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.execute({ ...f.host, actingPlayerId: f.players[0]!.id }, await jumpCommand(f, 'q2'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId } })).toBe(0);
  });

  it('is allowed in a live room on the test bench while every player is a bench phone, and refused once a real one joins', async () => {
    const f = await fixture(2, game);
    const live = randomUUID();
    await service.execute(f.host, { formatVersion: 1, sessionId: live, commandId: randomUUID(), type: 'session.create', gameVersionId: f.version.id, mode: 'LIVE', expectedRevision: 0 });
    const phones = await Promise.all([1, 2].map(n => prisma.sessionPlayer.create({ data: { sessionId: live, displayName: `Phone ${n}` } })));
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: live } });
    await prisma.gameSession.update({ where: { id: live }, data: { state: { ...(session.state as object), testBench: true, benchPlayers: phones.map(p => p.id) } } });
    const command = async (nodeKey: string) => ({ formatVersion: 1, commandId: randomUUID(), sessionId: live, expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: live } })).revision, type: 'stage.jump', nodeKey, stageKey: 'main' });
    await service.execute(f.host, await command('q2'));
    expect((await prisma.gameSession.findUniqueOrThrow({ where: { id: live } })).currentNodeKey).toBe('q2');
    await prisma.sessionPlayer.create({ data: { sessionId: live, displayName: 'Real phone' } });
    await expect(service.execute(f.host, await command('q3'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect((await prisma.gameSession.findUniqueOrThrow({ where: { id: live } })).currentNodeKey).toBe('q2');
  });

  it('starts the game at any question from the lobby, and going on ends the open one as Next does (revealed, paid)', async () => {
    const f = await fixture(2, game);
    const q2 = await jump(f, 'q2');
    expect(await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).toMatchObject({ status: 'RUNNING', currentNodeKey: 'q2' });
    await submit(f, 0, q2, 'ottawa');
    const q3 = await jump(f, 'q3');
    const left = await prisma.stageRun.findUniqueOrThrow({ where: { id: q2 } });
    expect(left).toMatchObject({ status: 'CLOSED', deadlineAt: null });
    expect(left.revealedAt).not.toBeNull();
    // Its points are given and shown; the old question takes no more answers.
    expect(await shown(f)).toEqual(['1000', '0']);
    await expect(submit(f, 1, q2, 'ottawa')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: q3 } })).status).toBe('ACTIVE');
  });

  it('a question played again replaces its earlier points instead of adding them twice', async () => {
    const f = await fixture(2, game);
    const q1 = await playQ1(f);
    expect(await totals(f)).toEqual(['1000', '0']);
    expect(await shown(f)).toEqual(['1000', '0']);
    await hostCommand(f, 'stage.advance', { stageRunId: q1 });
    // Back to question 1: its points are taken back at once, and its answers are not carried over.
    const again = await jump(f, 'q1');
    expect(again).not.toBe(q1);
    expect(await totals(f)).toEqual(['0', '0']);
    expect(await shown(f)).toEqual(['0', '0']);
    expect(await prisma.submission.count({ where: { stageRunId: again } })).toBe(0);
    // This time player 2 is right: only the new attempt counts.
    await submit(f, 1, again, 'canberra');
    await hostCommand(f, 'stage.close', { stageRunId: again }); await hostCommand(f, 'stage.reveal', { stageRunId: again });
    expect(await totals(f)).toEqual(['0', '1000']);
    expect(await shown(f)).toEqual(['0', '1000']);
    // A third time: the second attempt's points go too, the first stays reversed exactly once.
    await jump(f, 'q1');
    expect(await totals(f)).toEqual(['0', '0']);
    const reversals = await prisma.scoreEntry.findMany({ where: { sessionId: f.sessionId, kind: 'REVERSAL' }, select: { reversesEntryId: true } });
    expect(new Set(reversals.map(r => r.reversesEntryId)).size).toBe(reversals.length);
    // History is kept: every run stays, in order, and the running order lists each scene once.
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId } })).toBe(4);
    const order = await readRunningOrder(prisma, f.sessionId);
    expect(order.map(row => `${row.key}:${row.state}`)).toEqual(['q1:now', 'q2:done', 'q3:next']);
  });

  it('keeps manual corrections of other questions and the host’s own adjustments', async () => {
    const f = await fixture(2, game);
    const q1 = await playQ1(f);
    await hostCommand(f, 'score.adjust', { playerId: f.players[1]!.id, amountMilli: '500', reason: 'Bonus' });
    await hostCommand(f, 'stage.advance', { stageRunId: q1 });
    const q2 = (await prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId, nodeKey: 'q2' } })).id;
    await submit(f, 1, q2, 'ottawa');
    await jump(f, 'q1');
    // Only question 1's points go: question 2's answer and the bonus stay.
    expect(await totals(f)).toEqual(['0', '1500']);
  });

  it('is deduplicated: the same jump sent twice opens one run and takes points back once', async () => {
    const f = await fixture(2, game);
    const q1 = await playQ1(f);
    await hostCommand(f, 'stage.advance', { stageRunId: q1 });
    const command = await jumpCommand(f, 'q1');
    const first = await service.execute(f.host, command);
    const replay = await service.execute(f.host, command);
    expect(replay).toEqual(first);
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId, nodeKey: 'q1' } })).toBe(2);
    expect(await totals(f)).toEqual(['0', '0']);
    // The same id with another target is a reused key, not a second jump.
    await expect(service.execute(f.host, { ...command, nodeKey: 'q3' })).rejects.toMatchObject({ code: 'COMMAND_KEY_REUSED' });
  });

  it('recovers: a refused jump leaves the room as it was, and a finished game plays on from the chosen question', async () => {
    const f = await fixture(2, game);
    const q1 = await playQ1(f);
    const before = await revision(f);
    await expect(service.execute(f.host, await jumpCommand(f, 'nope'))).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await expect(service.execute(f.host, { ...(await jumpCommand(f, 'q2')), expectedRevision: before - 1 })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    expect(await revision(f)).toBe(before);
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId } })).toBe(1);
    // Play to the end, then go back to the last question.
    await hostCommand(f, 'stage.advance', { stageRunId: q1 });
    const q2 = (await prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId, nodeKey: 'q2' } })).id;
    await hostCommand(f, 'stage.close', { stageRunId: q2 }); await hostCommand(f, 'stage.advance', { stageRunId: q2 });
    const q3 = (await prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId, nodeKey: 'q3' } })).id;
    await hostCommand(f, 'stage.close', { stageRunId: q3 }); await hostCommand(f, 'stage.advance', { stageRunId: q3 });
    expect((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).status).toBe('FINISHED');
    const back = await jump(f, 'q3');
    expect(await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).toMatchObject({ status: 'RUNNING', endedAt: null, currentNodeKey: 'q3' });
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: back } })).status).toBe('ACTIVE');
    expect(await totals(f)).toEqual(['1000', '0']);
  });

  it('ends a break when it jumps', async () => {
    const f = await fixture(2, game);
    await hostCommand(f, 'session.start');
    await hostCommand(f, 'session.pause');
    await jump(f, 'q2');
    expect((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).status).toBe('RUNNING');
  });

  it('a team round with the game\'s teams, jumped to past Pick teams, opens and waits for the teams to be made there', async () => {
    const teamPlay = { kind: 'teams', lineup: { kind: 'game' }, points: 'team', answers: 'captain' };
    const teamGame = parseDefinition({ formatVersion: 1, title: 'Bench teams', startNodeKey: 'q1',
      edges: [{ key: 'a', from: 'q1', to: 'pick' }, { key: 'b', from: 'pick', to: 'photo' }],
      nodes: [choice('q1', 'Capital of Australia?', 'canberra', 'sydney'),
        { key: 'pick', stages: [{ key: 'main', kind: 'teams', prompt: 'Pick teams', durationMs: null, follow: true,
          form: { split: { kind: 'count', teams: 3 }, formation: 'host', naming: 'teams', colors: 'teams', captainPick: 'elected' } }] },
        { key: 'photo', stages: [{ key: 'main', kind: 'collect', prompt: 'Recreate this photo', durationMs: 90_000, play: teamPlay,
          input: { kind: 'media', accept: ['image'] }, scoring: { kind: 'judged', maxAwardMilli: '10000' } }] }] });
    const f = await fixture(4, teamGame);
    await hostCommand(f, 'session.start');
    const photo = await jump(f, 'photo');
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: photo } });
    expect(run.nodeKey).toBe('photo');
    // Made as the Pick teams scene makes them: three teams, picked by the host, captains chosen by the room.
    const forming = (run.presentation as { forming?: { teams: unknown[]; formation: string; captainPick?: string } }).forming;
    expect(forming).toMatchObject({ formation: 'host', captainPick: 'elected' });
    expect(forming!.teams).toHaveLength(3);
  });
});
