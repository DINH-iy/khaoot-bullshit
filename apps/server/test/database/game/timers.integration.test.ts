import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { revealDueStages } from '../../../src/game/auto-reveal.js';
import { createGameService } from '../../../src/game/service.js';
import { ACCEPTANCE_GRACE_MS, SETTLE_MS, closeExpiredStages } from '../../../src/game/timing.js';
import { readSessionView } from '../../../src/game/views.js';
import { ROUND_CARD_MS } from '../../../src/game/rounds.js';
import { answer, db, fixture, prisma } from '../game-fixture.js';

const DURATION = 20_000;
const timed = parseDefinition({
  formatVersion: 1, title: 'Timed', startNodeKey: 'quiz',
  nodes: [
    { key: 'quiz', stages: [{ key: 'answer', kind: 'collect', prompt: 'Capital?', durationMs: DURATION,
      input: { kind: 'choice', options: [{ key: 'sydney', label: 'Sydney' }, { key: 'canberra', label: 'Canberra' }] },
      scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' } }] },
    { key: 'challenge', stages: [{ key: 'perform', kind: 'challenge', prompt: 'Perform', durationMs: null, maxAwardMilli: '5000' }] },
  ],
  edges: [{ key: 'quiz-to-challenge', from: 'quiz', to: 'challenge' }],
});
// A controlled server clock: deadline rules are exercised at exact milliseconds.
async function world(players = 2, definition = timed) {
  let now = Date.now();
  const clock = () => new Date(now);
  const service = createGameService(prisma, undefined, clock);
  const f = await fixture(players, definition);
  const host = async (type: string, extra: Record<string, unknown> = {}) => {
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type, ...extra });
  };
  const player = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  const stageRunId = (await host('session.start')).stageRunId!;
  const stage = () => prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } });
  const timer = (change: Record<string, unknown>) => host('stage.timer', { stageRunId, change });
  return { f, service, clock, host, player, stageRunId, stage, timer, start: now, advance: (ms: number) => { now += ms; }, at: () => now,
    submit: (index: number, choice = 'canberra') => service.execute(player(index), answer(f.sessionId, stageRunId, choice)),
    sweep: () => closeExpiredStages(prisma, service, clock) };
}
afterAll(async () => { await db.close(); });

describe('timed stages', () => {
  it('waits for each challenge judgment before auto-reveal', async () => {
    const w = await world(2, { ...timed, autoRevealSeconds: 0 });
    await w.host('stage.close', { stageRunId: w.stageRunId });
    const stageRunId = (await w.host('stage.advance', { stageRunId: w.stageRunId })).stageRunId!;
    await w.host('stage.close', { stageRunId });
    const revealed = async () => (await readSessionView(prisma, w.player(0), w.f.sessionId, w.clock)).stage?.revealed;
    const backoff = new Map<string, number>();
    const sweep = () => revealDueStages(prisma, w.service, backoff, w.clock());
    await sweep();
    expect(await revealed()).toBe(false);
    await w.host('stage.judge', { stageRunId, playerId: w.f.players[0]!.id, amountMilli: '5000' });
    w.advance(1100);
    await sweep();
    expect(await revealed()).toBe(false);
    await w.host('stage.judge', { stageRunId, playerId: w.f.players[1]!.id, amountMilli: '0' });
    w.advance(1100);
    await sweep();
    expect(await revealed()).toBe(true);
  });

  it('starts the drawing countdown after the explanation and preserves it across pause', async () => {
    const definition = parseDefinition({
      formatVersion: 1, title: 'Countdown', startNodeKey: 'draw', edges: [],
      nodes: [{ key: 'draw', stages: [{ key: 'pic', kind: 'collect', prompt: 'Draw', durationMs: DURATION,
        input: { kind: 'drawing', maxStrokes: 50 }, scoring: { kind: 'none' }, explain: { text: 'Draw a tree' }, countdownSeconds: 5,
      }] }],
    });
    const w = await world(1, definition);
    const playerView = async () => (await readSessionView(prisma, w.player(0), w.f.sessionId, w.clock)).stage!;
    expect((await playerView()).countdownUntil).toBeUndefined();
    expect((await w.stage()).deadlineAt).toBeNull();
    w.advance(7000);
    await w.host('stage.explained', { stageRunId: w.stageRunId });
    expect((await playerView()).countdownUntil).toBe(new Date(w.at() + 5000).toISOString());
    expect((await w.stage()).deadlineAt?.getTime()).toBe(w.at() + 5000 + DURATION);
    await expect(w.service.execute(w.player(0), {
      formatVersion: 1, type: 'submission.submit', sessionId: w.f.sessionId, commandId: randomUUID(),
      stageRunId: w.stageRunId, value: { kind: 'drawing', assetId: randomUUID() },
    })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    w.advance(2000);
    await w.host('session.pause');
    w.advance(14000);
    await w.host('session.resume');
    expect((await playerView()).countdownUntil).toBe(new Date(w.at() + 3000).toISOString());
    expect((await w.stage()).deadlineAt?.getTime()).toBe(w.at() + 3000 + DURATION);
  });

  it('gives a drawing round more grace, so a drawing sent when time runs out still counts', async () => {
    let now = Date.now(); const clock = () => new Date(now); const service = createGameService(prisma, undefined, clock);
    const f = await fixture(1, parseDefinition({ formatVersion: 1, title: 'Draw', startNodeKey: 'draw', nodes: [{ key: 'draw', stages: [{ key: 'pic', kind: 'collect', prompt: 'Draw', durationMs: DURATION, input: { kind: 'drawing', maxStrokes: 50 }, scoring: { kind: 'none' } }] }], edges: [] }));
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    const stageRunId = (await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'session.start' })).stageRunId!;
    const send = () => service.execute({ role: 'player', playerId: f.players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'drawing', assetId: randomUUID() } });
    // 2.5 seconds late is still on time for a drawing (this one fails only because its picture was never stored)…
    now += DURATION + 2500;
    await expect(send()).rejects.not.toMatchObject({ code: 'TOO_LATE' });
    // …and the round is not closed yet, even though a quiz would be.
    await closeExpiredStages(prisma, service, clock);
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } })).status).toBe('ACTIVE');
    now += 1000;
    await expect(send()).rejects.toMatchObject({ code: 'TOO_LATE' });
    await closeExpiredStages(prisma, service, clock);
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } })).status).toBe('CLOSED');
  });

  it('accepts answers through the grace period by server receipt time, then closes after the settle delay', async () => {
    const w = await world();
    expect((await w.stage()).deadlineAt?.getTime()).toBe(w.start + DURATION);
    const view = await readSessionView(prisma, w.player(0), w.f.sessionId, w.clock);
    expect(view.stage).toMatchObject({ deadlineAt: new Date(w.start + DURATION).toISOString(), pausedRemainingMs: null });
    expect(view.serverTime).toBe(new Date(w.start).toISOString());

    w.advance(DURATION + ACCEPTANCE_GRACE_MS);
    await expect(w.submit(0)).resolves.toMatchObject({ type: 'submission.submit' });
    w.advance(1);
    await expect(w.submit(1)).rejects.toMatchObject({ code: 'TOO_LATE' });
    expect(await prisma.submission.count({ where: { stageRunId: w.stageRunId } })).toBe(1);

    // Nobody, including the automatic closer, can end the stage before it is due.
    const timeout = { formatVersion: 1, commandId: randomUUID(), sessionId: w.f.sessionId, type: 'stage.timeout', stageRunId: w.stageRunId };
    await expect(w.service.execute(w.f.host, timeout)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(w.service.execute(w.player(1), { ...timeout, commandId: randomUUID() })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await w.sweep();
    expect((await w.stage()).status).toBe('ACTIVE');
    // Results stay hidden until acceptance has really ended.
    expect((await readSessionView(prisma, w.player(1), w.f.sessionId, w.clock)).standings).toEqual([]);

    w.advance(SETTLE_MS - 1);
    await w.sweep();
    expect(await w.stage()).toMatchObject({ status: 'CLOSED', deadlineAt: null, closedAt: new Date(w.at()) });
    await w.sweep();
    expect(await prisma.auditEvent.count({ where: { sessionId: w.f.sessionId, kind: 'stage.timeout' } })).toBe(1);
    await w.host('stage.reveal', { stageRunId: w.stageRunId });
    expect((await readSessionView(prisma, w.player(1), w.f.sessionId, w.clock)).standings).toEqual([{ playerId: w.f.players[0]!.id, amountMilli: '10000' }]);
    expect(await prisma.scoreEntry.count({ where: { sessionId: w.f.sessionId } })).toBe(1);
  });

  it('numbers rounds in the order played, shows the round card first and starts the clock after it; the host can skip the card', async () => {
    const quizStage = (key: string, extra: object = {}) => ({ key, stages: [{ key: 'q', kind: 'collect', prompt: `Question ${key}`, durationMs: DURATION,
      input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' }, ...extra }] });
    const rounds = parseDefinition({ formatVersion: 1, title: 'Rounds', startNodeKey: 'intro',
      nodes: [{ key: 'intro', stages: [{ key: 'hi', kind: 'info', title: 'Hi', prompt: 'Welcome', durationMs: null }] },
        quizStage('one', { newRound: { name: 'Music' } }), quizStage('two'), quizStage('three', { newRound: {} })],
      edges: [{ key: 'e1', from: 'intro', to: 'one' }, { key: 'e2', from: 'one', to: 'two' }, { key: 'e3', from: 'two', to: 'three' }] });
    const w = await world(1, rounds);
    const view = async () => (await readSessionView(prisma, w.player(0), w.f.sessionId)).stage!;
    // Before the first round: no round.
    expect((await view()).round).toBeUndefined();
    const next = async () => {
      const current = await prisma.stageRun.findFirstOrThrow({ where: { sessionId: w.f.sessionId }, orderBy: { number: 'desc' } });
      if (current.status === 'ACTIVE') await w.host('stage.close', { stageRunId: current.id });
      if (current.status === 'ACTIVE' && current.nodeKey !== 'intro') await w.host('stage.reveal', { stageRunId: current.id });
      await w.host('stage.advance', { stageRunId: current.id });
      return prisma.stageRun.findFirstOrThrow({ where: { sessionId: w.f.sessionId }, orderBy: { number: 'desc' } });
    };
    // Round 1 · Music: the card shows first, the clock has the card's seconds on top.
    const one = await next();
    expect(await view()).toMatchObject({ round: { number: 1, name: 'Music' }, roundCardUntil: new Date(w.at() + ROUND_CARD_MS).toISOString() });
    expect(one.deadlineAt!.getTime()).toBe(w.at() + ROUND_CARD_MS + DURATION);
    // The host skips the card: it is gone everywhere, the clock stays.
    await w.host('stage.skipRoundCard', { stageRunId: one.id });
    expect((await view()).roundCardUntil).toBeUndefined();
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: one.id } })).deadlineAt).toEqual(one.deadlineAt);
    // The next scene stays in round 1, without a card and without the extra seconds.
    const two = await next();
    expect(await view()).toMatchObject({ round: { number: 1, name: 'Music' } });
    expect((await view()).roundCardUntil).toBeUndefined();
    expect(two.deadlineAt!.getTime()).toBe(w.at() + DURATION);
    // Round 2, without a name.
    await next();
    expect((await view()).round).toEqual({ number: 2 });
    // A scene that does not start a round cannot skip a card.
    await expect(w.host('stage.skipRoundCard', { stageRunId: two.id })).rejects.toBeTruthy();
  });

  it('starts a round with a Round scene: no extra card, the round lasts until the next Round scene, and one that moves on by itself does', async () => {
    const quizStage = (key: string) => ({ key, stages: [{ key: 'q', kind: 'collect', prompt: `Question ${key}`, durationMs: DURATION,
      input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' } }] });
    const roundScene = (key: string, newRound: object, durationMs: number | null) => ({ key, stages: [{ key: 'main', kind: 'info', title: 'Round', prompt: 'Get ready!', durationMs, newRound }] });
    const rounds = parseDefinition({ formatVersion: 1, title: 'Rounds', startNodeKey: 'r1',
      nodes: [roundScene('r1', { name: 'Music' }, null), quizStage('one'), roundScene('r2', { final: true, auto: true }, 5000), quizStage('two')],
      edges: [{ key: 'e1', from: 'r1', to: 'one' }, { key: 'e2', from: 'one', to: 'r2' }, { key: 'e3', from: 'r2', to: 'two' }] });
    const w = await world(1, rounds);
    const view = async () => (await readSessionView(prisma, w.player(0), w.f.sessionId)).stage!;
    const latest = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: w.f.sessionId }, orderBy: { number: 'desc' } });
    // The Round scene is the intro itself: round 1, no round card on top, and it waits for the host.
    expect(await view()).toMatchObject({ kind: 'info', round: { number: 1, name: 'Music' }, roundIntro: {} });
    expect((await view()).roundCardUntil).toBeUndefined();
    w.advance(60_000); await w.sweep();
    expect((await latest()).id).toBe(w.stageRunId);
    await w.host('stage.advance', { stageRunId: w.stageRunId });
    // The question after it stays in round 1, with its own clock (no card seconds).
    const one = await latest();
    expect(await view()).toMatchObject({ kind: 'collect', round: { number: 1, name: 'Music' } });
    expect(one.deadlineAt!.getTime()).toBe(w.at() + DURATION);
    await w.host('stage.close', { stageRunId: one.id }); await w.host('stage.reveal', { stageRunId: one.id }); await w.host('stage.advance', { stageRunId: one.id });
    // The final round: round 2 (the name does not carry over), and it moves on by itself when its seconds are up.
    const r2 = await latest();
    expect(await view()).toMatchObject({ round: { number: 2, final: true }, roundIntro: { final: true, auto: true } });
    w.advance(4000); await w.sweep();
    expect((await latest()).id).toBe(r2.id);
    w.advance(1000 + ACCEPTANCE_GRACE_MS + SETTLE_MS); await w.sweep();
    expect(await latest()).toMatchObject({ nodeKey: 'two', status: 'ACTIVE' });
    expect(await prisma.stageRun.findUniqueOrThrow({ where: { id: r2.id } })).toMatchObject({ status: 'CLOSED' });
    // The scenes of the final round know it is the final one.
    expect((await view()).round).toEqual({ number: 2, final: true });
  });

  it('lets the host replay a round graphic on every screen, never an own-design Round scene or a question', async () => {
    const quizStage = { key: 'one', stages: [{ key: 'q', kind: 'collect', prompt: 'Question', durationMs: DURATION,
      input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' } }] };
    const rounds = parseDefinition({ formatVersion: 1, title: 'Replay', startNodeKey: 'r1',
      nodes: [{ key: 'r1', stages: [{ key: 'main', kind: 'info', title: 'Round', prompt: 'Get ready!', durationMs: null, newRound: { graphic: 'slam' } }] }, quizStage,
        { key: 'r2', stages: [{ key: 'main', kind: 'info', title: 'Round', prompt: 'Own', durationMs: null, newRound: { style: 'own' } }] }],
      edges: [{ key: 'e1', from: 'r1', to: 'one' }, { key: 'e2', from: 'one', to: 'r2' }] });
    const w = await world(1, rounds);
    const view = async () => (await readSessionView(prisma, w.player(0), w.f.sessionId)).stage!;
    const latest = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: w.f.sessionId }, orderBy: { number: 'desc' } });
    expect((await view()).roundIntro?.replay).toBeUndefined();
    await w.host('stage.replayGraphic', { stageRunId: w.stageRunId });
    expect((await view()).roundIntro).toMatchObject({ graphic: 'slam', replay: 1 });
    await w.host('stage.replayGraphic', { stageRunId: w.stageRunId });
    expect((await view()).roundIntro?.replay).toBe(2);
    await w.host('stage.advance', { stageRunId: w.stageRunId });
    const one = await latest();
    await expect(w.host('stage.replayGraphic', { stageRunId: one.id })).rejects.toBeTruthy();
    await w.host('stage.close', { stageRunId: one.id }); await w.host('stage.reveal', { stageRunId: one.id }); await w.host('stage.advance', { stageRunId: one.id });
    await expect(w.host('stage.replayGraphic', { stageRunId: (await latest()).id })).rejects.toBeTruthy();
  });

  it('lets a challenge clock wait for the host: no clock when it opens, then Start the clock runs it and nothing waits any more', async () => {
    const hostClock = parseDefinition({ formatVersion: 1, title: 'Clock', startNodeKey: 'challenge', edges: [],
      nodes: [{ key: 'challenge', stages: [{ key: 'perform', kind: 'challenge', prompt: 'Sing!', durationMs: 60_000, maxAwardMilli: '5000', clockStart: 'host' }] }] });
    const w = await world(1, hostClock);
    expect(await w.stage()).toMatchObject({ status: 'ACTIVE', deadlineAt: null, pausedRemainingMs: null });
    const waiting = (await readSessionView(prisma, w.player(0), w.f.sessionId)).stage!;
    expect(waiting).toMatchObject({ hostClock: true, clockWaitMs: 60_000 });
    // Nothing closes it while it waits.
    w.advance(120_000); await w.sweep();
    expect((await w.stage()).status).toBe('ACTIVE');
    await w.timer({ kind: 'set', ms: 60_000 });
    expect((await w.stage()).deadlineAt?.getTime()).toBe(w.at() + 60_000);
    const running = (await readSessionView(prisma, w.player(0), w.f.sessionId)).stage!;
    expect(running.hostClock).toBe(true); expect(running.clockWaitMs).toBeUndefined();
  });

  it('keeps the host in control: pause freezes the clock and time can be added, replaced or removed', async () => {
    const w = await world();
    w.advance(5000);
    await w.host('session.pause');
    expect(await w.stage()).toMatchObject({ deadlineAt: null, pausedRemainingMs: 15_000 });
    w.advance(10 * 60_000);
    await w.sweep();
    expect((await w.stage()).status).toBe('ACTIVE');
    await w.timer({ kind: 'add', ms: 30_000 });
    expect((await w.stage()).pausedRemainingMs).toBe(45_000);
    expect((await readSessionView(prisma, w.player(0), w.f.sessionId, w.clock)).stage).toMatchObject({ deadlineAt: null, pausedRemainingMs: 45_000 });
    await w.host('session.resume');
    expect(await w.stage()).toMatchObject({ deadlineAt: new Date(w.at() + 45_000), pausedRemainingMs: null });

    await w.timer({ kind: 'set', ms: 10_000 });
    expect((await w.stage()).deadlineAt?.getTime()).toBe(w.at() + 10_000);
    await w.timer({ kind: 'clear' });
    expect(await w.stage()).toMatchObject({ deadlineAt: null, pausedRemainingMs: null });
    w.advance(3_600_000);
    await w.sweep();
    expect((await w.stage()).status).toBe('ACTIVE');
    await expect(w.timer({ kind: 'add', ms: 30_000 })).rejects.toMatchObject({ code: 'INVALID_STATE' });

    // Players cannot touch the clock, and a stale host screen cannot overwrite a newer change.
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: w.f.sessionId } });
    const change = { formatVersion: 1, sessionId: w.f.sessionId, type: 'stage.timer', stageRunId: w.stageRunId, change: { kind: 'set', ms: 1000 } };
    await expect(w.service.execute(w.player(0), { ...change, commandId: randomUUID(), expectedRevision: session.revision })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(w.service.execute(w.f.host, { ...change, commandId: randomUUID(), expectedRevision: session.revision - 1 })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    expect((await w.stage()).deadlineAt).toBeNull();
  });

  it('lets a host extension win over a due automatic close and rescue a clock that ran out during an outage', async () => {
    const w = await world();
    w.advance(DURATION + ACCEPTANCE_GRACE_MS + SETTLE_MS + 5000);
    await expect(w.submit(0)).rejects.toMatchObject({ code: 'TOO_LATE' });
    await w.timer({ kind: 'add', ms: 30_000 });
    await w.sweep();
    expect(await w.stage()).toMatchObject({ status: 'ACTIVE', deadlineAt: new Date(w.at() + 30_000) });
    await expect(w.submit(0)).resolves.toMatchObject({ type: 'submission.submit' });

    // Restart recovery pauses the room; whatever time was lost, the host can restore it.
    w.advance(120_000);
    await w.host('session.pause');
    expect((await w.stage()).pausedRemainingMs).toBe(0);
    await w.timer({ kind: 'set', ms: 15_000 });
    await w.host('session.resume');
    await expect(w.submit(1, 'sydney')).resolves.toMatchObject({ type: 'submission.submit' });
    expect(await prisma.scoreEntry.count({ where: { sessionId: w.f.sessionId } })).toBe(1);
  });

  it('keeps closing other rooms when one room cannot be closed, and retries that room later', async () => {
    const broken = await world(); const healthy = await world();
    for (const w of [broken, healthy]) w.advance(DURATION + ACCEPTANCE_GRACE_MS + SETTLE_MS + 60_000);
    const clock = () => new Date(Math.max(broken.at(), healthy.at()));
    const flaky = { execute: async (actor: Parameters<typeof broken.service.execute>[0], input: unknown) => {
      if ((input as { sessionId: string }).sessionId === broken.f.sessionId) throw new Error('database hiccup');
      return broken.service.execute(actor, input);
    } };
    const backoff = new Map<string, number>();
    const first = await closeExpiredStages(prisma, flaky, clock, backoff);
    expect(first.failed).toBeGreaterThanOrEqual(1);
    expect((await healthy.stage()).status).toBe('CLOSED');
    expect((await broken.stage()).status).toBe('ACTIVE');
    expect(backoff.has(broken.stageRunId)).toBe(true);
    // During the pause the failing room is left alone; afterwards it is retried and closes.
    expect((await closeExpiredStages(prisma, flaky, clock, backoff)).failed).toBe(0);
    const later = () => new Date(clock().getTime() + 31_000);
    await closeExpiredStages(prisma, broken.service, later, backoff);
    expect((await broken.stage()).status).toBe('CLOSED');
  });

  it('reopens a closed stage without duplicate answers or scores, but never a judged one', async () => {
    const w = await world();
    await w.submit(0);
    await w.host('stage.close', { stageRunId: w.stageRunId });
    await w.host('stage.reopen', { stageRunId: w.stageRunId, durationMs: 30_000 });
    expect(await w.stage()).toMatchObject({ status: 'ACTIVE', closedAt: null, deadlineAt: new Date(w.at() + 30_000) });
    expect((await readSessionView(prisma, w.player(1), w.f.sessionId, w.clock)).standings).toEqual([]);
    await expect(w.submit(0)).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    await w.submit(1);
    w.advance(30_000 + ACCEPTANCE_GRACE_MS + SETTLE_MS);
    await w.sweep();
    expect((await w.stage()).status).toBe('CLOSED');
    expect(await prisma.scoreEntry.count({ where: { sessionId: w.f.sessionId } })).toBe(2);
    // Once the answer has been shown, reopening would let people answer knowing it.
    await w.host('stage.reveal', { stageRunId: w.stageRunId });
    await expect(w.host('stage.reopen', { stageRunId: w.stageRunId, durationMs: null })).rejects.toMatchObject({ code: 'INVALID_STATE' });

    const challenge = (await w.host('stage.advance', { stageRunId: w.stageRunId })).stageRunId!;
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: challenge } })).deadlineAt).toBeNull();
    await expect(w.host('stage.reopen', { stageRunId: w.stageRunId, durationMs: null })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('stage.close', { stageRunId: challenge });
    await w.host('stage.judge', { stageRunId: challenge, playerId: w.f.players[0]!.id, amountMilli: '5000' });
    await expect(w.host('stage.reopen', { stageRunId: challenge, durationMs: null })).rejects.toMatchObject({ code: 'ALREADY_JUDGED' });
    expect((await prisma.stageRun.findUniqueOrThrow({ where: { id: challenge } })).status).toBe('CLOSED');
  });

  it('scores an ordering round only for the exact order and never sends the authored order to a phone', async () => {
    const keys = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
    const definition = parseDefinition({ formatVersion: 1, title: 'Order', startNodeKey: 'n', edges: [], nodes: [{ key: 'n', stages: [{ key: 's', kind: 'collect', prompt: 'Sort', durationMs: null,
      input: { kind: 'order', items: keys.map(key => ({ key, label: key.toUpperCase() })) }, scoring: { kind: 'correct-order', correctOrder: keys, awardMilli: '20000' } }] }] });
    const f = await fixture(8, definition); const service = createGameService(prisma);
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    const stageRunId = (await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'session.start' })).stageRunId!;
    const player = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
    const submit = (index: number, order: string[]) => service.execute(player(index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'order', keys: order } });

    const shown = await Promise.all(f.players.map(async (_, index) => { const input = (await readSessionView(prisma, player(index), f.sessionId)).stage!.input!; return input.kind === 'order' ? input.items.map(item => item.key) : []; }));
    for (const order of shown) expect([...order].sort()).toEqual(keys);
    // Eight players do not all receive the answer order (chance of a false failure is below 1e-22).
    expect(shown.some(order => order.join() !== keys.join())).toBe(true);
    expect(new Set(shown.map(order => order.join())).size).toBeGreaterThan(1);
    const again = (await readSessionView(prisma, player(0), f.sessionId)).stage!.input!;
    expect(again.kind === 'order' && again.items.map(item => item.key)).toEqual(shown[0]);
    expect(JSON.stringify(await readSessionView(prisma, player(0), f.sessionId))).not.toContain('correctOrder');

    for (const invalid of [keys.slice(1), [...keys.slice(1), 'k2'], [...keys.slice(1), 'zz'], [...keys, 'k1']]) await expect(submit(0, invalid)).rejects.toMatchObject({ code: expect.stringMatching(/INVALID_(SUBMISSION|COMMAND)/) });
    await expect(service.execute(player(0), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'choice', choiceKey: 'k1' } })).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await submit(0, keys);
    await submit(1, [...keys].reverse());
    await submit(2, ['k2', 'k1', ...keys.slice(2)]);
    await expect(submit(0, keys)).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    const scores = await prisma.scoreEntry.findMany({ where: { sessionId: f.sessionId } });
    expect(scores.map(score => [score.recipientPlayerId, score.amountMilli, score.reason])).toEqual([[f.players[0]!.id, 20000n, 'Correct order']]);
    // Once revealed (page 60): the places each player had right, and nothing about what stood on the wrong ones.
    const revision = async () => (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    for (const type of ['stage.close', 'stage.reveal']) {
      expect(JSON.stringify(await readSessionView(prisma, { role: 'display', sessionId: f.sessionId }, f.sessionId))).not.toContain('"scores"');
      await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: await revision(), type, stageRunId });
    }
    const answer = (await readSessionView(prisma, player(7), f.sessionId)).stage!.reveal!.answer;
    expect(answer).toEqual({ kind: 'order', correctOrder: keys, scores: [[0, [0, 1, 2, 3, 4, 5]], [1, []], [2, [2, 3, 4, 5]]].map(([index, right]) => ({ playerId: f.players[index as number]!.id, teamId: null, right })) });
  });
});
