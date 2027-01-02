import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { tickTogether } from '../../../src/minigames/draw-together/live.js';
import { togetherViews } from '../../../src/minigames/draw-together/notice.js';
import { db, fixture, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const settings = { way: 'paper', sees: 'everything', moving: true, scenes: 1, drawSeconds: 45, choices: 3, guessSeconds: 45, decides: 'host', linesUp: false, points: { gotIt: 10, close: 5, drawersGotIt: 5, drawersClose: 2, bet: 2, linesUp: 3 } };
const definition = parseDefinition({ formatVersion: 2, title: 'Together', startNodeKey: 'a', edges: [],
  nodes: [{ key: 'a', stages: [{ key: 'one', kind: 'minigame', prompt: 'Draw together', ready: false, game: 'draw-together', settings, durationMs: null,
    play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'host' } }, answers: 'everyone', points: 'members' } }] }] });

describe('Draw together notices', () => {
  it('give every phone, move by move, exactly the view a full read gives it', async () => {
    let now = Date.now(); const clock = () => new Date(now); const service = createGameService(prisma, undefined, clock); const f = await fixture(4, definition); const ids = f.players.map(player => player.id);
    const revision = async () => (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    const host = async (type: string, extra: Record<string, unknown> = {}) => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: await revision(), type, ...extra });
    const stageRunId = (await host('session.start')).stageRunId!;
    for (const [index, teamIndex] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await host('teams.assign', { stageRunId, playerId: ids[index], teamIndex });
    await host('teams.confirm', { stageRunId });
    const full = (id: string) => readSessionView(prisma, { role: 'player', playerId: id }, f.sessionId, clock);
    let told = 0; let read = 0; let timed = 0;
    // Every move: the views the phones had before, with the notice put in as use-room.ts does, are the views read after.
    const checked = async <T>(move: () => Promise<T>): Promise<T> => {
      const before = new Map(await Promise.all(ids.map(async id => [id, await full(id)] as const)));
      const result = await move();
      const [notice] = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, audience: 'PLAYER' }, orderBy: { revision: 'desc' }, take: 1 });
      if (notice?.type !== 'session.play' || (notice.payload as { part: string }).part !== 'together') { read++; return result; }
      told++; const payload = notice.payload as { revision: number; stageRunId: string; clock?: { deadlineAt: string | null; pausedRemainingMs: number | null } };
      const views = (await togetherViews(prisma, payload.stageRunId, ids))!;
      for (const id of ids) {
        const had = before.get(id)!; expect(payload.revision).toBe(had.revision + 1); if (id === ids[0] && payload.clock && payload.clock.deadlineAt !== had.stage!.deadlineAt) timed++;
        expect({ ...had, revision: payload.revision, stage: { ...had.stage!, ...payload.clock, minigame: { ...had.stage!.minigame!, together: views.get(id) } } }).toEqual(await full(id));
      }
      return result;
    };
    const act = (id: string, action: string, extra: Record<string, unknown> = {}) => checked(() => service.execute({ role: 'player', playerId: id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'together.act', stageRunId, action, ...extra }));
    const decide = (extra: Record<string, unknown>) => checked(() => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'together.act', stageRunId, ...extra }));
    const view = async (id?: string) => (await readSessionView(prisma, id ? { role: 'player', playerId: id } : f.host, f.sessionId, clock)).stage!.minigame!.together!;
    const here = new Set(ids); const drawingAsset = async (playerId: string) => (await prisma.asset.create({ data: { sessionId: f.sessionId, playerId, stageRunId, kind: 'DRAWING', purpose: 'ANSWER', contentType: 'application/json', byteSize: 10, sha256: 'a'.repeat(64) } })).id;
    const tick = () => checked(() => tickTogether(prisma, service as never, () => here, async (_session, playerId) => drawingAsset(playerId), new Date(now)));
    now += 3500; for (const id of ids) await act(id, 'pick', { idea: 1 });
    now += 5100; await tick(); expect(await view()).toMatchObject({ phase: 'draw' });
    const parts = (await view()).teams.flatMap(team => team.parts); const of = (id: string) => { const part = parts.find(entry => entry.playerId === id)!; return { turn: 0, paper: part.paper, part: part.part }; };
    await act(ids[0]!, 'done', { ...of(ids[0]!), assets: [await drawingAsset(ids[0]!)] }); await act(ids[0]!, 'change', of(ids[0]!)); await act(ids[0]!, 'done', { ...of(ids[0]!), assets: [await drawingAsset(ids[0]!)] });
    for (const id of ids.slice(1)) await act(id, 'done', { ...of(id), assets: [await drawingAsset(id)] });
    now += 50_000; await tick(); now += 6100; await tick();
    const shown = await view(); expect(shown).toMatchObject({ phase: 'guess' });
    const drew = shown.film!.teamId; const drawers = shown.teams.find(team => team.teamId === drew)!.members; const guessers = shown.teams.find(team => team.teamId !== drew)!.members;
    await act(drawers[0]!, 'bet', { show: 0, yes: true }); for (const id of guessers) await act(id, 'guess', { show: 0, text: 'A guess' });
    const team = shown.teams.find(entry => entry.teamId !== drew)!.teamId;
    await decide({ action: 'verdict', show: 0, teamId: team, verdict: 'no' }); await decide({ action: 'verdict', show: 0, teamId: team, verdict: 'got' });
    await decide({ action: 'answer', show: 0 });
    // Most moves were told as a notice; the ones that changed more (a step going on, points) still read the room.
    expect(told).toBeGreaterThanOrEqual(8); expect(read).toBeGreaterThan(0);
    // Some of them started a step with its own time: the notice carried it.
    expect(timed).toBeGreaterThan(0);
  }, 60_000);
});
