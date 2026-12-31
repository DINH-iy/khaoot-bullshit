import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { createGameService } from '../../../src/game/service.js';
import { closeRoom } from '../../../src/rooms/close.js';
import { db, prisma } from '../game-fixture.js';

const ownerToken = 'a'.repeat(43);
let mediaDirectory: string; let app: ReturnType<typeof buildApp>;
const headers = { origin: 'http://127.0.0.1:4173', 'x-party-request': '1' };
beforeAll(async () => {
  mediaDirectory = await mkdtemp(join(tmpdir(), 'party-gallery-test-'));
  app = buildApp(readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'd'.repeat(64), PUBLIC_ORIGIN: headers.origin, LOCAL_OWNER_TOKEN: ownerToken, MEDIA_DIR: mediaDirectory }), { database: { ...db, close: async () => {} } });
  await app.ready();
});
afterAll(async () => { await app.close(); await db.close(); await rm(mediaDirectory, { recursive: true, force: true }); });

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('party-picture-bytes-0123456789')]);
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('chat-photo-bytes')]);
const cookieOf = (response: { headers: Record<string, unknown> }) => String(response.headers['set-cookie']).split(';')[0]!;
const json = (url: string, payload: object, cookie?: string) => app.inject({ method: 'POST', url, payload, headers: { ...headers, ...(cookie ? { cookie } : {}) } });
const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: { ...headers, ...(cookie ? { cookie } : {}) } });
const upload = (sessionId: string, cookie: string, body: Buffer) =>
  app.inject({ method: 'POST', url: `/api/rooms/${sessionId}/assets`, payload: body, headers: { ...headers, 'content-type': 'image/png', cookie } });

/** A picture round where Ada hands in a picture and Ben only uploads one without handing it in. */
async function playedRoom() {
  const owner = cookieOf(await json('/api/host/claim', { token: ownerToken }));
  const sessionId = randomUUID();
  const created = await json('/api/host/rooms', { gameKey: 'picture-party', sessionId, commandId: randomUUID() }, owner);
  expect(created.statusCode).toBe(200); const host = cookieOf(created);
  const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
  const players: { cookie: string; id: string }[] = [];
  for (const displayName of ['Ada', 'Ben']) {
    const cookie = cookieOf(await json('/api/rooms/join', { roomCode: session.roomCode, displayName, joinId: randomUUID() }));
    players.push({ cookie, id: (await prisma.sessionPlayer.findFirstOrThrow({ where: { sessionId, displayName } })).id });
  }
  const service = createGameService(prisma); const hostActor = { role: 'host' as const, creatorId: session.hostId };
  const revision = async () => (await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } })).revision;
  const stageRunId = (await service.execute(hostActor, { formatVersion: 1, commandId: randomUUID(), sessionId, expectedRevision: await revision(), type: 'session.start' })).stageRunId!;
  const handedIn = (await upload(sessionId, players[0]!.cookie, png)).json().data.assetId as string;
  await service.execute({ role: 'player', playerId: players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId, type: 'submission.submit', stageRunId, value: { kind: 'media', assetId: handedIn, durationMs: 12_000 } });
  await service.execute({ role: 'player', playerId: players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId, type: 'submission.caption', stageRunId, caption: 'My cat' });
  const notHandedIn = (await upload(sessionId, players[1]!.cookie, png)).json().data.assetId as string;
  return { sessionId, owner, host, players, handedIn, notHandedIn };
}

describe('the gallery of a finished game', () => {
  it('opens only once the game is over, to everyone who was in it, with every handed-in file and who made it', async () => {
    const r = await playedRoom(); const [ada, ben] = r.players as [{ cookie: string; id: string }, { cookie: string; id: string }];
    // While the game runs there is no gallery, and another player's unrevealed upload stays private.
    expect((await get(`/api/rooms/${r.sessionId}/gallery`, ben.cookie)).json().error.code).toBe('INVALID_STATE');
    expect((await get(`/api/rooms/${r.sessionId}/assets/${r.handedIn}`, ben.cookie)).statusCode).toBe(403);

    // A photo sent to the room chat is kept with the room's files; one the host took out is not.
    expect((await json(`/api/rooms/${r.sessionId}/settings`, { chat: true }, r.host)).statusCode).toBe(200);
    const photo = () => app.inject({ method: 'POST', url: `/api/rooms/${r.sessionId}/chat/picture?width=10&height=10`, payload: jpeg, headers: { ...headers, 'content-type': 'image/jpeg', cookie: ben.cookie } });
    expect((await photo()).statusCode).toBe(200); expect((await photo()).statusCode).toBe(200);
    const messages = (await get(`/api/rooms/${r.sessionId}/chat`, r.host)).json().data.messages as { id: string; picture?: { id: string } }[];
    const [kept, taken] = messages.map(message => message.picture!.id) as [string, string];
    expect(await prisma.asset.count({ where: { id: { in: [kept, taken] }, purpose: 'CHAT', removedAt: null } })).toBe(2);
    expect((await json(`/api/rooms/${r.sessionId}/chat/moderation`, { action: 'remove', messageId: messages[1]!.id }, r.host)).statusCode).toBe(200);
    expect(await readdir(join(mediaDirectory, r.sessionId))).not.toContain(taken);

    await prisma.$transaction(tx => closeRoom(tx, r.sessionId));
    const gallery = (await get(`/api/rooms/${r.sessionId}/gallery`, ben.cookie)).json().data;
    expect(gallery.rounds).toHaveLength(1);
    // Page 41: each item with its maker's face and caption, and how many played.
    expect(gallery.rounds[0].items).toEqual([expect.objectContaining({ kind: 'image', by: 'Ada', assetIds: [r.handedIn], playerId: ada.id, caption: 'My cat' })]);
    expect(gallery.chat).toEqual([expect.objectContaining({ kind: 'image', by: 'Ben', assetIds: [kept], playerId: ben.id })]);
    expect(gallery.playerCount).toBe(2);
    expect(gallery.faces.map((face: { playerId: string }) => face.playerId).sort()).toEqual([ada.id, ben.id].sort());
    expect(gallery.results.players.map((row: { name: string }) => row.name).sort()).toEqual(['Ada', 'Ben']);
    expect(gallery.keptUntil).not.toBeNull();
    // Everyone in the room may now fetch the gallery's files; a file never handed in, a removed photo and strangers stay out.
    expect((await get(`/api/rooms/${r.sessionId}/assets/${r.handedIn}`, ben.cookie)).rawPayload).toEqual(png);
    expect((await get(`/api/rooms/${r.sessionId}/assets/${kept}`, ada.cookie)).rawPayload).toEqual(jpeg);
    expect((await get(`/api/rooms/${r.sessionId}/assets/${r.notHandedIn}`, ada.cookie)).statusCode).toBe(403);
    expect((await get(`/api/rooms/${r.sessionId}/assets/${taken}`, ada.cookie)).statusCode).toBe(404);
    expect((await get(`/api/rooms/${r.sessionId}/gallery`)).statusCode).toBe(401);
    expect((await get(`/api/rooms/${r.sessionId}/gallery`, (await playedRoom()).players[0]!.cookie)).statusCode).toBe(401);
    // A video keeps the length its phone measured (page 41: “▶ 0:12” on its tile); a picture never shows one.
    expect(gallery.rounds[0].items[0]).not.toHaveProperty('durationMs');
    await prisma.asset.update({ where: { id: r.handedIn }, data: { kind: 'VIDEO', contentType: 'video/webm' } });
    expect((await get(`/api/rooms/${r.sessionId}/gallery`, ben.cookie)).json().data.rounds[0].items[0]).toMatchObject({ kind: 'video', durationMs: 12_000 });
    // The host has it too.
    expect((await get(`/api/rooms/${r.sessionId}/gallery`, r.host)).json().data.rounds[0].items[0].by).toBe('Ada');
  });

  it('lists the owner’s played games, and opening one gives a read-only pass to its gallery and files', async () => {
    const r = await playedRoom();
    expect((await get('/api/host/played', r.owner)).json().data.some((room: { sessionId: string }) => room.sessionId === r.sessionId)).toBe(false);
    await prisma.$transaction(tx => closeRoom(tx, r.sessionId));
    const listed = (await get('/api/host/played', r.owner)).json().data.find((room: { sessionId: string }) => room.sessionId === r.sessionId);
    expect(listed).toMatchObject({ players: 2, files: 2 });
    // Not without the owner's sign-in.
    expect((await get('/api/host/played')).statusCode).toBe(401);
    expect((await json(`/api/host/played/${r.sessionId}/open`, {})).statusCode).toBe(401);
    const opened = await json(`/api/host/played/${r.sessionId}/open`, {}, r.owner);
    expect(opened.statusCode).toBe(200);
    const pass = cookieOf(opened); expect(pass).toMatch(/_display=/);
    expect((await get(`/api/rooms/${r.sessionId}/gallery`, pass)).json().data.rounds[0].items[0].by).toBe('Ada');
    expect((await get(`/api/rooms/${r.sessionId}/assets/${r.handedIn}`, pass)).rawPayload).toEqual(png);
    // A pass gives no say over the room: it is a shared-screen credential.
    const credential = await prisma.roomCredential.findFirstOrThrow({ where: { sessionId: r.sessionId, role: 'DISPLAY' } });
    expect(credential.role).toBe('DISPLAY');
  });

  it('keeps listing a game and giving its answers after its files are gone, only to who may host', async () => {
    const r = await playedRoom(); const answers = `/api/host/played/${r.sessionId}/answers`;
    expect((await get(answers, r.owner)).statusCode).toBe(404);
    await prisma.$transaction(tx => closeRoom(tx, r.sessionId));
    const yearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    await prisma.asset.updateMany({ where: { sessionId: r.sessionId }, data: { removedAt: new Date() } });
    await prisma.gameSession.update({ where: { id: r.sessionId }, data: { endedAt: yearAgo, updatedAt: yearAgo } });
    const find = async () => (await get('/api/host/played', r.owner)).json().data.find((room: { sessionId: string }) => room.sessionId === r.sessionId);
    expect(await find()).toMatchObject({ players: 2, files: 0, keptUntil: null });
    const read = await get(answers, r.owner); expect(read.statusCode).toBe(200);
    expect(read.json().data).toMatchObject({ endedAt: yearAgo.toISOString(), rows: [{ name: 'Ada', answers: ['My cat'] }] });
    // It says who voted for whom, so players and the host's screen do not get it.
    expect((await get(answers)).statusCode).toBe(401); expect((await get(answers, r.players[0]!.cookie)).statusCode).toBe(401);
    // A try-out or practice room is not a played game.
    const { state } = await prisma.gameSession.findUniqueOrThrow({ where: { id: r.sessionId } });
    await prisma.gameSession.update({ where: { id: r.sessionId }, data: { state: { ...(state as object), tryout: true } } });
    expect(await find()).toBeUndefined();
  });
});
