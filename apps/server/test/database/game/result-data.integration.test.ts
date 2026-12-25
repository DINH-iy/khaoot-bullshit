import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { SHOWN_TEXT_LENGTH } from '@party/contracts';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// What the result screens of the rounds that are not minigames need (page 60), and that none of it is out before the reveal.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const round = (stage: object, extra: object = {}, more: object[] = []) => parseDefinition({ formatVersion: 1, title: 'Round', startNodeKey: 'p', edges: more.length ? [{ key: 'next', from: 'p', to: 'later' }] : [],
  nodes: [{ key: 'p', stages: [{ key: 'q', kind: 'collect', prompt: 'Round?', durationMs: 30_000, scoring: { kind: 'none' }, ...stage }] }, ...more], ...extra });
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const answer = (f: World, index: number, stageRunId: string, value: object) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const display = (f: World) => readSessionView(prisma, { role: 'display', sessionId: f.sessionId } as never, f.sessionId);
/** Plays one round to its reveal; what the shared screen and a phone got before and after it. */
async function play(f: World, values: object[]) {
  const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
  for (const [index, value] of values.entries()) await answer(f, index, stageRunId, value);
  await hostCommand(f, 'stage.close', { stageRunId });
  const before = [await display(f), await readSessionView(prisma, player(f, 0), f.sessionId)];
  await hostCommand(f, 'stage.reveal', { stageRunId });
  return { before, screen: (await display(f)).stage!.reveal!.answer, phone: (await readSessionView(prisma, player(f, 0), f.sessionId)).stage!.reveal!.answer, alone: (await readSessionView(prisma, player(f, 0), f.sessionId, undefined, { pictureOnPhone: true })).stage!.reveal!.answer };
}

describe('what a result screen gets', () => {
  it('everyone’s guess without a right number, lowest first', async () => {
    const f = await fixture(3, round({ input: { kind: 'number', min: 0, max: 100, step: 1 } }));
    const { before, screen } = await play(f, [40, 12, 77].map(value => ({ kind: 'number', value })));
    for (const view of before) expect(view.stage!.reveal ?? null).toBeNull();
    expect(screen).toMatchObject({ kind: 'number', answer: null, guesses: [{ value: 12, playerId: f.players[1]!.id }, { value: 40 }, { value: 77 }] });
  });
  it('the order chosen most without a right order, and who chose it', async () => {
    const f = await fixture(3, round({ input: { kind: 'order', items: ['a', 'b', 'c'].map(key => ({ key, label: key })) } }));
    const { before, screen } = await play(f, [['a', 'b', 'c'], ['c', 'a', 'b'], ['c', 'a', 'b']].map(keys => ({ kind: 'order', keys })));
    for (const view of before) expect(JSON.stringify(view)).not.toContain('popular');
    expect(screen).toMatchObject({ kind: 'order', correctOrder: null, popular: { keys: ['c', 'a', 'b'], by: [{ playerId: f.players[1]!.id }, { playerId: f.players[2]!.id }] } });
  });
  it('what everyone wrote, cut when long, on the shared screen only (or on the phones when there is none)', async () => {
    const f = await fixture(2, round({ input: { kind: 'text', maxLength: 2000 } }));
    const { before, screen, phone, alone } = await play(f, [{ kind: 'text', text: 'Pancakes with treasure' }, { kind: 'text', text: 'x'.repeat(1500) }]);
    expect(JSON.stringify(before[0])).not.toContain('treasure');
    expect(screen).toMatchObject({ kind: 'text', entries: [{ playerId: f.players[0]!.id, text: 'Pancakes with treasure' }, { playerId: f.players[1]!.id }] });
    expect((screen as { entries: { text: string }[] }).entries[1]!.text).toHaveLength(SHOWN_TEXT_LENGTH);
    expect(phone).toBeNull(); expect(alone).toEqual(screen);
  });
  it.each([
    ['answers shown later', { key: 'v', kind: 'answers', prompt: 'All', durationMs: null, sources: [{ nodeKey: 'p', stageKey: 'q' }], layout: 'all', names: 'shown' }],
  ])('nothing of a writing round that leads to %s', async (_name, stage) => {
    const f = await fixture(2, round({ input: { kind: 'text', maxLength: 100 } }, {}, [{ key: 'later', stages: [stage] }]));
    const { screen } = await play(f, [{ kind: 'text', text: 'Secret one' }, { kind: 'text', text: 'Secret two' }]);
    expect(JSON.stringify(screen)).not.toContain('Secret');
  });
  it('each team’s answer where a captain answers, never which player had a wrong one where players answer', async () => {
    const quiz = { input: { kind: 'choice', options: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'yes', awardMilli: '10000' } };
    const f = await fixture(2, round({ ...quiz, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'captain', points: 'both' } }, { teams: { split: { kind: 'count', teams: 2 }, formation: 'host' } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    for (const index of [0, 1]) await hostCommand(f, 'teams.assign', { stageRunId, playerId: f.players[index]!.id, teamIndex: index });
    for (const index of [0, 1]) await hostCommand(f, 'teams.captain', { stageRunId, playerId: f.players[index]!.id });
    await hostCommand(f, 'teams.confirm', { stageRunId });
    await answer(f, 0, stageRunId, { kind: 'choice', choiceKey: 'yes' }); await answer(f, 1, stageRunId, { kind: 'choice', choiceKey: 'no' });
    await hostCommand(f, 'stage.close', { stageRunId });
    expect(JSON.stringify(await display(f))).not.toContain('teamPicks');
    await hostCommand(f, 'stage.reveal', { stageRunId });
    expect((await display(f)).stage!.reveal!.answer).toMatchObject({ kind: 'choice', teamPicks: [{ choiceKey: 'yes' }, { choiceKey: 'no' }] });
    const solo = await fixture(2, round(quiz));
    const { screen } = await play(solo, [{ kind: 'choice', choiceKey: 'yes' }, { kind: 'choice', choiceKey: 'no' }]);
    expect(screen).toMatchObject({ correctIds: [solo.players[0]!.id] }); expect(screen).not.toHaveProperty('teamPicks'); expect(JSON.stringify(screen)).not.toContain(solo.players[1]!.id);
  });
});
