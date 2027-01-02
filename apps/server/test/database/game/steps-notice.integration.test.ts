import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { stepsViews } from '../../../src/minigames/shared/steps/notice.js';
import { db, fixture, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const game = (stage: Record<string, unknown>) => parseDefinition({ formatVersion: 2, title: 'Step games', startNodeKey: 'mini',
  nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', prompt: 'Go!', durationMs: 300_000, ready: false, ...stage }] }], edges: [] });
const inTeams = (first: number) => ({ play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'sizes', sizes: [first, 'rest'] }, formation: 'host' } }, answers: 'everyone', points: 'team' } });

/** A room whose every command is checked: the views the phones had, with a step notice put in as use-room.ts does, are the views read after. */
async function checkedRoom(players: number, stage: Record<string, unknown>) {
  let now = Date.now(); const clock = () => new Date(now); const service = createGameService(prisma, undefined, clock);
  const f = await fixture(players, game(stage)); const ids = f.players.map(player => player.id);
  const full = (id: string) => readSessionView(prisma, { role: 'player', playerId: id }, f.sessionId, clock);
  const counts = { told: 0, read: 0 };
  const checked = async <T>(run: () => Promise<T>): Promise<T> => {
    const before = new Map(await Promise.all(ids.map(async id => [id, await full(id)] as const)));
    const result = await run();
    const [notice] = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, audience: 'PLAYER' }, orderBy: { revision: 'desc' }, take: 1 });
    if (notice?.type !== 'session.play' || (notice.payload as { part: string }).part !== 'steps') { counts.read++; return result; }
    counts.told++; const payload = notice.payload as { revision: number; stageRunId: string; clock?: { deadlineAt: string | null; pausedRemainingMs: number | null } };
    const views = (await stepsViews(prisma, payload.stageRunId, ids))!;
    for (const id of ids) {
      const had = before.get(id)!; expect(payload.revision).toBe(had.revision + 1);
      expect({ ...had, revision: payload.revision, stage: { ...had.stage!, ...payload.clock, minigame: { ...had.stage!.minigame!, steps: views.get(id) } } }).toEqual(await full(id));
    }
    return result;
  };
  const host = async (type: string, extra: Record<string, unknown> = {}) => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision, type, ...extra });
  const move = (index: number, stageRunId: string, step: number, option: string, decide?: true) => checked(() => service.execute({ role: 'player', playerId: ids[index]! },
    { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'minigame.move', stageRunId, step, option, ...(decide ? { decide } : {}) }));
  const decide = (stageRunId: string, side: string, step: number) => checked(() => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'minigame.decide', stageRunId, side, step }));
  return { f, ids, host, move, decide, full, counts, advance: (ms: number) => { now += ms; } };
}

describe('step game notices', () => {
  it('Hangman alone: every letter is a notice with each phone its own view, until a side finishes (then the room is read)', async () => {
    const room = await checkedRoom(3, { game: 'hangman', settings: { lives: 3, words: ['Fiets'] }, placementMilli: ['10000', '6000'] });
    const stageRunId = (await room.host('session.start')).stageRunId!; room.advance(3500);
    const step = async (index: number) => (await room.full(room.ids[index]!)).stage!.minigame!.steps!.sides.find(side => side.playerId === room.ids[index])!.step;
    for (const letter of 'fxi') await room.move(0, stageRunId, await step(0), letter);
    for (const letter of 'qz') await room.move(1, stageRunId, await step(1), letter);
    expect(room.counts).toEqual({ told: 5, read: 0 });
    // Three wrong letters: this side is done (its answer is saved), which the room reads.
    await room.move(1, stageRunId, await step(1), 'w');
    expect(room.counts).toEqual({ told: 5, read: 1 });
  });

  it('a team vote: votes and the decided step are notices, for members and the other team alike', async () => {
    const room = await checkedRoom(4, { game: 'bus', decide: 'vote', voteSeconds: 20, ...inTeams(3) });
    const stageRunId = (await room.host('session.start')).stageRunId!;
    for (const [index, id] of room.ids.entries()) await room.host('teams.assign', { stageRunId, playerId: id, teamIndex: index < 3 ? 0 : 1 });
    await room.host('teams.confirm', { stageRunId }); room.advance(3500);
    const teamA = (await prisma.teamMember.findFirstOrThrow({ where: { playerId: room.ids[0]! } })).teamId;
    await room.move(0, stageRunId, 0, 'black'); await room.move(1, stageRunId, 0, 'black');
    room.advance(21_000); await room.decide(stageRunId, `team:${teamA}`, 0);
    await room.move(2, stageRunId, 1, 'lower'); await room.move(2, stageRunId, 1, 'lower', true);
    expect(room.counts.told).toBe(5);
  });
});
