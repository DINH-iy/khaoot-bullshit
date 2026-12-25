import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition, type GameDefinition } from '../../../src/game/definition.js';
import { READY_MS } from '../../../src/game/explain.js';
import { createGameService } from '../../../src/game/service.js';
import { ACCEPTANCE_GRACE_MS, SETTLE_MS, closeExpiredStages } from '../../../src/game/timing.js';
import { readSessionView } from '../../../src/game/views.js';
import { readMinigameRun } from '../../../src/minigames/shared/rules.js';
import { arcadeDefinition, territoryDefinition } from '../../../src/arcade/definition.js';
import { db, fixture, prisma } from '../game-fixture.js';

// How it works before a duel's betting, and once per game for Territory (canvas page 58, step 11.4).
afterAll(async () => { await db.close(); });
const BETTING = 20_000; const OVER = ACCEPTANCE_GRACE_MS + SETTLE_MS;

async function world(players: number, definition: GameDefinition) {
  let now = Date.now(); const clock = () => new Date(now);
  let service = createGameService(prisma, undefined, clock); const f = await fixture(players, definition);
  const player = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  const host = async (type: string, extra: Record<string, unknown> = {}) => {
    const { revision } = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: revision, type, ...extra });
  };
  const run = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
  const onStage = async (type: string, extra: Record<string, unknown> = {}) => host(type, { stageRunId: (await run()).id, ...extra });
  const send = async (index: number, type: string, extra: Record<string, unknown> = {}) => service.execute(player(index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type, stageRunId: (await run()).id, ...extra });
  return { f, host, onStage, send, run, ready: (index: number) => send(index, 'stage.understood'), advance: (ms: number) => { now += ms; }, now: () => now,
    everyone: async () => { for (let index = 0; index < players; index += 1) await send(index, 'stage.understood'); },
    view: async (index = 0) => (await readSessionView(prisma, player(index), f.sessionId, clock)).stage!, sweep: () => closeExpiredStages(prisma, service, clock),
    /** The server restarts: nothing it knew by heart is left. */ restart: () => { service = createGameService(prisma, undefined, clock); } };
}
const duel = (extra: Record<string, unknown> = {}) => parseDefinition({ formatVersion: 2, title: 'Duel', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [{ key: 'main', kind: 'duel', prompt: 'Rock paper scissors',
  durationMs: BETTING, betMilli: '1000', pick: 'random', contest: { kind: 'game', game: 'rps', settings: { firstTo: 2 } }, ...extra }] }] });

describe('how it works before a duel', () => {
  it('a duel that does not ask for it (every saved one) starts betting at once, as before; so does one the host judges', async () => {
    for (const definition of [duel(), duel({ ready: false }), duel({ ready: true, contest: { kind: 'host' } })]) {
      const w = await world(4, definition); await w.host('session.start');
      const stage = await w.view();
      expect(stage.explain).toBeNull(); expect(stage.duel!.duelistIds).toHaveLength(2); expect(stage.eligibleCount).toBe(2);
      expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(BETTING);
    }
  });

  it('explains first: nobody is drawn, no bet and no pair is taken; when everyone is ready the betting gets its whole time', async () => {
    const w = await world(4, duel({ ready: true })); await w.host('session.start');
    const stage = await w.view();
    expect(stage).toMatchObject({ status: 'ACTIVE', eligibleCount: 4, explain: { text: null, readyIds: [], auto: true, readyMs: READY_MS }, duel: { duelistIds: null, contest: { kind: 'game', game: 'rps', view: null, firstTo: 2 } } });
    expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(READY_MS);
    const [a, b] = w.f.players.map(player => player.id);
    await expect(w.onStage('duel.pick', { playerIds: [a, b] })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(w.onStage('duel.decide', { winnerId: a })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(w.send(2, 'submission.submit', { value: { kind: 'bet', playerId: a } })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    w.advance(6000); await w.everyone();
    const betting = await w.view(); const pair = betting.duel!.duelistIds!;
    expect(betting.explain).toBeNull(); expect(new Set(pair).size).toBe(2); expect(betting.eligibleCount).toBe(2);
    expect(Date.parse(betting.deadlineAt!) - w.now()).toBe(BETTING);
    const better = w.f.players.findIndex(player => !pair.includes(player.id));
    await w.send(better, 'submission.submit', { value: { kind: 'bet', playerId: pair[0] } });
    // Once that time is up the match is on.
    w.advance(BETTING + OVER); await w.sweep();
    expect((await w.view()).status).toBe('CLOSED');
    await w.send(w.f.players.findIndex(player => player.id === pair[0]), 'duel.move', { move: { game: 'rps', pick: 'rock' } });
  });

  it('nobody ready: the betting starts after 15 s, with someone who came in meanwhile and without someone who left', async () => {
    const w = await world(4, duel({ ready: true })); await w.host('session.start');
    await prisma.sessionPlayer.update({ where: { id: w.f.players[0]!.id }, data: { leftAt: new Date() } });
    w.advance(READY_MS - 1); await w.sweep(); expect((await w.view(1)).explain).not.toBeNull();
    w.advance(1 + OVER); await w.sweep();
    const stage = await w.view(1);
    expect(stage.explain).toBeNull(); expect(stage.status).toBe('ACTIVE'); expect(stage.duel!.duelistIds).not.toContain(w.f.players[0]!.id); expect(stage.eligibleCount).toBe(1);
  });

  it('the host starts it sooner; a pause and a restarted server keep it where it was', async () => {
    const w = await world(3, duel({ ready: true })); await w.host('session.start');
    w.advance(4000); await w.ready(0); await w.host('session.pause'); w.restart();
    w.advance(60_000); await w.sweep();
    expect(await w.view()).toMatchObject({ pausedRemainingMs: READY_MS - 4000, explain: { readyIds: [w.f.players[0]!.id] }, duel: { duelistIds: null } });
    await expect(w.ready(1)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('session.resume');
    expect(Date.parse((await w.view()).deadlineAt!) - w.now()).toBe(READY_MS - 4000);
    await w.onStage('stage.explained');
    const stage = await w.view(); expect(stage.explain).toBeNull(); expect(stage.duel!.duelistIds).not.toBeNull(); expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(BETTING);
  });

  it('with the host’s own pair: the pair is picked after it, and then the betting time runs', async () => {
    const w = await world(3, duel({ ready: true, pick: 'host' })); await w.host('session.start'); await w.everyone();
    expect(await w.view()).toMatchObject({ explain: null, deadlineAt: null, eligibleCount: 0, duel: { duelistIds: null } });
    await w.onStage('duel.pick', { playerIds: [w.f.players[0]!.id, w.f.players[1]!.id] });
    const stage = await w.view(); expect(stage.eligibleCount).toBe(1); expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(BETTING);
  });

  it('steps before the duel come first', async () => {
    const w = await world(2, duel({ ready: true, before: { title: true } })); await w.host('session.start');
    expect((await w.view()).deadlineAt).toBeNull();
    await w.onStage('stage.explained');
    const stage = await w.view(); expect(stage.explain).toMatchObject({ auto: true }); expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(READY_MS);
  });

  it('pool between two teams: explained first, then straight to the match with its own clock', async () => {
    const w = await world(4, parseDefinition({ formatVersion: 2, title: 'Pool', startNodeKey: 'a', edges: [{ key: 'e', from: 'a', to: 'b' }], nodes: [
      { key: 'a', stages: [{ key: 'main', kind: 'teams', prompt: 'Teams', durationMs: null, form: { split: { kind: 'count', teams: 2 }, formation: 'random' } }] },
      { key: 'b', stages: [{ key: 'main', kind: 'duel', prompt: 'Pool', durationMs: null, betMilli: '0', pick: 'teams', ready: true, matchSeconds: 60, contest: { kind: 'game', game: 'eight-ball' } }] }] }));
    await w.host('session.start'); await w.onStage('teams.confirm'); await w.onStage('stage.advance');
    expect(await w.view()).toMatchObject({ status: 'ACTIVE', eligibleCount: 4, explain: { auto: true }, duel: { duelistIds: null } });
    await w.everyone();
    const stage = await w.view(); expect(stage).toMatchObject({ status: 'CLOSED', revealed: false, explain: null, duel: { pick: 'teams' } });
    expect(stage.duel!.teamIds).toHaveLength(2); expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(60_000);
  });

  it('the arcade explains a duel the first time, not when it is played again', async () => {
    const first = await world(2, arcadeDefinition('tictactoe', null)); await first.host('session.start'); expect((await first.view()).explain).toMatchObject({ auto: true });
    const again = await world(2, arcadeDefinition('tictactoe', null, undefined, false)); await again.host('session.start'); expect((await again.view()).explain).toBeNull();
  });
});

const round = (key: string, extra: Record<string, unknown> = {}) => ({ key, stages: [{ key: 'main', kind: 'minigame', prompt: 'Tap race', durationMs: 10_000, game: 'tap-race', after: { territory: true },
  play: { kind: 'teams', lineup: key === 'a' ? { kind: 'reform', form: { split: { kind: 'count', teams: 2 }, formation: 'random' }, carryover: 'fresh' } : { kind: 'game' }, answers: 'everyone', points: 'both' }, ...extra }] });
const territory = (settings: Record<string, unknown>, extra: Record<string, unknown> = {}) => parseDefinition({ formatVersion: 2, title: 'Land', startNodeKey: 'a', edges: [{ key: 'e', from: 'a', to: 'b' }], territory: { map: 'europe', ...settings }, nodes: [round('a', extra), round('b')] });

describe('how Territory works, once per game', () => {
  const next = async (w: Awaited<ReturnType<typeof world>>) => { await w.onStage('stage.close'); for (let step = 0; step < 8 && (await w.run()).nodeKey === 'a'; step += 1) await w.onStage('stage.advance'); };

  it('comes after the teams and before the round’s own moment, and never again, also after a restart', async () => {
    const w = await world(4, territory({ ready: true, who: 'turns', battles: false, regionBonus: 200 })); await w.host('session.start');
    // Teams first: its clock waits for them.
    expect((await w.view()).deadlineAt).toBeNull();
    await expect(w.ready(0)).resolves.toBeTruthy();
    await w.onStage('teams.confirm');
    const stage = await w.view();
    expect(stage.explain).toEqual({ text: null, readyIds: [w.f.players[0]!.id], auto: true, readyMs: READY_MS, territory: { who: 'turns', battles: false, region: 200 } });
    expect(Date.parse(stage.deadlineAt!) - w.now()).toBe(READY_MS);
    w.restart(); await w.everyone();
    // Then the minigame's own Ready moment, with nobody ready yet and its own 15 s.
    const own = await w.view(); expect(own.explain).toEqual({ text: null, readyIds: [], auto: true, readyMs: READY_MS }); expect(Date.parse(own.deadlineAt!) - w.now()).toBe(READY_MS);
    expect(readMinigameRun((await w.run()).presentation)).toBeNull();
    await w.everyone(); expect((await w.view()).explain).toBeNull(); expect(readMinigameRun((await w.run()).presentation)).not.toBeNull();
    await next(w);
    expect((await w.run()).nodeKey).toBe('b'); const second = await w.view(); expect(second.explain).toMatchObject({ auto: true }); expect(second.explain).not.toHaveProperty('territory');
  });

  it('is over after 15 s or by the host; a round without its own explanation then starts', async () => {
    const w = await world(2, territory({ ready: true }, { ready: false })); await w.host('session.start'); await w.onStage('teams.confirm');
    w.advance(READY_MS + OVER); await w.sweep();
    expect((await w.view()).explain).toBeNull(); expect(readMinigameRun((await w.run()).presentation)).not.toBeNull();
    const own = await world(2, territory({ ready: true }, { explain: { text: 'Tap!' } })); await own.host('session.start'); await own.onStage('teams.confirm');
    await own.onStage('stage.explained');
    // The maker's own text waits for the host, untimed.
    const stage = await own.view(); expect(stage.explain).toMatchObject({ text: 'Tap!', readyIds: [] }); expect(stage.explain).not.toHaveProperty('territory'); expect(stage.deadlineAt).toBeNull();
  });

  it('a game that does not ask for it (every saved one) never shows it', async () => {
    const w = await world(2, territory({})); await w.host('session.start'); await w.onStage('teams.confirm');
    expect((await w.view()).explain).toEqual({ text: null, readyIds: [], auto: true, readyMs: READY_MS });
  });

  it('the arcade explains Territory before its first turn, then the question starts; not when it is played again', async () => {
    const w = await world(4, territoryDefinition({}, { count: 2, formation: 'random' }, null)); await w.host('session.start'); await w.onStage('teams.confirm');
    expect((await w.view()).explain).toMatchObject({ territory: { who: 'best' } });
    await w.everyone(); expect((await w.view()).explain).toBeNull();
    const again = await world(4, territoryDefinition({}, { count: 2, formation: 'random' }, null, false)); await again.host('session.start'); await again.onStage('teams.confirm');
    expect((await again.view()).explain).toBeNull();
  });
});
