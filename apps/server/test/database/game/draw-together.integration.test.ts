import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { readGallery } from '../../../src/gallery/collect.js';
import { closeExpiredStages } from '../../../src/game/timing.js';
import { tickTogether } from '../../../src/minigames/draw-together/live.js';
import { db, fixture, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const settings = { way: 'paper', sees: 'everything', moving: true, scenes: 1, drawSeconds: 45, choices: 3, guessSeconds: 45, decides: 'host', linesUp: false, points: { gotIt: 10, close: 5, drawersGotIt: 5, drawersClose: 2, bet: 2, linesUp: 3 }, ideas: ['Own idea one', 'Own idea two', 'own idea ONE'] };
const definition = parseDefinition({ formatVersion: 2, title: 'Together', startNodeKey: 'a', edges: [],
  nodes: [{ key: 'a', stages: ['one', 'two'].map(key => ({ key, kind: 'minigame', prompt: 'Draw together', ready: false, game: 'draw-together', settings, durationMs: null,
    play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'host' } }, answers: 'everyone', points: 'members' } })) }] });

describe('Draw together in a room', () => {
  it('plays a whole round: pause, someone leaving, a silent phone, joining halfway, points and the gallery', async () => {
    let now = Date.now(); const service = createGameService(prisma, undefined, () => new Date(now)); const f = await fixture(4, definition); const ids = f.players.map(player => player.id);
    const host = async (type: string, extra: Record<string, unknown> = {}) => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision, type, ...extra });
    const stageRunId = (await host('session.start')).stageRunId!;
    for (const [index, teamIndex] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await host('teams.assign', { stageRunId, playerId: ids[index], teamIndex });
    await host('teams.confirm', { stageRunId });
    const act = (id: string, action: string, extra: Record<string, unknown> = {}) => service.execute({ role: 'player', playerId: id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'together.act', stageRunId, action, ...extra });
    const decide = (extra: Record<string, unknown>) => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'together.act', stageRunId, ...extra });
    const view = async (id?: string) => (await readSessionView(prisma, id ? { role: 'player', playerId: id } : f.host, f.sessionId)).stage!.minigame!.together!;
    expect(await view()).toMatchObject({ phase: 'pick', turns: 1 }); const dealt = (await view()).host!.teams.flatMap(team => team.ideas); expect(new Set(dealt).size).toBe(6); expect(dealt.filter(idea => idea.startsWith('Own') || idea.startsWith('own'))).toHaveLength(2);
    now += 3500; const here = new Set(ids); let stored = 0; const drawingAsset = async (playerId: string) => (await prisma.asset.create({ data: { sessionId: f.sessionId, playerId, stageRunId, kind: 'DRAWING', purpose: 'ANSWER', contentType: 'application/json', byteSize: 10, sha256: 'a'.repeat(64) } })).id;
    const tick = () => tickTogether(prisma, service as never, () => here, async (_session, playerId) => { stored++; return drawingAsset(playerId); }, new Date(now));
    await act(ids[0]!, 'pick', { idea: 1 }); await host('session.pause'); now += 60_000; await expect(act(ids[1]!, 'pick', { idea: 1 })).rejects.toMatchObject({ code: 'INVALID_STATE' }); await host('session.resume');
    expect(await view()).toMatchObject({ phase: 'pick' }); for (const id of ids.slice(1)) await act(id, 'pick', { idea: 1 });
    const idea = (await view()).host!.teams[0]!.idea; expect(await view()).toMatchObject({ phase: 'ready' }); now += 5100; await tick(); expect(await view()).toMatchObject({ phase: 'draw' });
    const parts = (await view()).teams.flatMap(team => team.parts); const of = (id: string) => { const part = parts.find(entry => entry.playerId === id)!; return { turn: 0, paper: part.paper, part: part.part }; };
    // Someone else's picture cannot be handed in; a second Done after Change replaces the first.
    await expect(act(ids[0]!, 'done', { ...of(ids[0]!), assets: [await drawingAsset(ids[1]!)] })).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await act(ids[0]!, 'done', { ...of(ids[0]!), assets: [await drawingAsset(ids[0]!)] }); await act(ids[0]!, 'change', of(ids[0]!)); await act(ids[0]!, 'done', { ...of(ids[0]!), assets: [await drawingAsset(ids[0]!), await drawingAsset(ids[0]!)] });
    here.delete(ids[1]!); await tick(); expect((await view(ids[0]!)).own!.offers).toHaveLength(1); await act(ids[0]!, 'take', { ...of(ids[1]!), yes: true }); here.add(ids[1]!); await tick(); expect((await view()).teams.flatMap(team => team.parts).some(part => part.by)).toBe(false);
    // The host gives more time; then it runs out: the room's ordinary closing leaves the round alone until the pictures had their time.
    await host('stage.timer', { stageRunId, change: { kind: 'add', ms: 30_000 } }); now += 75_000 + 1500; await closeExpiredStages(prisma, service, () => new Date(now)); expect(await view()).toMatchObject({ phase: 'draw' });
    const late = await prisma.sessionPlayer.create({ data: { sessionId: f.sessionId, displayName: 'Late', joinedAt: new Date(now) } }); here.add(late.id); await tick(); expect((await view(late.id)).own).toBeDefined();
    now += 3000; await tick(); expect(await view()).toMatchObject({ phase: 'scene' }); now += 6100; await tick(); expect(stored).toBe(0);
    // Only the team that drew something comes on the big screen.
    const shown = await view(); expect(shown).toMatchObject({ phase: 'guess', shows: 1 }); expect(shown.film!.scenes[0]!.parts.map(part => part.assets.length).sort()).toEqual([0, 2]);
    const drew = shown.film!.teamId; const drawers = shown.teams.find(team => team.teamId === drew)!.members; const guessers = shown.teams.find(team => team.teamId !== drew)!.members; expect(JSON.stringify(await view(guessers[0]!))).not.toContain(idea!);
    await act(drawers[0]!, 'bet', { show: 0, yes: true }); for (const id of guessers) await act(id, 'guess', { show: 0, text: '  A   guess ' });
    expect(await view()).toMatchObject({ phase: 'judge', sent: [{ text: 'A guess' }] }); const team = shown.teams.find(entry => entry.teamId !== drew)!.teamId;
    await expect(decide({ action: 'answer', show: 0 })).rejects.toMatchObject({ code: 'DECISION_PENDING' });
    await decide({ action: 'verdict', show: 0, teamId: team, verdict: 'no' }); await decide({ action: 'verdict', show: 0, teamId: team, verdict: 'got' }); await decide({ action: 'answer', show: 0 });
    expect((await view(guessers[0]!)).answers[0]).toMatchObject({ idea, points: 5, guesses: [{ verdict: 'got', points: 10 }] }); await decide({ action: 'next', phase: 'answer', turn: 0, show: 0 });
    const over = await readSessionView(prisma, f.host, f.sessionId); expect(over.stage).toMatchObject({ status: 'CLOSED', minigame: { together: { phase: 'end' } } });
    const points = new Map(over.standings.map(row => [row.playerId, row.amountMilli])); for (const id of guessers) expect(points.get(id)).toBe('10000'); expect(points.get(drawers[0]!)).toBe('7000'); expect(points.get(drawers[1]!)).toBe('5000');
    // The next round never deals the idea that was played.
    const second = (await host('stage.advance', { stageRunId })).stageRunId!; for (const [index, id] of [...ids, late.id].entries()) await host('teams.assign', { stageRunId: second, playerId: id, teamIndex: index % 2 }); await host('teams.confirm', { stageRunId: second });
    expect((await view()).host!.teams.flatMap(entry => entry.ideas).map(text => text.toLowerCase())).not.toContain(idea!.toLowerCase());
    await host('stage.close', { stageRunId: second }); await host('stage.advance', { stageRunId: second });
    const gallery = await readGallery(prisma, f.sessionId, 30); expect(gallery.rounds).toHaveLength(1); expect(gallery.rounds[0]!.items).toMatchObject([{ kind: 'drawing', film: { parts: [{}, {}] } }]);
    expect(gallery.rounds[0]!.items[0]!.film!.by).toEqual(['Player 1']);
  }, 60_000);
});
