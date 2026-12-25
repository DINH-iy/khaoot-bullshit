import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { readConfig } from '../../../src/config.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createSeatReclaim, readRoomState } from '../../../src/rooms/reclaim.js';
import type { Principal } from '../../../src/rooms/gateway.js';
import { linkNextRoom } from '../../../src/rooms/restart.js';
import { readGameUses, withRoomTone } from '../../../src/game/room-settings.js';
import { newGameTheme, paperTone } from '@party/contracts';
import { readSessionView } from '../../../src/game/views.js';
import { secretScores } from '../../../src/game/teams/team-views.js';
import { answer, db, fixture, hostCommand, prisma, service, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'c'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173' });
const seats = createSeatReclaim(prisma, config, () => new Set(), () => {});
const game = (room?: object) => parseDefinition({ formatVersion: 1, title: 'Room settings', startNodeKey: 'a', edges: [], ...(room ? { room } : {}),
  nodes: [{ key: 'a', stages: [{ key: 'q', kind: 'collect', prompt: 'Capital?', durationMs: 30_000, input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' } }] }] });
type World = Awaited<ReturnType<typeof fixture>>;
const host = (f: World): Principal => ({ id: 'host', sessionId: f.sessionId, role: 'host', expiresAt: new Date(Date.now() + 60_000), actor: f.host, source: 'LOCAL_REHEARSAL' });
const state = async (f: World) => readRoomState((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state);

describe('a game\'s own room settings', () => {
  it('are the room\'s starting values; the host changes them, and the round-closing rule only until the game starts', async () => {
    const f = await fixture(2, game({ showScores: false, reactionLimit: 4, breakPercent: 70, autoCloseSeconds: 8 }));
    expect(await state(f)).toMatchObject({ showScores: false, reactionLimit: 4, breakPercent: 70, autoClose: true, autoCloseSeconds: 8, reactions: true, gameLocks: ['autoClose', 'autoCloseSeconds'] });
    // In the lobby the host may still change everything.
    await seats.setSettings(f.sessionId, host(f), { autoCloseSeconds: 6 });
    await hostCommand(f, 'session.start');
    // Once started: other settings change, the closing rule does not (sending the same value is fine).
    await seats.setSettings(f.sessionId, host(f), { showScores: true });
    await seats.setSettings(f.sessionId, host(f), { autoCloseSeconds: 6 });
    await expect(seats.setSettings(f.sessionId, host(f), { autoCloseSeconds: 10 })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(seats.setSettings(f.sessionId, host(f), { autoClose: false, showScores: false })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await state(f)).toMatchObject({ showScores: true, autoClose: true, autoCloseSeconds: 6 });
  });

  it('lock nothing when the game leaves the closing rule out', async () => {
    const f = await fixture(2, game({ showScores: false }));
    expect((await state(f)).gameLocks).toEqual([]);
    await hostCommand(f, 'session.start');
    await seats.setSettings(f.sessionId, host(f), { autoClose: false });
    expect((await state(f)).autoClose).toBe(false);
    const plain = await fixture(2, game());
    expect(await state(plain)).toMatchObject({ showScores: true, autoCloseSeconds: 3, gameLocks: [] });
  });
});

describe('Save on tap', () => {
  const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  const total = async (f: World, playerId: string) => (await prisma.scoreEntry.aggregate({ where: { sessionId: f.sessionId, recipientPlayerId: playerId }, _sum: { amountMilli: true } }))._sum.amountMilli ?? 0n;

  it('is off for a game that does not ask for it: an answer is saved once', async () => {
    const f = await fixture(2, game({ autoClose: false }));
    expect((await state(f)).saveOnTap).toBe(false);
    const stageRunId = await start(f);
    await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'));
    await expect(service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'canberra'))).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    expect(await total(f, f.players[0]!.id)).toBe(0n);
  });

  it('lets a saved choice be changed while the round is open; the points follow the answer that counts and the ledger keeps every step', async () => {
    const f = await fixture(2, game({ saveOnTap: true, autoClose: false }));
    expect((await state(f)).saveOnTap).toBe(true);
    const stageRunId = await start(f); const [ada, ben] = f.players.map(seat => seat.id) as [string, string];
    // Right, then wrong, then right again: one answer row, the points end where the last choice puts them.
    const first = await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'canberra'));
    expect(await total(f, ada)).toBe(10_000n);
    const second = await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'));
    expect(second.submissionId).toBe(first.submissionId);
    expect(await total(f, ada)).toBe(0n);
    // The same choice again is not a change.
    await expect(service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'))).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'canberra'));
    expect(await total(f, ada)).toBe(10_000n);
    await service.execute(player(f, 1), answer(f.sessionId, stageRunId, 'sydney'));
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(2);
    expect(await prisma.submission.findFirstOrThrow({ where: { stageRunId, playerId: ada } })).toMatchObject({ revision: 2, value: { kind: 'choice', choiceKey: 'canberra' } });
    // Nothing was deleted from the ledger: the first award, what took it back, and the award that counts.
    const ledger = await prisma.scoreEntry.findMany({ where: { sessionId: f.sessionId, recipientPlayerId: ada }, orderBy: { createdAt: 'asc' }, select: { amountMilli: true, reason: true } });
    expect(ledger.map(entry => entry.amountMilli)).toEqual([10_000n, -10_000n, 10_000n]);
    // Every screen learns who answered, in the order the answers that count came in; the player sees their own choice.
    const view = await readSessionView(prisma, player(f, 0), f.sessionId);
    expect(view.stage).toMatchObject({ submittedCount: 2, eligibleCount: 2, answeredIds: [ada, ben] });
    expect(view.ownSubmission?.value).toEqual({ kind: 'choice', choiceKey: 'canberra' });
    // Once the round is closed nothing changes any more.
    await hostCommand(f, 'stage.close', { stageRunId });
    await expect(service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    expect((await readSessionView(prisma, f.host, f.sessionId)).standings).toEqual([{ playerId: ada, amountMilli: '10000' }]);
    // A scoreboard can show what the last scored round gave each player; where the scores are secret that goes with them.
    const afterReveal = await readSessionView(prisma, f.host, f.sessionId);
    expect(afterReveal.lastAwards).toEqual([{ playerId: ada, amountMilli: '10000' }]);
    expect(secretScores(afterReveal)).toMatchObject({ standings: [] });
    expect(secretScores(afterReveal).lastAwards).toBeUndefined();
    // The reveal names who had it right (by the answer that counts), fastest first; a wrong answer is not in it.
    expect((await readSessionView(prisma, player(f, 1), f.sessionId)).stage?.reveal?.answer).toMatchObject({ kind: 'choice', correctChoiceKey: 'canberra', correctIds: [ada] });
  });

  it('without it, a choice picked but not sent counts when the host closes the round first; a sent answer is not counted twice', async () => {
    const f = await fixture(3, game({ autoClose: false }));
    const stageRunId = await start(f); const [ada, ben, cy] = f.players.map(seat => seat.id) as [string, string, string];
    const pick = (choiceKey: string) => ({ formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.pick', stageRunId, choiceKey });
    // Ada changes her mind before the close; Ben picks and sends; Cy picks nothing.
    await service.execute(player(f, 0), pick('sydney'));
    await service.execute(player(f, 0), pick('canberra'));
    await service.execute(player(f, 1), pick('sydney'));
    await service.execute(player(f, 1), answer(f.sessionId, stageRunId, 'sydney'));
    // A pick is never shown: the room still waits for Ada's answer.
    expect((await readSessionView(prisma, f.host, f.sessionId)).stage).toMatchObject({ submittedCount: 1 });
    await expect(service.execute(player(f, 0), pick('nowhere'))).rejects.toMatchObject({ code: 'INVALID_SUBMISSION' });
    await hostCommand(f, 'stage.close', { stageRunId });
    const answers = await prisma.submission.findMany({ where: { stageRunId }, select: { playerId: true, value: true } });
    expect(answers).toHaveLength(2);
    expect(answers.find(row => row.playerId === ada)?.value).toEqual({ kind: 'choice', choiceKey: 'canberra' });
    expect(answers.some(row => row.playerId === cy)).toBe(false);
    expect(await total(f, ada)).toBe(10_000n);
    expect(await total(f, ben)).toBe(0n);
    // Closed: picking does nothing any more.
    await expect(service.execute(player(f, 2), pick('canberra'))).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('is the host\'s to change in the room, and a round of a scene with several parts says which part it is', async () => {
    const two = parseDefinition({ formatVersion: 1, title: 'Two parts', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: ['one', 'two'].map(key => ({ key, kind: 'collect', prompt: 'Capital?', durationMs: null,
      input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'none' } })) }] });
    const f = await fixture(1, two);
    await seats.setSettings(f.sessionId, host(f), { saveOnTap: true });
    const stageRunId = await start(f);
    expect((await readSessionView(prisma, f.host, f.sessionId)).stage?.part).toEqual({ index: 1, count: 2 });
    await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'));
    await service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'canberra'));
    await seats.setSettings(f.sessionId, host(f), { saveOnTap: false });
    await expect(service.execute(player(f, 0), answer(f.sessionId, stageRunId, 'sydney'))).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    // A scene with one part has no part number.
    const plain = await fixture(1, game()); await start(plain);
    expect((await readSessionView(prisma, plain.host, plain.sessionId)).stage?.part).toBeUndefined();
  });
});

describe('Paper, light or dark in the room', () => {
  const paper = (theme?: object) => parseDefinition({ ...game(), ...(theme ? { presentation: { theme } } : {}) });
  const shown = async (f: World) => { const uses = await readGameUses(prisma, f.sessionId); const view = await readSessionView(prisma, f.host, f.sessionId);
    return withRoomTone(view.presentation.themes, uses.paper, (await state(f)).paperTone).map(theme => paperTone(theme)); };

  it('changes the room and stays after going back to the lobby; the saved game does not change', async () => {
    const f = await fixture(2, paper(newGameTheme()));
    expect(await shown(f)).toEqual(['dark']);
    await seats.setSettings(f.sessionId, host(f), { paperTone: 'light' });
    expect(await shown(f)).toEqual(['light']);
    const version = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId }, include: { gameVersion: true } });
    expect(paperTone(parseDefinition(version.gameVersion.definition).presentation?.theme)).toBe('dark');
    const next = await fixture(2, paper(newGameTheme()));
    await prisma.$transaction(tx => linkNextRoom(tx, f.sessionId, next.sessionId));
    expect(await shown(next)).toEqual(['light']);
  });

  it('is only for a game whose style is Paper, and only for the host', async () => {
    for (const theme of [undefined, { preset: 'studio' }, { ...newGameTheme(), colors: { ...newGameTheme().colors, accent: '#123456' } }]) {
      const f = await fixture(2, paper(theme)); await expect(seats.setSettings(f.sessionId, host(f), { paperTone: 'light' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    }
    const f = await fixture(2, paper({ preset: 'paper' })); const player: Principal = { ...host(f), role: 'player', actor: { role: 'player', playerId: f.players[0]!.id } };
    await expect(seats.setSettings(f.sessionId, player, { paperTone: 'dark' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('leaves a scene with colours of its own alone', () => {
    expect(withRoomTone([{ preset: 'paper-night' }, { colors: { background: '#112233' } }], 'dark', 'light')).toEqual([{ preset: 'paper' }, { colors: { background: '#112233' } }]);
  });
});
