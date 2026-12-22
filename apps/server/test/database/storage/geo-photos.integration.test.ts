import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { contentHash, parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, prisma } from '../game-fixture.js';

// Players' photos from the lobby (page 42; owner, 22 Dec 2026): upload, pin, remove, and who may see what when.
const ownerToken = 'a'.repeat(43);
let mediaDirectory: string; let app: ReturnType<typeof buildApp>;
const headers = { origin: 'http://127.0.0.1:4173', 'x-party-request': '1' };
beforeAll(async () => {
  mediaDirectory = await mkdtemp(join(tmpdir(), 'party-geo-photos-'));
  app = buildApp(readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'd'.repeat(64), PUBLIC_ORIGIN: headers.origin, LOCAL_OWNER_TOKEN: ownerToken, MEDIA_DIR: mediaDirectory }), { database: { ...db, close: async () => {} } });
  await app.ready();
});
afterAll(async () => { await app.close(); await db.close(); await rm(mediaDirectory, { recursive: true, force: true }); });

/** A JPEG with a GPS block (Amsterdam, as in the photo tests) and a comment that must not survive. */
function gpsJpeg() {
  const tiff = Buffer.alloc(128);
  tiff.write('II', 0, 'latin1'); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8); tiff.writeUInt16LE(0x8825, 10); tiff.writeUInt16LE(4, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18); tiff.writeUInt32LE(0, 22);
  tiff.writeUInt16LE(4, 26);
  const entry = (index: number, tag: number, type: number, count: number, value: (at: number) => void) => { const at = 28 + index * 12; tiff.writeUInt16LE(tag, at); tiff.writeUInt16LE(type, at + 2); tiff.writeUInt32LE(count, at + 4); value(at + 8); };
  entry(0, 1, 2, 2, at => tiff.write('N', at, 'latin1')); entry(1, 2, 5, 3, at => tiff.writeUInt32LE(80, at));
  entry(2, 3, 2, 2, at => tiff.write('E', at, 'latin1')); entry(3, 4, 5, 3, at => tiff.writeUInt32LE(104, at));
  [52, 22, 12, 4, 54, 0].forEach((value, index) => { tiff.writeUInt32LE(value, 80 + index * 8); tiff.writeUInt32LE(1, 84 + index * 8); });
  return jpeg(Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]));
}
const segment = (marker: number, body: Buffer) => { const head = Buffer.from([0xff, marker, 0, 0]); head.writeUInt16BE(body.length + 2, 2); return Buffer.concat([head, body]); };
const jpeg = (exif?: Buffer) => Buffer.concat([Buffer.from([0xff, 0xd8]), segment(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
  ...(exif ? [segment(0xe1, exif)] : []), segment(0xfe, Buffer.from('Taken at home', 'latin1')), segment(0xdb, Buffer.alloc(65, 1)), Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9])]);

const cookieOf = (response: { headers: Record<string, unknown> }) => String(response.headers['set-cookie']).split(';')[0]!;
const json = (url: string, payload: object, cookie?: string) => app.inject({ method: 'POST', url, payload, headers: { ...headers, ...(cookie ? { cookie } : {}) } });
const upload = (sessionId: string, cookie: string, body: Buffer) => app.inject({ method: 'POST', url: `/api/rooms/${sessionId}/geo-photos`, payload: body, headers: { ...headers, cookie, 'content-type': 'application/octet-stream' } });
const download = (sessionId: string, id: string, cookie: string) => app.inject({ method: 'GET', url: `/api/rooms/${sessionId}/assets/${id}`, headers: { host: '127.0.0.1:4173', cookie } });

const photosGame = (players: Record<string, unknown> | null) => parseDefinition({
  formatVersion: 2, title: 'Holiday', startNodeKey: 'mini', edges: [],
  nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', game: 'where-in-the-world', prompt: 'Where is it?', durationMs: 30_000, ready: false,
    settings: { answer: { kind: 'spot', at: { lat: 0, lon: 0 }, name: 'Stand-in' }, ...(players ? { players } : {}) }, scoring: { kind: 'halve', distance: 100, pointsMilli: '1000000' } }] }],
});

async function room(players: Record<string, unknown> | null = { max: 2, owner: 'now' }) {
  const owner = cookieOf(await json('/api/host/claim', { token: ownerToken }));
  const sessionId = randomUUID();
  const created = await json('/api/host/rooms', { gameKey: 'picture-party', sessionId, commandId: randomUUID() }, owner);
  expect(created.statusCode).toBe(200);
  const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId }, include: { gameVersion: true } });
  // This room plays a map scene of players' photos instead.
  const definition = photosGame(players);
  const version = await prisma.gameVersion.create({ data: { gameId: session.gameVersion.gameId, number: 1000 + Math.floor(Math.random() * 1e6), definitionFormat: 2, definition, contentHash: contentHash(definition), createdById: session.gameVersion.createdById } });
  await prisma.gameSession.update({ where: { id: sessionId }, data: { gameVersionId: version.id } });
  const people: { cookie: string; id: string }[] = [];
  for (const displayName of ['Mila', 'Joris', 'Noor']) {
    const cookie = cookieOf(await json('/api/rooms/join', { roomCode: session.roomCode, displayName, joinId: randomUUID() }));
    people.push({ cookie, id: (await prisma.sessionPlayer.findFirstOrThrow({ where: { sessionId, displayName } })).id });
  }
  const service = createGameService(prisma); const host = { role: 'host' as const, creatorId: session.hostId };
  const start = async () => {
    const current = await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
    return (await service.execute(host, { formatVersion: 1, commandId: randomUUID(), sessionId, expectedRevision: current.revision, type: 'session.start' })).stageRunId!;
  };
  return { sessionId, people, start, view: (index: number) => readSessionView(prisma, { role: 'player', playerId: people[index]!.id }, sessionId),
    display: () => readSessionView(prisma, { role: 'display', sessionId }, sessionId) };
}

describe('players’ photos from the lobby', () => {
  it('stores a photo without its location data, tells the phone only that it has a place, and keeps each player to their limit', async () => {
    const r = await room(); const mila = r.people[0]!;
    const first = await upload(r.sessionId, mila.cookie, gpsJpeg());
    expect(first.json()).toEqual({ ok: true, data: { id: expect.any(String), located: true } });
    const id = first.json().data.id as string;
    const bytes = await readFile(join(mediaDirectory, r.sessionId, id));
    expect(bytes.includes(Buffer.from('Exif'))).toBe(false); expect(bytes.includes(Buffer.from('Taken at home'))).toBe(false);
    expect(await prisma.asset.findUniqueOrThrow({ where: { id } })).toMatchObject({ purpose: 'PHOTO', playerId: mila.id });
    const lobby = await r.view(0);
    expect(lobby.geoPhotos).toEqual({ max: 2, total: 1, own: [{ id, located: true, url: `/api/rooms/${r.sessionId}/assets/${id}` }] });
    expect(JSON.stringify(lobby)).not.toMatch(/Amsterdam|52\.3/);
    expect((await r.view(1)).geoPhotos).toEqual({ max: 2, total: 1, own: [] });
    // Another player's photo is not theirs to see, pin or remove before the game plays it.
    const joris = r.people[1]!;
    expect((await download(r.sessionId, id, joris.cookie)).statusCode).toBe(403);
    expect((await json(`/api/rooms/${r.sessionId}/geo-photos/${id}/pin`, { at: { lat: 1, lon: 1 } }, joris.cookie)).statusCode).toBe(403);
    expect((await app.inject({ method: 'DELETE', url: `/api/rooms/${r.sessionId}/geo-photos/${id}`, headers: { ...headers, cookie: joris.cookie } })).statusCode).toBe(403);
    expect((await upload(r.sessionId, mila.cookie, jpeg())).json().data.located).toBe(false);
    expect((await upload(r.sessionId, mila.cookie, jpeg())).statusCode).toBe(409);
  });

  it('plays a pinned photo with its owner sitting it out, and shows it to the room only then', async () => {
    const r = await room(); const [mila, joris] = r.people as [typeof r.people[0], typeof r.people[0]];
    const id = (await upload(r.sessionId, mila.cookie, jpeg())).json().data.id as string;
    // Without a place it would not play: the owner drops a pin.
    expect((await r.view(0)).geoPhotos?.own[0]?.located).toBe(false);
    expect((await json(`/api/rooms/${r.sessionId}/geo-photos/${id}/pin`, { at: { lat: 43.17, lon: 16.44 }, name: 'Hvar, Croatia' }, mila.cookie)).json()).toEqual({ ok: true, data: {} });
    expect((await download(r.sessionId, id, joris.cookie)).statusCode).toBe(403);
    const run = await r.start();
    const stage = await prisma.stageRun.findUniqueOrThrow({ where: { id: run } });
    expect((stage.eligibility as { playerIds: string[] }).playerIds.sort()).toEqual([joris.id, r.people[2]!.id].sort());
    const phone = (await r.view(1)).stage!;
    expect(phone.media).toMatchObject({ id, kind: 'image', url: `/api/rooms/${r.sessionId}/assets/${id}` });
    expect(phone.minigame).toMatchObject({ geoBy: mila.id });
    expect(phone.minigame?.geoOwn).toBeUndefined();
    expect(JSON.stringify(await r.view(1))).not.toMatch(/Hvar|43\.17/);
    expect(JSON.stringify(await r.display())).not.toMatch(/Hvar|43\.17/);
    expect((await r.view(0)).stage!.minigame).toMatchObject({ geoOwn: true });
    expect((await r.view(0)).stage!.minigame?.geoJoin).toBeUndefined();
    expect((await download(r.sessionId, id, joris.cookie)).statusCode).toBe(200);
    // Once the game runs, the photos stay as they were.
    expect((await upload(r.sessionId, joris.cookie, jpeg())).statusCode).toBe(409);
  });

  it('takes no photos for a game without such a scene, and a removed photo is gone', async () => {
    const plain = await room(null);
    expect((await upload(plain.sessionId, plain.people[0]!.cookie, jpeg())).statusCode).toBe(409);
    expect((await plain.view(0)).geoPhotos).toBeUndefined();
    const r = await room(); const mila = r.people[0]!;
    const id = (await upload(r.sessionId, mila.cookie, jpeg())).json().data.id as string;
    expect((await app.inject({ method: 'DELETE', url: `/api/rooms/${r.sessionId}/geo-photos/${id}`, headers: { ...headers, cookie: mila.cookie } })).json()).toEqual({ ok: true, data: {} });
    expect((await r.view(0)).geoPhotos?.own).toEqual([]);
    expect((await download(r.sessionId, id, mila.cookie)).statusCode).toBe(404);
  });
});
