import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// Guess the number (redesign step 4.1): the right number stays on the server until the reveal; points by distance.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const actor = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(actor(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const totals = async (f: World) => {
  const rows = await prisma.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: f.sessionId }, _sum: { amountMilli: true } });
  return f.players.map(player => (rows.find(row => row.recipientPlayerId === player.id)?._sum.amountMilli ?? 0n).toString());
};
const eiffel = (scoring: object = { kind: 'closest-number', answer: 330, awardMilli: '10000' }) => parseDefinition({ formatVersion: 1, title: 'Guess', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{
  key: 'main', kind: 'collect', prompt: 'How tall is the Eiffel Tower?', durationMs: null, input: { kind: 'number', min: 0, max: 1000, step: 10, unit: 'm' }, scoring }] }] });

describe('Guess the number', () => {
  it('rejects a right number outside the range, and a round whose answer is not a number round', () => {
    expect(() => eiffel({ kind: 'closest-number', answer: 1200, awardMilli: '10000' })).toThrow();
    expect(() => parseDefinition({ formatVersion: 1, title: 'x', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{ key: 'main', kind: 'collect', prompt: 'Q', durationMs: null,
      input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'closest-number', answer: 1, awardMilli: '1000' } }] }] })).toThrow();
    expect(() => parseDefinition({ formatVersion: 1, title: 'x', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{ key: 'main', kind: 'collect', prompt: 'Q', durationMs: null,
      input: { kind: 'number', min: 5, max: 5 }, scoring: { kind: 'none' } }] }] })).toThrow();
  });

  it('never sends the right number to a phone or the shared screen before the reveal, and only takes guesses in range', async () => {
    const f = await fixture(2, eiffel()); const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    const phone = await readSessionView(prisma, actor(f, 0), f.sessionId);
    expect(phone.stage!.input).toEqual({ kind: 'number', min: 0, max: 1000, step: 10, unit: 'm' });
    expect(JSON.stringify(phone)).not.toMatch(/330|closest-number/);
    expect(JSON.stringify(await readSessionView(prisma, f.host, f.sessionId))).not.toMatch(/"answer":330/);
    for (const value of [-1, 1001]) await expect(submit(f, 0, stage, { kind: 'number', value })).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await expect(submit(f, 0, stage, { kind: 'choice', choiceKey: 'a' })).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await submit(f, 0, stage, { kind: 'number', value: 320 });
    await expect(submit(f, 0, stage, { kind: 'number', value: 330 })).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    // The host cannot answer for a player.
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: stage, value: { kind: 'number', value: 330 } } as never)).rejects.toBeTruthy();
    // No points while the round is open: they depend on everyone's guesses.
    expect(await totals(f)).toEqual(['0', '0']);
  });

  it('gives the closest guess all the points, the others less by distance, and the places on top, once, at the reveal', async () => {
    const f = await fixture(5, eiffel({ kind: 'closest-number', answer: 330, awardMilli: '10000', places: { kind: 'list', pointsMilli: ['3000', '1000'] } }));
    const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    // Off by 10, 10, 80, 250 (a quarter of the range: nothing), and player 5 does not answer.
    await submit(f, 1, stage, { kind: 'number', value: 320 });
    await submit(f, 0, stage, { kind: 'number', value: 340 });
    await submit(f, 2, stage, { kind: 'number', value: 410 });
    await submit(f, 3, stage, { kind: 'number', value: 580 });
    await hostCommand(f, 'stage.close', { stageRunId: stage });
    expect(await totals(f)).toEqual(['0', '0', '0', '0', '0']);
    await hostCommand(f, 'stage.reveal', { stageRunId: stage });
    // 80 off: 10 × (1 − 80 / 250) = 6.8 points. Players 1 and 2 share 1st place (3 each); player 3 is 3rd (no place points).
    expect(await totals(f)).toEqual(['13000', '13000', '6000', '0', '0']);
    const view = await readSessionView(prisma, actor(f, 4), f.sessionId);
    const answer = view.stage!.reveal!.answer;
    expect(answer).toMatchObject({ kind: 'number', answer: 330, count: 4 });
    // Everyone's guess for the line (page 60), closest first; the one who did not answer is not in it.
    expect(answer?.kind === 'number' && answer.guesses?.map(entry => entry.value)).toEqual([320, 340, 410, 580]);
    expect(answer?.kind === 'number' && answer.closest.map(entry => [entry.playerId, entry.value])).toEqual([[f.players[1]!.id, 320], [f.players[0]!.id, 340], [f.players[2]!.id, 410]]);
    await hostCommand(f, 'stage.advance', { stageRunId: stage });
    expect(await totals(f)).toEqual(['13000', '13000', '6000', '0', '0']);
  });

  it('a round without a right number (an estimate poll) gives no points and no answer, and shows everyone’s guess', async () => {
    const f = await fixture(2, eiffel({ kind: 'none' })); const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    await submit(f, 0, stage, { kind: 'number', value: 100 });
    await hostCommand(f, 'stage.close', { stageRunId: stage }); await hostCommand(f, 'stage.reveal', { stageRunId: stage });
    expect(await totals(f)).toEqual(['0', '0']);
    expect((await readSessionView(prisma, actor(f, 0), f.sessionId)).stage!.reveal!.answer).toEqual({ kind: 'number', answer: null, closest: [], guesses: [{ playerId: f.players[0]!.id, teamId: null, value: 100 }], count: 1 });
  });
});
