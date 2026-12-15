import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { readMinigameRun } from '../../../src/minigames/shared/rules.js';
import { answer, db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// Steps before a scene and after its reveal (owner, 15 Dec 2026): screens of their own the host moves on from.
afterAll(async () => { await db.close(); });
const two = (stage: Record<string, unknown>) => parseDefinition({ formatVersion: 2, title: 'Steps', startNodeKey: 'a', edges: [],
  nodes: [{ key: 'a', stages: [stage, { key: 'next', kind: 'info', title: 'Next', prompt: 'Next', durationMs: null }] }] });
const quiz = (extra: Record<string, unknown> = {}) => two({ key: 'main', kind: 'collect', prompt: 'Capital of Australia?', durationMs: 30_000,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000' }, ...extra });
type Fixture = Awaited<ReturnType<typeof fixture>>;
const as = (f: Fixture, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const understood = (f: Fixture, index: number, stageRunId: string) => service.execute(as(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.understood', stageRunId });
const run = (id: string) => prisma.stageRun.findUniqueOrThrow({ where: { id } });
const view = async (f: Fixture) => (await readSessionView(prisma, f.host, f.sessionId)).stage!;

describe('steps before a scene', () => {
  it('show one by one, untimed and closed to answers, then the explanation, then the round', async () => {
    const f = await fixture(2, quiz({ before: { title: true, scores: true }, explain: { text: 'One try.' } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).step).toEqual({ side: 'before', name: 'title', timed: true });
    expect((await view(f)).sceneSteps).toEqual({ before: ['title', 'scores', 'explain'], after: [] });
    expect((await run(stageRunId)).deadlineAt).toBeNull();
    await expect(service.execute(as(f, 0), answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    // Nobody taps Got it while a step is on screen.
    await expect(understood(f, 0, stageRunId)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'before', name: 'scores' });
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).explain?.text).toBe('One try.');
    // How it works is the last step before the question: the scene's steps stay known for the step dots.
    expect((await view(f)).sceneSteps?.before).toEqual(['title', 'scores', 'explain']);
    expect((await run(stageRunId)).deadlineAt).toBeNull();
    await understood(f, 0, stageRunId);
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await run(stageRunId)).deadlineAt).not.toBeNull();
    await service.execute(as(f, 0), answer(f.sessionId, stageRunId));
  });

  it('without an explanation the round starts after the last step', async () => {
    const f = await fixture(1, quiz({ before: { title: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).step).toMatchObject({ side: 'before', name: 'title' });
    expect((await view(f)).sceneSteps).toEqual({ before: ['title'], after: [] });
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).explain).toBeNull();
    expect((await run(stageRunId)).deadlineAt).not.toBeNull();
    await service.execute(as(f, 0), answer(f.sessionId, stageRunId));
  });

  it('a minigame’s Ready moment and its clock come after the steps', async () => {
    const f = await fixture(1, two({ key: 'main', kind: 'minigame', prompt: 'Doors', durationMs: 60_000, game: 'lucky-doors', before: { scores: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await run(stageRunId)).deadlineAt).toBeNull();
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).explain).toMatchObject({ auto: true });
    expect((await run(stageRunId)).deadlineAt).not.toBeNull();
    expect(readMinigameRun((await run(stageRunId)).presentation)).toBeNull();
  });

  it('only a scene people play has steps', () => {
    expect(() => two({ key: 'main', kind: 'info', title: 'Hi', prompt: 'Hi', durationMs: null, before: { title: true } })).toThrow();
    expect(() => two({ key: 'main', kind: 'scoreboard', prompt: 'Scores', show: 'players', durationMs: null, after: { leader: true } })).toThrow();
  });
});

describe('steps after the reveal', () => {
  it('Next shows each step with what the scene gave, then moves on', async () => {
    const f = await fixture(2, quiz({ after: { right: true, leader: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await service.execute(as(f, 0), answer(f.sessionId, stageRunId));
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId).toBe(stageRunId);
    const right = (await view(f)).step!;
    expect((await view(f)).sceneSteps).toEqual({ before: [], after: ['right', 'leader'] });
    expect(right).toMatchObject({ side: 'after', name: 'right', timed: true, awards: [{ playerId: f.players[0]!.id, amountMilli: '1000' }] });
    // How long the answer took, from the moment the round opened.
    expect(right.awards![0]!.ms).toBeGreaterThanOrEqual(0);
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'leader' });
    const opened = (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId;
    expect(opened).not.toBe(stageRunId);
    expect((await view(f)).kind).toBe('info');
  });

  it('Next on a scene not revealed yet reveals it and shows the first step', async () => {
    const f = await fixture(1, quiz({ after: { points: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await run(stageRunId)).revealedAt).not.toBeNull();
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'points', awards: [] });
  });

  it('Skip steps goes past the steps that are left to the next scene', async () => {
    const f = await fixture(1, quiz({ after: { right: true, points: true, scores: true, leader: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'right' });
    // Only while a step is on screen.
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    expect((await view(f)).kind).toBe('info');
  });
});

describe('step settings', () => {
  it('a title card and Who got it right carry their settings to the screens; `true` keeps the standard', async () => {
    const f = await fixture(1, quiz({ before: { title: { text: 'Lightning', line: 'Phones ready' } }, after: { right: { order: 'points', times: false }, leader: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).step).toMatchObject({ name: 'title', title: { text: 'Lightning', line: 'Phones ready' } });
    await hostCommand(f, 'stage.explained', { stageRunId });
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'right', right: { order: 'points', times: false } });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).not.toHaveProperty('right');
  });

  it('games saved with the switches (`true`) still load, and a setting that is not one is refused', () => {
    expect(quiz({ before: { title: true, scores: true }, after: { right: true, points: true, scores: true, leader: true } }).nodes[0]!.stages[0]!.before).toEqual({ title: true, scores: true });
    expect(() => quiz({ after: { right: { order: 'slowest' } } })).toThrow();
    expect(() => quiz({ after: { points: { order: 'fastest' } } })).toThrow();
  });
});

describe('Skip steps before the question', () => {
  it('goes past the steps and How it works straight into the round', async () => {
    const f = await fixture(1, quiz({ before: { title: true, scores: true }, explain: { text: 'One try.' } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).explain).toBeNull();
    expect((await run(stageRunId)).deadlineAt).not.toBeNull();
    await service.execute(as(f, 0), answer(f.sessionId, stageRunId));
  });

  it('a minigame skips to its Ready moment, not past it', async () => {
    const f = await fixture(1, two({ key: 'main', kind: 'minigame', prompt: 'Doors', durationMs: 60_000, game: 'lucky-doors', before: { title: true, scores: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).explain).toMatchObject({ auto: true });
  });

  it('is refused while the round is on and from a player', async () => {
    const f = await fixture(1, quiz({ before: { title: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await expect(service.execute(as(f, 0), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.skipSteps', stageRunId, expectedRevision: (await readSessionView(prisma, f.host, f.sessionId)).revision } as never)).rejects.toBeTruthy();
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    await expect(hostCommand(f, 'stage.skipSteps', { stageRunId })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

describe('Wait for everyone’s Got it!', () => {
  it('the round starts by itself once the last player has tapped Got it!', async () => {
    const f = await fixture(2, quiz({ explain: { text: 'One try.', wait: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).explain).toMatchObject({ wait: true });
    await understood(f, 0, stageRunId);
    expect((await run(stageRunId)).deadlineAt).toBeNull();
    await understood(f, 1, stageRunId);
    expect((await run(stageRunId)).deadlineAt).not.toBeNull();
    expect((await view(f)).explain).toBeNull();
  });

  it('without it the host still starts the round', async () => {
    const f = await fixture(1, quiz({ explain: { text: 'One try.' } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await understood(f, 0, stageRunId);
    expect((await run(stageRunId)).deadlineAt).toBeNull();
  });
});
