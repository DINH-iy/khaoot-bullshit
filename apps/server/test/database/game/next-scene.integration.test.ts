import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { NEXT_SCENE_FITS, type NextSceneChoice } from '@party/contracts';
import { parseDefinition } from '../../../src/game/definition.js';
import { nextUpFor } from '../../../src/game/next-scene/play.js';
import { readSessionView } from '../../../src/game/views.js';
import { readRoomState } from '../../../src/rooms/reclaim.js';
import { answer, db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// To the next scene (canvas page 66), through the real command service: kept by the server, the same for every screen.
afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;

const question = (key: string, durationMs: number | null = 20_000) => ({ key, kind: 'collect', prompt: `Secret ${key}`, durationMs,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000' } });
const game = (nextScene: NextSceneChoice | undefined, nodes?: object[]) => {
  const list = (nodes ?? [{ key: 'n1', stages: [question('a'), question('b')] }, { key: 'n2', stages: [question('a')] }, { key: 'n3', stages: [question('a')] }]) as { key: string }[];
  return parseDefinition({ formatVersion: 2, title: 'Next', startNodeKey: list[0]!.key, ...(nextScene ? { presentation: { nextScene } } : {}), nodes: list,
    edges: list.slice(1).map((node, index) => ({ key: `e${index}`, from: list[index]!.key, to: node.key })) });
};
const surprise = (extra: Partial<NextSceneChoice> = {}): NextSceneChoice => ({ use: 'surprise', ...extra });
const seen = (f: World) => readSessionView(prisma, f.host, f.sessionId);
const run = (id: string) => prisma.stageRun.findUniqueOrThrow({ where: { id } });
/** Close, reveal, and leave the round's result on. */
const finish = async (f: World, stageRunId: string) => { await hostCommand(f, 'stage.close', { stageRunId }); await hostCommand(f, 'stage.reveal', { stageRunId }); };
const next = async (f: World, stageRunId: string) => (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId!;

describe('to the next scene', () => {
  it('comes between scenes and to the awards, never between parts, never twice in a row, and the clock waits for it', async () => {
    const f = await fixture(4, game(surprise()));
    const first = (await hostCommand(f, 'session.start')).stageRunId!;
    const start = (await seen(f)).nextScene!;
    expect(NEXT_SCENE_FITS.first).toContain(start.key); expect(start).toMatchObject({ fit: 'quiz', number: 1 });
    expect(start.playerIds.sort()).toEqual(f.players.map(player => player.id).sort());
    const opened = await run(first);
    expect(opened.deadlineAt!.getTime()).toBe(Date.parse(start.until) + 20_000);
    expect(Date.parse(start.until) - Date.parse(start.at)).toBeGreaterThanOrEqual(start.ms);
    await finish(f, first); expect(await nextUpFor(prisma, f.sessionId)).toBeNull();
    const second = await next(f, first); expect((await seen(f)).nextScene).toBeUndefined();
    await finish(f, second); const third = await next(f, second); const quiz = (await seen(f)).nextScene!;
    expect(NEXT_SCENE_FITS.quiz).toContain(quiz.key); expect(quiz.key).not.toBe(start.key); expect(quiz.number).toBe(2);
    await finish(f, third); const fourth = await next(f, third); const again = (await seen(f)).nextScene!; expect(again.key).not.toBe(quiz.key);
    await finish(f, fourth); await hostCommand(f, 'stage.advance', { stageRunId: fourth });
    const end = await seen(f); expect(end.status).toBe('FINISHED');
    expect(NEXT_SCENE_FITS.end).toContain(end.nextScene!.key); expect(end.nextScene!.key).not.toBe(again.key);
    // The room's own state is still read as a whole.
    expect(readRoomState((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state).nextScene?.key).toBe(end.nextScene!.key);
  });

  it('is the same on every screen and after a reload', async () => {
    const f = await fixture(3, game(surprise())); await hostCommand(f, 'session.start');
    const host = (await seen(f)).nextScene; const phone = await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId);
    expect(phone.nextScene).toEqual(host); expect((await seen(f)).nextScene).toEqual(host);
  });

  it('brings what Next up said, also after Another and after an undone Next', async () => {
    const f = await fixture(2, game(surprise())); const first = (await hostCommand(f, 'session.start')).stageRunId!;
    await finish(f, first); const second = await next(f, first);
    await hostCommand(f, 'stage.close', { stageRunId: second }); expect(await nextUpFor(prisma, f.sessionId)).toBeNull();
    await hostCommand(f, 'stage.reveal', { stageRunId: second });
    const up = (await nextUpFor(prisma, f.sessionId))!; expect(up).toMatchObject({ nodeKey: 'n2', fit: 'quiz' }); expect(JSON.stringify(up)).not.toContain('Secret');
    let now = up;
    if (up.another) { await hostCommand(f, 'nextScene.another', { stageRunId: second }); now = (await nextUpFor(prisma, f.sessionId))!; expect(now.key).not.toBe(up.key); }
    const commandId = randomUUID(); const revision = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    await service.execute(f.host, { formatVersion: 1, commandId, sessionId: f.sessionId, expectedRevision: revision, type: 'stage.advance', stageRunId: second });
    const played = (await seen(f)).nextScene!; expect(played).toMatchObject({ key: now.key, color: now.color, flip: now.flip });
    // Skip is no step of its own: Next can still be undone, and going back plays nothing.
    await hostCommand(f, 'nextScene.skip'); await hostCommand(f, 'stage.undo', { stepCommandId: commandId });
    expect((await seen(f)).nextScene).toBeUndefined(); expect(await nextUpFor(prisma, f.sessionId)).toEqual(now);
    await next(f, second); expect((await seen(f)).nextScene).toMatchObject({ key: played.key, playerIds: played.playerIds });
  });

  it('Skip shows the scene on every screen and starts its clock', async () => {
    const f = await fixture(2, game({ use: 'bus', speed: 'slow' })); const first = (await hostCommand(f, 'session.start')).stageRunId!;
    const before = await run(first); const at = Date.now(); await hostCommand(f, 'nextScene.skip'); const after = await run(first);
    expect((await seen(f)).nextScene).toMatchObject({ key: 'bus', ms: 2800, skipped: true });
    expect(after.deadlineAt!.getTime()).toBeLessThan(before.deadlineAt!.getTime());
    expect(after.deadlineAt!.getTime()).toBeGreaterThanOrEqual(at + 20_000);
    // Once more changes nothing.
    await hostCommand(f, 'nextScene.skip'); expect((await run(first)).deadlineAt).toEqual(after.deadlineAt);
  });

  it('fills the screen with another colour each time', async () => {
    const f = await fixture(1, game({ use: 'paint' }, Array.from({ length: 6 }, (_, index) => ({ key: `n${index}`, stages: [{ key: 'i', kind: 'info', title: 'x', prompt: 'x', durationMs: null }] }))));
    let at = (await hostCommand(f, 'session.start')).stageRunId!; const colors = [(await seen(f)).nextScene!.color];
    for (let scene = 1; scene < 6; scene++) { at = await next(f, at); const { color } = (await seen(f)).nextScene!; expect(colors.slice(-3)).not.toContain(color); colors.push(color); }
  });

  it('comes after a leader step that is passed over, and not before one that shows', async () => {
    const scene = (key: string) => ({ ...question('a'), key, after: { leader: { when: 'new' } } });
    const f = await fixture(2, game(surprise(), [{ key: 'n1', stages: [scene('a')] }, { key: 'n2', stages: [scene('b')] }, { key: 'n3', stages: [question('c')] }]));
    const play = async (stageRunId: string) => { await service.execute({ role: 'player', playerId: f.players[0]!.id }, answer(f.sessionId, stageRunId)); await finish(f, stageRunId); };
    const first = (await hostCommand(f, 'session.start')).stageRunId!; const start = (await seen(f)).nextScene!; await play(first);
    // Somebody new leads: the step shows in the same scene, with no new animation.
    expect(await next(f, first)).toBe(first); expect((await seen(f)).stage!.step).toMatchObject({ name: 'leader' }); expect((await seen(f)).nextScene!.at).toBe(start.at);
    const second = await next(f, first); const came = (await seen(f)).nextScene!; expect(came.key).not.toBe(start.key); await play(second);
    // The same one leads: one Next goes to the next scene, with its animation.
    const up = (await nextUpFor(prisma, f.sessionId))!; const third = await next(f, second); expect(third).not.toBe(second);
    expect((await seen(f)).nextScene).toMatchObject({ key: up.key, number: 3 });
  });

  it('a game without a choice, a scene in its own round graphic and a fixed choice', async () => {
    const plain = await fixture(1, game(undefined)); const first = (await hostCommand(plain, 'session.start')).stageRunId!;
    expect((await seen(plain)).nextScene).toBeUndefined(); const opened = await run(first); expect(opened.deadlineAt!.getTime() - opened.openedAt.getTime()).toBe(20_000);
    await finish(plain, first); await finish(plain, await next(plain, first)); expect(await nextUpFor(prisma, plain.sessionId)).toBeNull();
    const info = (key: string, extra: object) => ({ key, stages: [{ key: 'i', kind: 'info', title: key, prompt: 'x', durationMs: null, ...extra }] });
    const rounds = await fixture(1, game({ use: 'film' }, [info('w', {}), info('jungle', { newRound: { graphic: 'jungle' } }), info('own', { presentation: { nextScene: { use: 'soft', speed: 'fast' } } })]));
    const a = (await hostCommand(rounds, 'session.start')).stageRunId!; expect((await seen(rounds)).nextScene!.key).toBe('film');
    const b = await next(rounds, a); expect((await seen(rounds)).nextScene).toBeUndefined();
    await next(rounds, b); expect((await seen(rounds)).nextScene).toMatchObject({ key: 'soft', ms: 600 });
  });

  it('closes on the leader only when the scores may be seen, and never lets a phone choose', async () => {
    const f = await fixture(30, game({ use: 'closeup' })); const first = (await hostCommand(f, 'session.start')).stageRunId!;
    const leader = f.players[17]!.id; await service.execute({ role: 'player', playerId: leader }, answer(f.sessionId, first));
    await finish(f, first); const second = await next(f, first); await finish(f, second); await next(f, second);
    expect((await seen(f)).nextScene!.focusId).toBe(leader);
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await expect(service.execute({ role: 'player', playerId: leader }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'nextScene.skip' })).rejects.toBeTruthy();
    const secret = new Set<string>();
    for (let room = 0; room < 4; room++) {
      const g = await fixture(12, game({ use: 'closeup' })); await prisma.gameSession.update({ where: { id: g.sessionId }, data: { state: { showScores: false } } });
      const one = (await hostCommand(g, 'session.start')).stageRunId!; await service.execute({ role: 'player', playerId: g.players[0]!.id }, answer(g.sessionId, one));
      await finish(g, one); const two = await next(g, one); await finish(g, two); await next(g, two);
      secret.add((await seen(g)).nextScene!.focusId === g.players[0]!.id ? 'leader' : 'somebody');
    }
    expect(secret.has('somebody')).toBe(true);
  });
});
