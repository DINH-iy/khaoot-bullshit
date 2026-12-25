import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { READY_MS } from '../../../src/game/explain.js';
import { createGameService } from '../../../src/game/service.js';
import { ACCEPTANCE_GRACE_MS, SETTLE_MS, closeExpiredStages } from '../../../src/game/timing.js';
import { readSessionView } from '../../../src/game/views.js';
import { readMinigameRun } from '../../../src/minigames/shared/rules.js';
import { db, fixture, prisma } from '../game-fixture.js';

// The Ready moment (game kit, step 5.1): a minigame opens with How to play; play starts when every player
// has tapped "I'm ready", or READY_MS after the scene opened, or when the host starts it.
afterAll(async () => { await db.close(); });
const tapRace = (extra: Record<string, unknown> = {}) => parseDefinition({ formatVersion: 2, title: 'Ready', startNodeKey: 'a', edges: [],
  nodes: [{ key: 'a', stages: [{ key: 'main', kind: 'minigame', prompt: 'Tap race', durationMs: 10_000, game: 'tap-race', ...extra }] }] });

async function world(players: number, definition = tapRace()) {
  let now = Date.now();
  const clock = () => new Date(now);
  const service = createGameService(prisma, undefined, clock);
  const f = await fixture(players, definition);
  const host = async (type: string, extra: Record<string, unknown> = {}) => {
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type, ...extra });
  };
  const stageRunId = (await host('session.start')).stageRunId!;
  const player = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  return { f, host, stageRunId, player, advance: (ms: number) => { now += ms; },
    ready: (index: number) => service.execute(player(index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.understood', stageRunId }),
    stage: () => prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } }),
    view: (index: number) => readSessionView(prisma, player(index), f.sessionId, clock),
    sweep: () => closeExpiredStages(prisma, service, clock) };
}
const started = async (w: Awaited<ReturnType<typeof world>>) => readMinigameRun((await w.stage()).presentation) !== null;

describe('the Ready moment before a minigame', () => {
  it('opens with How to play and a 15 s clock; the last player to tap ready starts the countdown', async () => {
    const w = await world(2);
    const opened = await w.stage();
    expect(await started(w)).toBe(false);
    expect(opened.deadlineAt!.getTime() - opened.openedAt.getTime()).toBe(READY_MS);
    expect((await w.view(0)).stage!.explain).toEqual({ text: null, readyIds: [], auto: true, readyMs: READY_MS });
    await w.ready(0); await w.ready(0);
    expect(await started(w)).toBe(false);
    expect((await w.view(1)).stage!.explain!.readyIds).toEqual([w.f.players[0]!.id]);
    await w.ready(1);
    // Everyone is ready: the explanation goes, the minigame's own countdown and clock run from now.
    expect(await started(w)).toBe(true);
    const view = (await w.view(0)).stage!;
    expect(view.explain).toBeNull();
    // The clock lasts until the play ends (3-2-1, then 10 s): the phones' last results still count.
    expect((await w.stage()).deadlineAt!.getTime()).toBe(Date.parse(view.minigame!.startsAt!) + 10_000);
  });

  it('starts by itself after 15 s, ready or not, and never before', async () => {
    const w = await world(3);
    await w.ready(0);
    w.advance(READY_MS - 1);
    await w.sweep();
    expect(await started(w)).toBe(false);
    w.advance(1 + ACCEPTANCE_GRACE_MS + SETTLE_MS);
    await w.sweep();
    expect(await started(w)).toBe(true);
    // Starting is not closing: the round plays on.
    expect((await w.stage()).status).toBe('ACTIVE');
  });

  it('a pause freezes the 15 s and the ready taps', async () => {
    const w = await world(2);
    w.advance(5_000);
    await w.host('session.pause');
    expect((await w.stage()).pausedRemainingMs).toBe(READY_MS - 5_000);
    await expect(w.ready(0)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    w.advance(60_000); await w.sweep();
    expect(await started(w)).toBe(false);
    await w.host('session.resume');
    w.advance(READY_MS - 5_000 + ACCEPTANCE_GRACE_MS + SETTLE_MS); await w.sweep();
    expect(await started(w)).toBe(true);
  });

  it('the host can start it sooner', async () => {
    const w = await world(2);
    await w.host('stage.explained', { stageRunId: w.stageRunId });
    expect(await started(w)).toBe(true);
    await expect(w.ready(0)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('is skipped with ready: false, and a scene with its own explanation waits for the host instead', async () => {
    const off = await world(1, tapRace({ ready: false }));
    expect(await started(off)).toBe(true);
    const explained = await world(1, tapRace({ explain: { text: 'Tap!' } }));
    expect((await explained.view(0)).stage!.explain).toMatchObject({ text: 'Tap!', readyIds: [] });
    expect((await explained.stage()).deadlineAt).toBeNull();
    await explained.ready(0);
    expect(await started(explained)).toBe(false);
  });

  it('only players can say they are ready', async () => {
    const w = await world(2);
    await expect(w.host('stage.understood', { stageRunId: w.stageRunId })).rejects.toBeTruthy();
    expect(await started(w)).toBe(false);
  });
});
