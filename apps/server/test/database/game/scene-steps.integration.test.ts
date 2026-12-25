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
    expect((await view(f)).step).toEqual({ side: 'before', name: 'title', timed: true, index: 0 });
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

  it('Next on a scene not revealed yet shows the reveal first, then the first step', async () => {
    const f = await fixture(1, quiz({ after: { points: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await run(stageRunId)).revealedAt).not.toBeNull();
    expect((await view(f)).step).toBeUndefined();
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'points', awards: [] });
  });

  it('Back goes one step back, from the first step after the reveal to the reveal, and not before the first step (owner, 16 Dec 2026)', async () => {
    const f = await fixture(1, quiz({ before: { title: true, scores: true }, after: { points: true, custom: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await expect(hostCommand(f, 'stage.stepBack', { stageRunId })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'before', name: 'scores' });
    await hostCommand(f, 'stage.stepBack', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'before', name: 'title' });
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    // On the reveal itself there is no step to go back from.
    await expect(hostCommand(f, 'stage.stepBack', { stageRunId })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.advance', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'custom' });
    await hostCommand(f, 'stage.stepBack', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'points' });
    await hostCommand(f, 'stage.stepBack', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await run(stageRunId)).revealedAt).not.toBeNull();
    // Next then plays the steps again.
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'points' });
  });

  it('a leader step “when somebody new leads” is passed over, by Next and by Back, while the same one leads', async () => {
    const scene = (key: string) => ({ key, kind: 'collect', prompt: 'Capital of Australia?', durationMs: 30_000, input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] },
      scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000' }, after: { points: true, leader: { when: 'new', heading: 'Top dog' }, custom: true } });
    const f = await fixture(2, parseDefinition({ formatVersion: 2, title: 'Lead', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [scene('one'), scene('two'), scene('three'), { key: 'end', kind: 'info', title: 'End', prompt: 'End', durationMs: null }] }] }));
    const steps = async (stageRunId: string, by: number[]) => {
      for (const index of by) await service.execute(as(f, index), answer(f.sessionId, stageRunId));
      await hostCommand(f, 'stage.close', { stageRunId }); await hostCommand(f, 'stage.reveal', { stageRunId });
      await hostCommand(f, 'stage.advance', { stageRunId }); expect((await view(f)).step).toMatchObject({ name: 'points' });
      await hostCommand(f, 'stage.advance', { stageRunId }); return (await view(f)).step!;
    };
    const one = (await hostCommand(f, 'session.start')).stageRunId!;
    const lead = await steps(one, [0]);
    // The phones and the screen get the maker's words, not the choice itself.
    expect(lead).toMatchObject({ name: 'leader', own: { heading: 'Top dog' } }); expect(JSON.stringify(lead)).not.toContain('"when"');
    await hostCommand(f, 'stage.advance', { stageRunId: one }); expect((await view(f)).step).toMatchObject({ name: 'custom' });
    await hostCommand(f, 'stage.stepBack', { stageRunId: one }); expect((await view(f)).step).toMatchObject({ name: 'leader' });
    await hostCommand(f, 'stage.advance', { stageRunId: one });
    // The same player still leads: Next goes from the points to the slide, and Back the other way.
    const two = (await hostCommand(f, 'stage.advance', { stageRunId: one })).stageRunId!;
    expect(await steps(two, [0])).toMatchObject({ name: 'custom' });
    await hostCommand(f, 'stage.stepBack', { stageRunId: two }); expect((await view(f)).step).toMatchObject({ name: 'points' });
    await hostCommand(f, 'stage.advance', { stageRunId: two }); expect((await view(f)).step).toMatchObject({ name: 'custom' });
    // Nobody scores: nobody new either.
    const three = (await hostCommand(f, 'stage.advance', { stageRunId: two })).stageRunId!;
    expect(await steps(three, [])).toMatchObject({ name: 'custom' });
    await hostCommand(f, 'stage.advance', { stageRunId: three }); expect((await view(f)).kind).toBe('info');
  });

  it('Skip steps goes past the steps that are left to the next scene', async () => {
    const f = await fixture(1, quiz({ after: { right: true, points: true, scores: true, leader: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'right' });
    // Only while a step is on screen.
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    expect((await view(f)).kind).toBe('info');
  });
});

describe('steps around Pick teams (owner, 16 Dec 2026)', () => {
  const pick = (extra: Record<string, unknown>) => two({ key: 'main', kind: 'teams', prompt: 'Pick your teams', durationMs: null, form: { split: { kind: 'count', teams: 2 }, formation: 'random' }, ...extra });

  it('shows its steps before the teams are made, then the teams, then its steps after the final teams', async () => {
    const f = await fixture(2, pick({ before: { title: true }, after: { scores: true, custom: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).step).toMatchObject({ side: 'before', name: 'title' });
    // Nobody changes the teams while a step shows.
    await expect(hostCommand(f, 'teams.shuffle', { stageRunId })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.explained', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).teams?.forming).toBe(true);
    await hostCommand(f, 'teams.confirm', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'scores' });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ side: 'after', name: 'custom' });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).kind).toBe('info');
  });

  it('Skip steps goes to making the teams; no “who got it right” or points after it', async () => {
    const f = await fixture(1, pick({ before: { title: true, scores: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.skipSteps', { stageRunId });
    expect((await view(f)).step).toBeUndefined();
    expect((await view(f)).teams?.forming).toBe(true);
    expect(() => pick({ after: { right: true } })).toThrow();
  });
});

describe('step settings', () => {
  it('a title card and Who got it right carry their settings to the screens; `true` keeps the standard', async () => {
    const f = await fixture(1, quiz({ before: { title: { text: 'Lightning', line: 'Phones ready' } }, after: { right: { order: 'points', times: false }, leader: true } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    expect((await view(f)).step).toMatchObject({ name: 'title', title: { text: 'Lightning', line: 'Phones ready' } });
    await hostCommand(f, 'stage.explained', { stageRunId });
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'right', right: { order: 'points', times: false } });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).not.toHaveProperty('right');
  });

  it('the author’s own slides play one by one, each with its own texts (owner, 16 Dec 2026: as many as wanted)', async () => {
    const slide = (key: string, text: string) => ({ textBoxes: [{ key, text, placement: { x: 50, y: 50, width: 60 } }] });
    const f = await fixture(1, quiz({ after: { points: true, custom: [slide('one', 'Drinks break'), true, slide('three', 'Back in 5')] } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).sceneSteps).toEqual({ before: [], after: ['points', 'custom', 'custom', 'custom'] });
    expect((await view(f)).step).toMatchObject({ name: 'points', index: 0 });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'custom', index: 1, custom: slide('one', 'Drinks break') });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'custom', index: 2, custom: {} });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'custom', index: 3, custom: slide('three', 'Back in 5') });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).kind).toBe('info');
  });

  it('a step’s own heading, line and text boxes reach the screens on that step only (owner, 16 Dec 2026)', async () => {
    const box = { key: 'n', text: 'Drinks on the winner!', placement: { x: 50, y: 88, width: 50 } };
    const f = await fixture(1, quiz({ after: { points: true, leader: { heading: 'Top dog', line: 'Halfway there', textBoxes: [box] } } }));
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    await hostCommand(f, 'stage.close', { stageRunId });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'points' });
    expect((await view(f)).step).not.toHaveProperty('own');
    await hostCommand(f, 'stage.advance', { stageRunId });
    expect((await view(f)).step).toMatchObject({ name: 'leader', own: { heading: 'Top dog', line: 'Halfway there', textBoxes: [box] } });
  });

  it('games saved with the switches (`true`) still load, and a setting that is not one is refused', () => {
    expect(quiz({ before: { title: true, scores: true }, after: { right: true, points: true, scores: true, leader: true } }).nodes[0]!.stages[0]!.before).toEqual({ title: true, scores: true });
    expect(() => quiz({ after: { right: { order: 'slowest' } } })).toThrow();
    expect(() => quiz({ after: { points: { order: 'fastest' } } })).toThrow();
    expect(() => quiz({ after: { scores: { heading: 'x'.repeat(61) } } })).toThrow();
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
