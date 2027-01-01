import { randomUUID } from 'node:crypto';
import { io as connect, type Socket } from 'socket.io-client';
import { generateKeyPair, SignJWT } from 'jose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { RoomReply, RoomSnapshot, CommandReceipt } from '@party/contracts';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { createTokenVerifier } from '../../../src/auth/auth.js';
import { provisionRehearsal } from '../../../src/rooms/rehearsal.js';
import { preparedGame } from '../../../src/game/prepared-game.js';
import { parseDefinition, type GameDefinition } from '../../../src/game/definition.js';
import { reconcileEmptyRooms } from '../../../src/rooms/idle-close.js';
import { createRoomGateway } from '../../../src/rooms/gateway.js';
import { cookieName, tokenHash } from '../../../src/rooms/security.js';
import { createGameService } from '../../../src/game/service.js';
import { readRoomState } from '../../../src/rooms/reclaim.js';
import { answer, db, fixture, prisma } from '../game-fixture.js';

const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'a'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173', AUTH_ISSUER: 'https://identity.example/', AUTH_AUDIENCE: 'party-api', AUTH_JWKS_URL: 'https://identity.example/keys' });
const headers = { origin: config.PUBLIC_ORIGIN, 'x-party-request': '1' }; const sockets: Socket[] = [];
let app: ReturnType<typeof buildApp>; let url: string; let keys: Awaited<ReturnType<typeof generateKeyPair>>;
beforeAll(async () => {
  keys = await generateKeyPair('RS256');
  app = buildApp(config, { database: { ...db, close: async () => {} }, verifyToken: createTokenVerifier(config, keys.publicKey)! });
  url = await app.listen({ host: '127.0.0.1', port: 0 });
});
afterEach(() => { for (const socket of sockets.splice(0)) socket.disconnect(); });
afterAll(async () => { await app.close(); await db.close(); });
async function api(path: string, body: unknown, cookie?: string) {
  return app.inject({ method: 'POST', url: path, payload: JSON.stringify(body), headers: { ...headers, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) } });
}
function extractCookie(response: Awaited<ReturnType<typeof api>>) { return String(response.headers['set-cookie']).split(';')[0]!; }
async function room(definition?: GameDefinition) {
  const f = await provisionRehearsal(prisma, definition); const response = await api(`/api/rooms/${f.sessionId}/claim`, { token: f.hostToken });
  expect(response.statusCode).toBe(200); return { ...f, cookie: extractCookie(response) };
}
async function player(f: Awaited<ReturnType<typeof room>>, displayName = 'Alex', joinId = randomUUID()) {
  const response = await api('/api/rooms/join', { roomCode: f.roomCode, displayName, joinId });
  expect(response.statusCode).toBe(200); return { cookie: extractCookie(response), joinId };
}
async function socketFor(sessionId: string, cookie?: string, options: { display?: true; transports?: ('polling' | 'websocket')[]; origin?: string } = {}) {
  const socket = connect(url, { autoConnect: false, forceNew: true, auth: { sessionId, ...(options.display ? { display: true } : {}) },
    transports: options.transports ?? ['websocket'], extraHeaders: { Origin: options.origin ?? config.PUBLIC_ORIGIN, ...(cookie ? { Cookie: cookie } : {}) }, reconnectionAttempts: 5, reconnectionDelay: 100, reconnectionDelayMax: 300, timeout: 2000 }); sockets.push(socket);
  await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect(); }); return socket;
}
function emit<T>(socket: Socket, event: string, input: unknown): Promise<T> {
  return new Promise((resolve, reject) => socket.timeout(5000).emit(event, input, (error: Error | null, reply: RoomReply<T>) => {
    if (error) reject(error); else if (!reply.ok) reject(Object.assign(new Error(reply.error.code), reply.error)); else resolve(reply.data);
  }));
}
const sync = (socket: Socket, sessionId: string) => emit<RoomSnapshot>(socket, 'room.sync', { sessionId });
function socketEvent(socket: Socket, event: string): Promise<void> {
  return new Promise((resolve, reject) => { const timeout = setTimeout(() => reject(new Error(`Missing ${event}`)), 5000); socket.once(event, () => { clearTimeout(timeout); resolve(); }); });
}
async function hostCommand(socket: Socket, sessionId: string, type: string, extra: Record<string, unknown> = {}) {
  const state = await sync(socket, sessionId);
  return emit<CommandReceipt>(socket, 'room.command', { formatVersion: 1, sessionId, commandId: randomUUID(), expectedRevision: state.view.revision, type, ...extra });
}

describe('verified HTTP admission and actual Socket.IO networking', () => {
  it('passes the host\'s play, pause and restart for the scene\'s media to the shared screen only', async () => {
    const f = await room(); const grant = await api(`/api/rooms/${f.sessionId}/display`, {}, f.cookie); const token = grant.json().data.token as string;
    const displayCookie = extractCookie(await api(`/api/rooms/${f.sessionId}/claim`, { token }));
    const display = await socketFor(f.sessionId, displayCookie, { display: true }); const host = await socketFor(f.sessionId, f.cookie);
    const phone = await socketFor(f.sessionId, (await player(f)).cookie);
    const stageRunId = randomUUID();
    const heard = new Promise<{ action: string; stageRunId: string; id: number }>((resolve, reject) => { const timeout = setTimeout(() => reject(new Error('Missing media control')), 3000); display.once('room.mediaControl', data => { clearTimeout(timeout); resolve(data); }); });
    host.emit('room.mediaControl', { stageRunId, action: 'restart' });
    expect(await heard).toMatchObject({ stageRunId, action: 'restart' });
    // A player cannot run the shared screen's media, and phones never receive the controls.
    const quiet = new Promise<boolean>(resolve => { const got = () => resolve(false); display.once('room.mediaControl', got); phone.once('room.mediaControl', got); setTimeout(() => { display.off('room.mediaControl', got); resolve(true); }, 400); });
    phone.emit('room.mediaControl', { stageRunId, action: 'pause' });
    expect(await quiet).toBe(true);
  });

  it('plays soundboard sounds on the screens only, one at a time and with a wait per player; keeps the host\'s own words from the phones', async () => {
    const f = await room(); const alex = await player(f, 'Alex'); const sam = await player(f, 'Sam');
    const host = await socketFor(f.sessionId, f.cookie); const one = await socketFor(f.sessionId, alex.cookie); const two = await socketFor(f.sessionId, sam.cookie);
    const next = <T>(socket: Socket, event: string) => new Promise<T>((resolve, reject) => { const timeout = setTimeout(() => reject(new Error(`Missing ${event}`)), 3000); socket.once(event, (data: T) => { clearTimeout(timeout); resolve(data); }); });
    const silent = (socket: Socket, event: string) => new Promise<boolean>(resolve => { const heard = () => resolve(false); socket.once(event, heard); setTimeout(() => { socket.off(event, heard); resolve(true); }, 400); });
    // The game has no soundboard of its own: the four standard sounds. A sound number past them is ignored.
    expect((await sync(one, f.sessionId)).view.party?.sounds).toHaveLength(4);
    const nothing = silent(host, 'room.sound'); one.emit('room.sound', { sound: 7 }); expect(await nothing).toBe(true);
    const heard = next<{ playerId: string; sound: number }>(host, 'room.sound'); const sent = next<{ until: number }>(one, 'room.soundSent');
    one.emit('room.sound', { sound: 1 });
    expect(await heard).toMatchObject({ sound: 1 }); expect((await sent).until).toBeGreaterThan(Date.now() + 15_000);
    // Phones never hear sounds; the same player waits, and while a sound plays nobody else can start one.
    const quietPhone = silent(two, 'room.sound');
    const again = next<{ until: number }>(one, 'room.soundBusy'); one.emit('room.sound', { sound: 0 }); await again;
    const other = next<{ until: number }>(two, 'room.soundBusy'); two.emit('room.sound', { sound: 0 }); await other;
    expect(await quietPhone).toBe(true);
    // The host switches the soundboard off: no sound at all.
    expect((await api(`/api/rooms/${f.sessionId}/settings`, { soundboard: false }, f.cookie)).statusCode).toBe(200);
    const off = silent(host, 'room.sound'); two.emit('room.sound', { sound: 2 }); expect(await off).toBe(true);
    // The host's own words: only the host sets and sees them.
    expect((await api(`/api/rooms/${f.sessionId}/words`, { words: ['molen'], pairs: [] }, alex.cookie)).statusCode).toBe(403);
    expect((await api(`/api/rooms/${f.sessionId}/words`, { words: ['molen'], pairs: [['zon', 'maan']] }, f.cookie)).statusCode).toBe(200);
    expect((await sync(host, f.sessionId)).ownWords).toEqual({ words: ['molen'], pairs: [['zon', 'maan']] });
    const phoneView = await sync(one, f.sessionId);
    expect(phoneView.ownWords).toBeUndefined(); expect(JSON.stringify(phoneView)).not.toMatch(/molen|maan/);
    // Which word games the game plays (the host's Your words is offered for those only): the host's to know, not the phones'.
    expect((await sync(host, f.sessionId)).wordGames).toEqual([]); expect(phoneView.wordGames).toBeUndefined();
  });

  it('keeps moderation and closing host-only and bans a linked account in this room only', async () => {
    const f = await room(); const guest = await player(f); const host = await socketFor(f.sessionId, f.cookie);
    const phone = await socketFor(f.sessionId, guest.cookie);
    const state = await sync(phone, f.sessionId); const playerId = state.selfPlayerId!;
    await expect(emit(phone, 'room.command', {
      formatVersion: 1, sessionId: f.sessionId, commandId: randomUUID(), expectedRevision: state.view.revision, type: 'player.moderate', playerId, displayName: 'Changed',
    })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect((await api(`/api/rooms/${f.sessionId}/close`, {}, guest.cookie)).statusCode).toBe(403);
    expect((await api(`/api/rooms/${f.sessionId}/revoke`, { playerId, ban: true }, f.cookie)).json().error.code).toBe('INVALID_COMMAND');
    await hostCommand(host, f.sessionId, 'player.moderate', { playerId, displayName: 'New name' });
    expect((await sync(phone, f.sessionId)).players.find(player => player.id === playerId)?.displayName).toBe('New name');

    const name = `Room ban ${randomUUID().slice(0, 8)}`;
    const account = await prisma.person.create({ data: { name, nameKey: name.toLowerCase(), linkHash: tokenHash(randomUUID()) } });
    const gateway = createRoomGateway(prisma, config);
    const joinAsPerson = (roomCode: string) => gateway.join({ roomCode, displayName: name, joinId: randomUUID() }, account);
    await joinAsPerson(f.roomCode);
    const accountSeat = (await sync(host, f.sessionId)).players.find(player => player.displayName === name)!;
    expect(accountSeat.canBan).toBe(true);
    expect((await sync(phone, f.sessionId)).players.find(player => player.id === accountSeat.id)?.canBan).toBeUndefined();
    expect((await api(`/api/rooms/${f.sessionId}/revoke`, { playerId: accountSeat.id }, f.cookie)).statusCode).toBe(200);
    await expect(joinAsPerson(f.roomCode)).resolves.toMatchObject({ sessionId: f.sessionId });
    expect((await api(`/api/rooms/${f.sessionId}/revoke`, { playerId: accountSeat.id, ban: true }, f.cookie)).statusCode).toBe(200);
    await expect(joinAsPerson(f.roomCode)).rejects.toMatchObject({ code: 'SEAT_DENIED' });
    const other = await room();
    await expect(joinAsPerson(other.roomCode)).resolves.toMatchObject({ sessionId: other.sessionId });
    expect((await api(`/api/rooms/${f.sessionId}/close`, {}, f.cookie)).statusCode).toBe(200);
    expect(await sync(phone, f.sessionId)).toMatchObject({ roomClosed: true, view: { status: 'FINISHED' } });
  });

  it('lets only the host change a player\'s look or draw their picture, with pictures of that player only', async () => {
    const f = await room(); const alex = await player(f); await player(f, 'Sam'); const host = await socketFor(f.sessionId, f.cookie);
    const phone = await socketFor(f.sessionId, alex.cookie);
    const seats = (await sync(host, f.sessionId)).players; const alexId = seats.find(seat => seat.displayName === 'Alex')!.id; const samId = seats.find(seat => seat.displayName === 'Sam')!.id;
    const lookOf = async () => (await sync(phone, f.sessionId)).players.find(seat => seat.id === alexId)!.look;
    const drawing = { purpose: 'avatar', drawing: { v: 1, strokes: [{ c: 0, w: 8, p: [10, 10, 200, 200] }] } };

    // The host sets a character, then a drawn picture made for this player.
    const character = { color: 2, body: 'blob', eyes: 'happy', mouth: 'smile', hat: 'none', extra: 'none' };
    await hostCommand(host, f.sessionId, 'player.moderate', { playerId: alexId, look: character });
    expect(await lookOf()).toMatchObject(character);
    const drawn = await api(`/api/rooms/${f.sessionId}/drawings?playerId=${alexId}`, drawing, f.cookie);
    expect(drawn.statusCode).toBe(200); const assetId = drawn.json().data.assetId as string;
    await hostCommand(host, f.sessionId, 'player.moderate', { playerId: alexId, look: { ...character, picture: { assetId, kind: 'drawing' } } });
    expect((await lookOf()).picture).toEqual({ assetId, kind: 'drawing' });
    // Another player's picture cannot be given to Alex; a player cannot draw for someone else or change their look.
    await expect(hostCommand(host, f.sessionId, 'player.moderate', { playerId: samId, look: { ...character, picture: { assetId, kind: 'drawing' } } })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    expect((await api(`/api/rooms/${f.sessionId}/drawings?playerId=${samId}`, drawing, alex.cookie)).statusCode).toBe(403);
    await expect(emit(phone, 'room.command', { formatVersion: 1, sessionId: f.sessionId, commandId: randomUUID(), expectedRevision: (await sync(phone, f.sessionId)).view.revision,
      type: 'player.moderate', playerId: alexId, randomLook: true })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    // A new random look replaces the character and the picture.
    await hostCommand(host, f.sessionId, 'player.moderate', { playerId: alexId, randomLook: true });
    expect((await lookOf()).picture).toBeUndefined();
  });

  it('persists empty room deadlines, resets them on reconnect and honors keep open', async () => {
    const f = await room();
    const start = new Date('2026-11-19T19:00:00Z');
    const tick = (seconds: number, occupied = false) => reconcileEmptyRooms(prisma,
      new Set(occupied ? [f.sessionId] : []), id => occupied && id === f.sessionId, new Date(start.getTime() + seconds * 1000));
    const read = () => prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await prisma.gameSession.update({ where: { id: f.sessionId }, data: { state: { idleCloseMinutes: 1, keepOpen: false } } });
    await tick(0);
    expect((await read()).idleCloseAt?.toISOString()).toBe('2026-11-19T19:01:00.000Z');
    await tick(59, true);
    expect((await read()).idleCloseAt).toBeNull();
    await tick(60);
    expect((await read()).idleCloseAt?.toISOString()).toBe('2026-11-19T19:02:00.000Z');
    expect((await api(`/api/rooms/${f.sessionId}/settings`, { keepOpen: true }, f.cookie)).statusCode).toBe(200);
    await tick(121);
    expect(await read()).toMatchObject({ status: 'LOBBY', idleCloseAt: null });
    expect((await api(`/api/rooms/${f.sessionId}/settings`, { keepOpen: false }, f.cookie)).statusCode).toBe(200);
    await tick(122);
    await tick(182);
    expect(await read()).toMatchObject({ status: 'FINISHED', idleCloseAt: null });
  });

  it('verifies signed host identities, ownership and idempotent room creation', async () => {
    const f = await fixture();
    const token = await new SignJWT({ scope: 'games:write' }).setProtectedHeader({ alg: 'RS256' }).setIssuer(config.AUTH_ISSUER!).setAudience('party-api').setSubject(f.creator.subject).setIssuedAt().setExpirationTime('5m').sign(keys.privateKey);
    const body = { sessionId: randomUUID(), commandId: randomUUID(), gameVersionId: f.version.id };
    const request = () => app.inject({ method: 'POST', url: '/api/rooms', payload: body, headers: { ...headers, authorization: `Bearer ${token}` } });
    const first = await request(); const second = await request();
    expect(first.statusCode).toBe(200); expect(second.json()).toEqual(first.json()); expect(extractCookie(second)).toBe(extractCookie(first));
    expect((await api('/api/rooms', body)).statusCode).toBe(403);
    const forged = await app.inject({ method: 'POST', url: '/api/rooms', payload: body, headers: { ...headers, authorization: 'Bearer forged' } }); expect(forged.statusCode).toBe(403);
  });
  it('rejects missing credentials, forged roles, cross-room access and hostile origins', async () => {
    const f = await room(); const other = await room(); const p = await player(f);
    await expect(socketFor(f.sessionId)).rejects.toThrow('Room access denied');
    await expect(socketFor(other.sessionId, p.cookie)).rejects.toThrow('Room access denied');
    await expect(socketFor(f.sessionId, p.cookie, { origin: 'https://evil.example' })).rejects.toThrow();
    const client = await socketFor(f.sessionId, p.cookie);
    await expect(emit(client, 'room.command', { formatVersion: 1, type: 'session.start', sessionId: f.sessionId, commandId: randomUUID(), expectedRevision: 2 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(emit(client, 'room.sync', { sessionId: other.sessionId })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const csrf = await app.inject({ method: 'POST', url: `/api/rooms/${f.sessionId}/claim`, payload: { token: f.hostToken }, headers: { ...headers, origin: 'https://evil.example' } }); expect(csrf.statusCode).toBe(401);
  });
  it('retries lost joins without duplicate players and never recovers identity from a nickname', async () => {
    const f = await room(); const first = await player(f, 'Same name'); const retry = await player(f, 'Different retry name', first.joinId);
    expect(retry.cookie).toBe(first.cookie); expect(await prisma.sessionPlayer.count({ where: { sessionId: f.sessionId } })).toBe(1);
    const another = await player(f, 'Same name'); expect(another.cookie).not.toBe(first.cookie);
    expect((await prisma.playerCredential.findMany({ where: { sessionId: f.sessionId } })).every(row => /^[0-9a-f]{64}$/.test(row.tokenHash))).toBe(true);
  });
  it('tells the join screen how many players are in the room and whether it started, and nothing for a wrong code', async () => {
    const f = await room();
    const look = async (code: string) => app.inject({ method: 'GET', url: `/api/rooms/look/${code}`, headers });
    expect((await look(f.roomCode)).json()).toMatchObject({ ok: true, data: { players: 0, started: false } });
    await player(f, 'One'); await player(f, 'Two');
    expect((await look(f.roomCode)).json()).toMatchObject({ ok: true, data: { players: 2, started: false } });
    const unknown = f.roomCode === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ';
    const missing = await look(unknown); expect(missing.statusCode).toBe(404); expect(missing.json()).toMatchObject({ ok: false, error: { code: 'ROOM_NOT_AVAILABLE' } });
  });
  it.each(['websocket', 'polling'] as const)('authenticates %s transport and measures round trips', async transport => {
    const f = await room(); const p = await player(f); const client = await socketFor(f.sessionId, p.cookie, { transports: [transport] });
    expect((await sync(client, f.sessionId)).role).toBe('player');
    const heartbeat = await emit<{ nonce: string }>(client, 'room.heartbeat', { nonce: 'test' }); expect(heartbeat.nonce).toBe('test');
  });
  it('keeps display access read-only and separate from the host cookie', async () => {
    const f = await room(); const grant = await api(`/api/rooms/${f.sessionId}/display`, {}, f.cookie); const token = grant.json().data.token as string;
    const claim = await api(`/api/rooms/${f.sessionId}/claim`, { token }); const displayCookie = extractCookie(claim);
    expect(displayCookie.startsWith(cookieName(f.sessionId, true))).toBe(true);
    const display = await socketFor(f.sessionId, displayCookie, { display: true }); const host = await socketFor(f.sessionId, f.cookie);
    expect((await sync(display, f.sessionId)).role).toBe('display'); expect((await sync(host, f.sessionId)).role).toBe('host');
    await expect(emit(display, 'room.command', { formatVersion: 1, sessionId: f.sessionId, type: 'session.start', commandId: randomUUID(), expectedRevision: 1 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
  it('gives the pictures of the scene Next brings to the host and the shared screen, never to phones', async () => {
    const picture = randomUUID(); const start = preparedGame.nodes.find(node => node.key === preparedGame.startNodeKey)!;
    const pictured = { ...preparedGame, nodes: preparedGame.nodes.map(node => node !== start ? node : { ...node, stages: node.stages.map((stage, index) => index ? stage : { ...stage, media: { id: picture, kind: 'image' as const } }) }) } as GameDefinition;
    const f = await room(pictured);
    const grant = await api(`/api/rooms/${f.sessionId}/display`, {}, f.cookie); const claim = await api(`/api/rooms/${f.sessionId}/claim`, { token: grant.json().data.token as string });
    const display = await socketFor(f.sessionId, extractCookie(claim), { display: true }); const host = await socketFor(f.sessionId, f.cookie);
    const p = await player(f); const phone = await socketFor(f.sessionId, p.cookie);
    expect((await sync(host, f.sessionId)).nextPictures).toEqual([`/api/media/${picture}`]);
    const shown = await sync(display, f.sessionId); expect(shown.nextPictures).toEqual([`/api/media/${picture}`]); expect(shown.runningOrder).toBeUndefined();
    const own = await sync(phone, f.sessionId); expect(own.nextPictures).toBeUndefined(); expect(JSON.stringify(own)).not.toContain(picture);
  });
  it('names every library file of the game for the host and the shared screen to load in the lobby, never for phones, and tells the host how far the screen is', async () => {
    const [picture, video, song] = [randomUUID(), randomUUID(), randomUUID()];
    for (const [id, kind, contentType] of [[picture, 'IMAGE', 'image/webp'], [video, 'VIDEO', 'video/mp4'], [song, 'AUDIO', 'audio/mpeg']] as const)
      await prisma.gameMedia.create({ data: { id, kind, contentType, byteSize: 10, sha256: '0'.repeat(64), name: kind } });
    // One file per scene, later scenes too: pictures first, then songs, then videos.
    const files = { quiz: { id: picture, kind: 'image' as const }, challenge: { id: song, kind: 'audio' as const }, joke: { id: video, kind: 'video' as const } };
    const media = { ...preparedGame, nodes: preparedGame.nodes.map(node => ({ ...node, stages: node.stages.map((stage, index) => index ? stage : { ...stage, media: files[node.key as keyof typeof files] }) })) } as GameDefinition;
    const f = await room(media);
    const grant = await api(`/api/rooms/${f.sessionId}/display`, {}, f.cookie); const claim = await api(`/api/rooms/${f.sessionId}/claim`, { token: grant.json().data.token as string });
    const display = await socketFor(f.sessionId, extractCookie(claim), { display: true }); const host = await socketFor(f.sessionId, f.cookie);
    const p = await player(f); const phone = await socketFor(f.sessionId, p.cookie);
    const named = [{ url: `/api/media/${picture}`, kind: 'image', bytes: 10 }, { url: `/api/media/${song}`, kind: 'audio', bytes: 10 }, { url: `/api/media/${video}`, kind: 'video', bytes: 10 }];
    expect((await sync(host, f.sessionId)).gameMedia).toEqual(named);
    expect((await sync(display, f.sessionId)).gameMedia).toEqual(named);
    const own = await sync(phone, f.sessionId); expect(own.gameMedia).toBeUndefined(); expect(JSON.stringify(own)).not.toContain(video);
    // The screen's progress reaches the host's screens only; a phone cannot send it.
    const heard = new Promise<{ screenMedia?: unknown }>(resolve => host.on('room.files', (data: { screenMedia?: unknown }) => { if (data.screenMedia) resolve(data); }));
    phone.emit('room.media-ready', { done: 3, total: 3, failed: 0 });
    display.emit('room.media-ready', { done: 1, total: 3, failed: 0 });
    expect((await heard).screenMedia).toEqual({ done: 1, total: 3, failed: 0 });
  });
  it('makes the host\'s phone a second host screen without a seat, which only the owner\'s screen hands out and can stop', async () => {
    const f = await room(); const path = `/api/rooms/${f.sessionId}`; const ada = await player(f, 'Ada');
    const phone = await socketFor(f.sessionId, ada.cookie);
    // Only the host makes a remote link.
    expect((await api(`${path}/remote`, {}, ada.cookie)).statusCode).toBe(403);
    const token = (await api(`${path}/remote`, {}, f.cookie)).json().data.token as string;
    const remoteCookie = extractCookie(await api(`${path}/claim`, { token }));
    expect(remoteCookie.startsWith(`${cookieName(f.sessionId)}=`)).toBe(true);
    const remote = await socketFor(f.sessionId, remoteCookie);
    const seen = await sync(remote, f.sessionId);
    expect(seen).toMatchObject({ role: 'host', remote: true, selfPlayerId: null, hostPhone: false });
    // No seat: the room still has one player, and the phone is no screen (alone with it, phones show the round's picture).
    expect(seen.players.map(entry => entry.displayName)).toEqual(['Ada']);
    expect((await sync(phone, f.sessionId)).screenConnected).toBe(false);
    const host = await socketFor(f.sessionId, f.cookie);
    const laptop = await sync(host, f.sessionId);
    expect(laptop).toMatchObject({ remoteConnected: true }); expect(laptop.remote).toBeUndefined();
    // Everything the host does: start, moderate a player, any room setting, close answers (and its receipt).
    const stageRunId = (await hostCommand(remote, f.sessionId, 'session.start')).stageRunId!;
    await hostCommand(remote, f.sessionId, 'player.moderate', { playerId: seen.players[0]!.id, displayName: 'Bea' });
    expect((await sync(phone, f.sessionId)).players[0]!.displayName).toBe('Bea');
    expect((await api(`${path}/settings`, { showScores: false }, remoteCookie)).statusCode).toBe(200);
    const closed = await hostCommand(remote, f.sessionId, 'stage.close', { stageRunId });
    expect((await emit<{ receipt: CommandReceipt }>(remote, 'room.receipt', { commandId: closed.commandId })).receipt).toEqual(closed);
    // It plays no part: it cannot answer.
    await expect(emit(remote, 'room.command', answer(f.sessionId, stageRunId))).rejects.toBeTruthy();
    // A remote does not hand out more remotes.
    expect((await api(`${path}/remote`, {}, remoteCookie)).statusCode).toBe(403);
    // Stop remote: its access ends and it is let go.
    const gone = socketEvent(remote, 'disconnect');
    expect((await api(`${path}/remote/stop`, {}, f.cookie)).statusCode).toBe(200); await gone;
    await expect(socketFor(f.sessionId, remoteCookie)).rejects.toMatchObject({ message: 'Room access denied' });
    expect((await sync(host, f.sessionId)).remoteConnected).toBe(false);
  });
  it('lets an assigned phone play and operate rounds, and keeps the birthday vote private', async () => {
    const f = await room(); const path = `/api/rooms/${f.sessionId}`;
    const host = await socketFor(f.sessionId, f.cookie);
    const ada = await player(f, 'Ada'); const ben = await player(f, 'Ben'); const cleo = await player(f, 'Cleo');
    const phone = await socketFor(f.sessionId, ada.cookie);
    const benPhone = await socketFor(f.sessionId, ben.cookie);
    const cleoPhone = await socketFor(f.sessionId, cleo.cookie);
    const playerId = (await sync(phone, f.sessionId)).selfPlayerId!;
    const roomRow = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await prisma.gameSession.update({ where: { id: f.sessionId }, data: { state: { ...readRoomState(roomRow.state), birthdayVote: true } } });

    expect((await api(`${path}/host-phone`, { playerId }, ben.cookie)).statusCode).toBe(403);
    await expect(hostCommand(phone, f.sessionId, 'session.start')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect((await api(`${path}/host-phone`, { playerId }, f.cookie)).statusCode).toBe(200);
    expect(await sync(phone, f.sessionId)).toMatchObject({ hostPhone: true, role: 'player' });
    expect(await sync(benPhone, f.sessionId)).toMatchObject({ hostPhone: false });
    expect((await api(`${path}/settings`, { autoRevealSeconds: 0 }, ben.cookie)).statusCode).toBe(403);
    expect((await api(`${path}/settings`, { autoRevealSeconds: 0, showScores: false }, ada.cookie)).statusCode).toBe(403);
    expect((await api(`${path}/settings`, { autoRevealSeconds: 0 }, ada.cookie)).statusCode).toBe(200);
    const stageRunId = (await hostCommand(phone, f.sessionId, 'session.start')).stageRunId!;
    await emit(phone, 'room.command', answer(f.sessionId, stageRunId));
    expect((await sync(phone, f.sessionId)).view.ownSubmission).not.toBeNull();

    expect((await api(`${path}/birthday-vote`, { vote: true }, ada.cookie)).statusCode).toBe(403);
    expect((await api(`${path}/birthday-vote`, { vote: true }, f.cookie)).statusCode).toBe(403);
    expect((await api(`${path}/birthday-vote`, { vote: true }, ben.cookie)).statusCode).toBe(200);
    expect((await sync(cleoPhone, f.sessionId)).birthdayVote).toEqual({ voted: false, ready: false });
    expect((await api(`${path}/birthday-vote`, { vote: true }, cleo.cookie)).statusCode).toBe(200);
    expect((await sync(benPhone, f.sessionId)).birthdayVote).toEqual({ voted: true, ready: true });
    expect((await sync(host, f.sessionId)).birthdayVote).toBeUndefined();
    expect((await sync(phone, f.sessionId)).birthdayVote).toBeUndefined();

    const closed = await hostCommand(phone, f.sessionId, 'stage.close', { stageRunId });
    const saved = await emit<{ receipt: CommandReceipt }>(phone, 'room.receipt', { commandId: closed.commandId });
    expect(saved.receipt).toEqual(closed);
    await expect.poll(async () => (await sync(cleoPhone, f.sessionId)).view.stage?.revealed, { timeout: 5000 }).toBe(true);
    expect((await api(`${path}/host-phone`, { playerId: null }, f.cookie)).statusCode).toBe(200);
    await expect(hostCommand(phone, f.sessionId, 'stage.advance', { stageRunId })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  }, 12000);

  it('supports twenty real clients, private submissions, retries and reconnect state restoration', async () => {
    const f = await room(); const host = await socketFor(f.sessionId, f.cookie); const players = [];
    for (let i = 0; i < 20; i++) { const p = await player(f, `Player ${i}`); players.push(await socketFor(f.sessionId, p.cookie)); }
    const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
    const commands = players.map(() => answer(f.sessionId, stageRunId));
    // Sent again while the first is still being done (no confirmation in time): the copy gets the same result, no second answer.
    const again = emit<CommandReceipt>(players[1]!, 'room.command', commands[1]);
    const receipts = Promise.all(players.map((socket, i) => emit<CommandReceipt>(socket, 'room.command', commands[i])));
    // Another command on the same connection meanwhile is still one too many.
    await expect(emit(players[2]!, 'room.command', answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(await again).toEqual((await receipts)[1]);
    // Confirmed from memory and written behind within about a second (game/answer-desk.ts): once written, a copy gets the
    // same answer, with the room's revision it was written at.
    const same = (receipt: CommandReceipt) => ({ ...receipt, revision: expect.any(Number) });
    await expect.poll(() => prisma.scoreEntry.count({ where: { sessionId: f.sessionId } }), { timeout: 3000 }).toBe(20);
    expect(await emit(players[0]!, 'room.command', commands[0])).toEqual(same((await receipts)[0]!));
    const before = await sync(players[0]!, f.sessionId); expect(before.view.standings).toEqual([]); expect(before.view.ownSubmission).not.toBeNull();
    const hostState = await sync(host, f.sessionId); expect(hostState.view.ownSubmission).toBeNull(); expect(JSON.stringify(hostState)).not.toContain('correctChoiceKey');
    const reconnected = socketEvent(players[0]!, 'connect'); players[0]!.io.engine!.close(); await reconnected;
    expect((await sync(players[0]!, f.sessionId)).selfPlayerId).toBe(before.selfPlayerId);
    expect((await sync(players[0]!, f.sessionId)).view.ownSubmission).toEqual(before.view.ownSubmission);
    const recovered = await emit<{ receipt: CommandReceipt }>(players[0]!, 'room.receipt', { commandId: commands[0]!.commandId }); expect(recovered.receipt).toEqual(same((await receipts)[0]!));
    const otherReceipt = await emit<{ receipt: null }>(players[1]!, 'room.receipt', { commandId: commands[0]!.commandId }); expect(otherReceipt.receipt).toBeNull();
    for (const socket of players) socket.disconnect(); host.disconnect();
  }, 15000);
  it('passes a Pass the pencil drawer\'s live strokes on, the last of a quick run too (a finished stroke is never dropped)', async () => {
    const definition = parseDefinition({ formatVersion: 2, title: 'Relay', startNodeKey: 'relay', edges: [],
      nodes: [{ key: 'relay', stages: [{ key: 'play', kind: 'minigame', prompt: 'Draw a castle', ready: false, game: 'relay-drawing', settings: { secondsPerTurn: 10, voteSeconds: 30 }, durationMs: null, placementMilli: ['10000'],
        play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'host' } }, answers: 'everyone', points: 'members' } }] }] });
    const f = await room(definition); const host = await socketFor(f.sessionId, f.cookie); const phones: Socket[] = [];
    for (let i = 0; i < 4; i++) { const p = await player(f, `Player ${i}`); phones.push(await socketFor(f.sessionId, p.cookie)); }
    const ids = await Promise.all(phones.map(async socket => (await sync(socket, f.sessionId)).selfPlayerId!));
    const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
    for (const [index, teamIndex] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await hostCommand(host, f.sessionId, 'teams.assign', { stageRunId, playerId: ids[index], teamIndex });
    await hostCommand(host, f.sessionId, 'teams.confirm', { stageRunId });
    const relay = (await sync(host, f.sessionId)).view.stage!.minigame!.relay!;
    const drawer = ids.indexOf(relay.teams.find(team => team.drawers.includes(ids[0]!))!.drawers[0]!);
    const watcher = phones[drawer === 0 ? 1 : 0]!; const seen: { strokeId: number; count: number; stroke: { p: number[] } | null }[] = [];
    watcher.on('drawing.live', message => seen.push(message));
    // The other team's phones show their own picture; they are not sent this one.
    let otherTeam = 0; phones[2]!.on('drawing.live', () => { otherTeam++; });
    // The first turn takes strokes from shortly before it starts.
    await new Promise(resolve => setTimeout(resolve, 1500));
    const stroke = (points: number) => ({ c: 0, w: 4, p: Array.from({ length: points * 2 }, (_, i) => i) });
    phones[drawer]!.emit('drawing.stroke', { stageRunId, turn: 0, strokeId: 0, stroke: stroke(2), count: 1 });
    phones[drawer]!.emit('drawing.stroke', { stageRunId, turn: 0, strokeId: 0, stroke: { c: 0, w: 4, p: [4, 5] }, count: 1, from: 4 }); // its new points only
    phones[drawer]!.emit('drawing.stroke', { stageRunId, turn: 0, strokeId: 0, stroke: stroke(5), count: 1 }); // finished
    phones[drawer]!.emit('drawing.stroke', { stageRunId, turn: 0, strokeId: 1, stroke: null, count: 1 }); // an undo right after
    await expect.poll(() => seen.at(-1)?.strokeId, { timeout: 3000 }).toBe(1);
    expect(seen.find(message => message.strokeId === 0 && message.stroke?.p.length === 10)).toBeTruthy();
    expect(seen.length).toBeLessThanOrEqual(3); // the new points may give way to the finished stroke
    expect(otherTeam).toBe(0);
    // Someone who is not drawing this turn is not passed on.
    const count = seen.length; phones[drawer === 0 ? 1 : 0]!.emit('drawing.stroke', { stageRunId, turn: 0, strokeId: 0, stroke: stroke(2), count: 1 });
    await new Promise(resolve => setTimeout(resolve, 300)); expect(seen.length).toBe(count);
  }, 20000);
  it('revokes access on an established connection and rejects expired credentials and production rehearsal keys', async () => {
    const f = await room(); const p = await player(f); const socket = await socketFor(f.sessionId, p.cookie); const state = await sync(socket, f.sessionId);
    const disconnected = socketEvent(socket, 'disconnect'); await api(`/api/rooms/${f.sessionId}/revoke`, { playerId: state.selfPlayerId }, f.cookie); await disconnected;
    await expect(socketFor(f.sessionId, p.cookie)).rejects.toThrow('Room access denied');
    const second = await player(f, 'Expiring');
    await prisma.playerCredential.updateMany({ where: { sessionId: f.sessionId, revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 10000) } });
    await expect(socketFor(f.sessionId, second.cookie)).rejects.toThrow('Room access denied');
    const production = createRoomGateway(prisma, { ...config, NODE_ENV: 'production', PUBLIC_ORIGIN: 'https://party.example' });
    await expect(production.authenticate(f.sessionId, f.cookie)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await prisma.roomCredential.findUnique({ where: { tokenHash: tokenHash(f.hostToken) } })).not.toBeNull();
  });
  it('restarts the server, pauses the recovered room, and restores identity and the saved answer', async () => {
    const f = await room(); const p = await player(f); const host = await socketFor(f.sessionId, f.cookie); const client = await socketFor(f.sessionId, p.cookie);
    const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
    const command = answer(f.sessionId, stageRunId); const receipt = await emit(client, 'room.command', command); const original = await sync(client, f.sessionId);
    await prisma.roomCredential.updateMany({ where: { sessionId: f.sessionId, role: 'HOST' }, data: { createdAt: new Date(Date.now() - 10000), expiresAt: new Date(Date.now() - 1000) } });
    client.disconnect(); host.disconnect(); await app.close();
    app = buildApp(config, { database: { ...db, close: async () => {} }, verifyToken: createTokenVerifier(config, keys.publicKey)! });
    url = await app.listen({ host: '127.0.0.1', port: Number(new URL(url).port) });
    const rejoined = await socketFor(f.sessionId, p.cookie); const recovered = await sync(rejoined, f.sessionId);
    expect(recovered.view.status).toBe('PAUSED'); expect(recovered.selfPlayerId).toBe(original.selfPlayerId); expect(recovered.view.ownSubmission).toEqual(original.view.ownSubmission);
    // The answer confirmed from memory was written before the planned stop (game/answer-desk.ts): the same answer again.
    expect(await emit(rejoined, 'room.command', command)).toEqual({ ...(receipt as CommandReceipt), revision: expect.any(Number) });
    expect(await prisma.scoreEntry.count({ where: { stageRunId } })).toBe(1);
  });
  it('checks the sign-in again for every command on a connection, and after a refusal for its syncs too', async () => {
    const f = await room(); const p = await player(f); const socket = await socketFor(f.sessionId, p.cookie); await sync(socket, f.sessionId);
    // Revoked without the connection being let go: the sync's own read refuses it, the next asks say why, a command at once.
    await prisma.playerCredential.updateMany({ where: { sessionId: f.sessionId }, data: { revokedAt: new Date() } });
    await expect(emit(socket, 'room.sync', { sessionId: f.sessionId })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(emit(socket, 'room.sync', { sessionId: f.sessionId })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(emit(socket, 'room.command', { formatVersion: 1, sessionId: f.sessionId, type: 'session.start', commandId: randomUUID(), expectedRevision: 1 })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(emit(socket, 'room.sync', { sessionId: f.sessionId })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
  it('rechecks a revoked credential inside the command transaction even with a previously verified actor', async () => {
    const f = await room(); const p = await player(f); const host = await socketFor(f.sessionId, f.cookie);
    const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
    const gateway = createRoomGateway(prisma, config); const principal = await gateway.authenticate(f.sessionId, p.cookie);
    await gateway.revoke(f.sessionId, principal);
    await expect(createGameService(prisma).execute(principal.actor, answer(f.sessionId, stageRunId))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.submission.count({ where: { stageRunId } })).toBe(0);
  });
  it('contains malformed and oversized packets without taking the server down', async () => {
    const f = await room(); const p = await player(f); const client = await socketFor(f.sessionId, p.cookie);
    await expect(emit(client, 'room.command', { sessionId: f.sessionId, role: 'host', type: 'session.start' })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    expect(await emit(client, 'room.heartbeat', { nonce: 'still-alive' })).toMatchObject({ nonce: 'still-alive' });
    const disconnected = socketEvent(client, 'disconnect'); client.emit('room.command', { sessionId: f.sessionId, text: 'x'.repeat(17000) }); await disconnected;
    expect((await app.inject('/api/health/live')).statusCode).toBe(200);
    const fresh = await socketFor(f.sessionId, p.cookie); expect((await sync(fresh, f.sessionId)).role).toBe('player');
  });
});

describe('taking over a seat from a new phone', () => {
  const seatsOf = async (code: string) => (await app.inject({ method: 'GET', url: `/api/rooms/seats/${code}`, headers })).json().data as { approval: boolean; started?: boolean; seats: { id: string; displayName: string; team?: string; points?: number; awayMinutes?: number }[] };
  const reclaim = (roomCode: string, playerId: string, requestId: string) => api('/api/rooms/reclaim', { roomCode, playerId, requestId });
  const hostPost = (f: Awaited<ReturnType<typeof room>>, path: string, body: unknown) => api(`/api/rooms/${f.sessionId}/${path}`, body, f.cookie);
  const seatOf = async (f: Awaited<ReturnType<typeof room>>, name: string) => (await prisma.sessionPlayer.findFirstOrThrow({ where: { sessionId: f.sessionId, displayName: name } })).id;

  it('offers only seats without a connected phone, and moves the seat with its score to the new phone', async () => {
    const f = await room(); const host = await socketFor(f.sessionId, f.cookie);
    const ada = await player(f, 'Ada'); const ben = await player(f, 'Ben');
    const adaSocket = await socketFor(f.sessionId, ada.cookie); await socketFor(f.sessionId, ben.cookie);
    const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
    const receipt = await emit<CommandReceipt>(adaSocket, 'room.command', answer(f.sessionId, stageRunId));
    expect((await seatsOf(f.roomCode)).seats).toEqual([]);
    const adaId = await seatOf(f, 'Ada');
    expect((await hostPost(f, 'host-phone', { playerId: adaId })).statusCode).toBe(200);
    expect((await sync(adaSocket, f.sessionId)).hostPhone).toBe(true);
    expect((await reclaim(f.roomCode, adaId, randomUUID())).json()).toEqual({ ok: false, error: { code: 'SEAT_UNAVAILABLE' } });

    const gone = socketEvent(adaSocket, 'disconnect'); adaSocket.disconnect(); await gone;
    // The free seat with what the take-over screen shows: its points so far and how long ago its phone left.
    await expect.poll(async () => (await seatsOf(f.roomCode)).seats).toEqual([{ id: adaId, displayName: 'Ada', points: 0, awayMinutes: 0 }]);
    expect((await seatsOf(f.roomCode)).started).toBe(true);
    // Approval is off by default: the new phone gets the seat at once.
    const requestId = randomUUID(); const taken = await reclaim(f.roomCode, adaId, requestId);
    expect(taken.json()).toEqual({ ok: true, data: { status: 'approved', sessionId: f.sessionId } });
    const newPhone = extractCookie(taken); expect(newPhone).not.toBe(ada.cookie);
    // Repeating the same request returns the same access; a second takeover of the now-taken seat by another phone works only while it is disconnected.
    expect(extractCookie(await reclaim(f.roomCode, adaId, requestId))).toBe(newPhone);
    // The old phone is told its seat was taken over elsewhere (board StDenied), not just refused.
    await expect(socketFor(f.sessionId, ada.cookie)).rejects.toMatchObject({ message: 'Room access denied', data: { code: 'SEAT_TAKEN' } });
    const continued = await socketFor(f.sessionId, newPhone);
    const state = await sync(continued, f.sessionId);
    expect(state.selfPlayerId).toBe(adaId);
    expect(state.hostPhone).toBe(false);
    expect((await sync(host, f.sessionId)).hostPhonePlayerId).toBeNull();
    expect(state.view.ownSubmission?.id).toBe(receipt.submissionId);
    expect(await prisma.sessionPlayer.count({ where: { sessionId: f.sessionId } })).toBe(2);
    expect(await prisma.playerCredential.count({ where: { sessionId: f.sessionId, playerId: adaId, revokedAt: null } })).toBe(1);
    expect((await reclaim(f.roomCode, adaId, randomUUID())).json().error.code).toBe('SEAT_UNAVAILABLE');
    // A player the host removed is never offered.
    const benId = await seatOf(f, 'Ben');
    await hostPost(f, 'revoke', { playerId: benId });
    // Removed is not “taken over”: that phone is only refused.
    await expect(socketFor(f.sessionId, ben.cookie)).rejects.toMatchObject({ data: { code: 'UNAUTHORIZED' } });
    await expect.poll(async () => (await seatsOf(f.roomCode)).seats).toEqual([]);
    expect((await reclaim(f.roomCode, benId, randomUUID())).json().error.code).toBe('SEAT_UNAVAILABLE');
  });

  it('leaves the points out of the seat list when the room hides scores from players', async () => {
    const f = await room(); const ada = await player(f, 'Ada');
    const adaSocket = await socketFor(f.sessionId, ada.cookie);
    expect((await hostPost(f, 'settings', { showScores: false })).statusCode).toBe(200);
    const gone = socketEvent(adaSocket, 'disconnect'); adaSocket.disconnect(); await gone;
    await expect.poll(async () => (await seatsOf(f.roomCode)).seats.map(seat => seat.displayName)).toEqual(['Ada']);
    const [seat] = (await seatsOf(f.roomCode)).seats;
    expect(seat).not.toHaveProperty('points');
    expect(seat?.awayMinutes).toBe(0);
    expect((await seatsOf(f.roomCode)).started).toBe(false);
  });

  it('waits for the host when approval is switched on, and lets only the host decide', async () => {
    const f = await room(); const host = await socketFor(f.sessionId, f.cookie);
    const ada = await player(f, 'Ada'); const adaId = await seatOf(f, 'Ada');
    expect((await hostPost(f, 'settings', { reclaimApproval: true })).statusCode).toBe(200);
    expect((await api(`/api/rooms/${f.sessionId}/settings`, { reclaimApproval: false }, ada.cookie)).statusCode).toBe(403);
    expect((await seatsOf(f.roomCode)).approval).toBe(true);

    const first = randomUUID(); const second = randomUUID();
    expect((await reclaim(f.roomCode, adaId, first)).json()).toEqual({ ok: true, data: { status: 'pending', sessionId: null } });
    expect(String((await reclaim(f.roomCode, adaId, first)).headers['set-cookie'] ?? '')).toBe('');
    await reclaim(f.roomCode, adaId, second);
    const pending = (await sync(host, f.sessionId)).seatRequests;
    expect(pending.map(request => request.requestId).sort()).toEqual([first, second].sort());
    expect((await sync(await socketFor(f.sessionId, ada.cookie), f.sessionId)).seatRequests).toEqual([]);
    expect((await api(`/api/rooms/${f.sessionId}/seat-requests`, { requestId: first, approve: true }, ada.cookie)).statusCode).toBe(403);

    expect((await hostPost(f, 'seat-requests', { requestId: second, approve: false })).statusCode).toBe(200);
    expect((await reclaim(f.roomCode, adaId, second)).json().error.code).toBe('SEAT_DENIED');
    // The host may approve even though the old phone is connected; that phone is then disconnected.
    const oldPhone = await socketFor(f.sessionId, ada.cookie); const kicked = socketEvent(oldPhone, 'disconnect');
    expect((await hostPost(f, 'seat-requests', { requestId: first, approve: true })).statusCode).toBe(200);
    await kicked;
    const approved = await reclaim(f.roomCode, adaId, first);
    expect(approved.json().data.status).toBe('approved');
    expect((await sync(await socketFor(f.sessionId, extractCookie(approved)), f.sessionId)).selfPlayerId).toBe(adaId);
    await expect(socketFor(f.sessionId, ada.cookie)).rejects.toThrow('Room access denied');
    expect((await sync(host, f.sessionId)).seatRequests).toEqual([]);
    expect((await hostPost(f, 'seat-requests', { requestId: first, approve: true })).statusCode).toBe(403);
  });
});

it('keeps room chat opt-in, limits team and private messages to their audiences, and gives the host report and mute controls', async () => {
  const f = await room();
  const [ada, bo, cal] = await Promise.all([player(f, 'Ada'), player(f, 'Bo'), player(f, 'Cal')]);
  const chat = `/api/rooms/${f.sessionId}/chat`;
  const get = (cookie: string) => app.inject({ method: 'GET', url: chat, headers: { ...headers, cookie } });
  expect((await api(chat, { channel: 'room', text: 'Disabled' }, ada.cookie)).statusCode).toBe(403);
  const settings = `/api/rooms/${f.sessionId}/settings`;
  expect((await api(settings, { chat: true }, ada.cookie)).statusCode).toBe(403);
  expect((await api(settings, { chat: true }, f.cookie)).statusCode).toBe(200);
  const seats = await prisma.sessionPlayer.findMany({ where: { sessionId: f.sessionId } });
  const id = (name: string) => seats.find(seat => seat.displayName === name)!.id;
  const lineup = await prisma.teamLineup.create({ data: { sessionId: f.sessionId, number: 1, carryover: { formatVersion: 1, scope: 'game', carryover: 'fresh' } } });
  const team = await prisma.sessionTeam.create({ data: { sessionId: f.sessionId, name: 'Red' } });
  await prisma.teamMember.createMany({ data: ['Ada', 'Bo'].map(name => ({ sessionId: f.sessionId, lineupId: lineup.id, teamId: team.id, playerId: id(name) })) });
  expect((await api(chat, { channel: 'room', text: 'Everyone' }, ada.cookie)).statusCode).toBe(200);
  expect((await api(chat, { channel: 'team', text: 'Red team' }, ada.cookie)).statusCode).toBe(200);
  expect((await api(chat, { channel: 'private', recipientId: id('Cal'), text: 'Private to Cal' }, ada.cookie)).statusCode).toBe(200);
  const messages = async (cookie: string) => (await get(cookie)).json().data.messages as { id: string; text: string; reported?: boolean }[];
  expect((await messages(bo.cookie)).map(entry => entry.text)).toEqual(['Everyone', 'Red team']);
  expect((await messages(cal.cookie)).map(entry => entry.text)).toEqual(['Everyone', 'Private to Cal']);
  expect((await messages(f.cookie)).map(entry => entry.text)).toEqual(['Everyone']);
  const secret = (await messages(cal.cookie))[1]!;
  expect((await api(`${chat}/moderation`, { action: 'report', messageId: secret.id }, bo.cookie)).statusCode).toBe(403);
  expect((await api(`${chat}/moderation`, { action: 'report', messageId: secret.id }, cal.cookie)).statusCode).toBe(200);
  expect((await messages(f.cookie))[1]).toMatchObject({ text: 'Private to Cal', reported: true });
  expect((await api(`${chat}/moderation`, { action: 'show', messageId: secret.id }, f.cookie)).statusCode).toBe(403);
  expect((await api(`${chat}/moderation`, { action: 'mute', playerId: id('Ada'), muted: true }, f.cookie)).statusCode).toBe(200);
  expect((await api(chat, { channel: 'room', text: 'Muted' }, ada.cookie)).statusCode).toBe(403);
  expect((await api(settings, { chat: false }, f.cookie)).statusCode).toBe(200);
  expect((await get(cal.cookie)).statusCode).toBe(403);
  expect((await api(settings, { chat: true }, f.cookie)).statusCode).toBe(200);
  expect(await messages(cal.cookie)).toEqual([]);
});

it('lets only the host put the scores on screen between rounds, never in the lobby, and Next takes them away', async () => {
  const f = await room(); const p = await player(f, 'Ada');
  const host = await socketFor(f.sessionId, f.cookie); const phone = await socketFor(f.sessionId, p.cookie);
  const settings = `/api/rooms/${f.sessionId}/settings`;
  expect((await api(settings, { scoresShown: true }, f.cookie)).statusCode).toBe(403);
  const stageRunId = (await hostCommand(host, f.sessionId, 'session.start')).stageRunId!;
  expect((await api(settings, { scoresShown: true }, p.cookie)).statusCode).toBe(403);
  await hostCommand(host, f.sessionId, 'stage.close', { stageRunId });
  expect((await api(settings, { scoresShown: true }, f.cookie)).statusCode).toBe(200);
  expect((await sync(phone, f.sessionId)).settings.scoresShown).toBe(true);
  // Saved with the room: a restart keeps them on screen; Next takes them away in the same step.
  expect((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state).toMatchObject({ scoresShown: true });
  await hostCommand(host, f.sessionId, 'stage.advance', { stageRunId });
  expect((await sync(phone, f.sessionId)).settings.scoresShown).toBeUndefined();
});
it('sends a chat photo to the room as a JPEG only, shows it to the room only, and lets the host remove it', async () => {
  const f = await room();
  const [ada, bo] = await Promise.all([player(f, 'Ada'), player(f, 'Bo')]);
  const chat = `/api/rooms/${f.sessionId}/chat`;
  expect((await api(`/api/rooms/${f.sessionId}/settings`, { chat: true }, f.cookie)).statusCode).toBe(200);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const upload = (cookie: string, body: Buffer, type = 'image/jpeg') => app.inject({ method: 'POST', url: `${chat}/picture?width=640&height=480`, headers: { ...headers, cookie, 'content-type': type }, payload: body });
  // Only a real JPEG, only from a player.
  expect((await upload(ada.cookie, Buffer.from('<svg/>'))).statusCode).toBe(403);
  expect((await upload(ada.cookie, jpeg, 'image/png')).statusCode).toBe(415);
  expect((await upload(f.cookie, jpeg)).statusCode).toBe(403);
  expect((await upload(ada.cookie, jpeg)).statusCode).toBe(200);
  const read = async (cookie: string) => (await app.inject({ method: 'GET', url: chat, headers: { ...headers, cookie } })).json().data.messages as { id: string; picture?: { id: string; width: number } }[];
  const [message] = (await read(bo.cookie)).filter(entry => entry.picture);
  expect(message?.picture?.width).toBe(640);
  const fetchPicture = (cookie: string) => app.inject({ method: 'GET', url: `${chat}/picture/${message!.picture!.id}`, headers: { ...headers, cookie } });
  const seen = await fetchPicture(bo.cookie);
  expect(seen.statusCode).toBe(200); expect(seen.headers['content-type']).toBe('image/jpeg'); expect(seen.headers['cache-control']).toBe('private, no-store');
  expect(seen.rawPayload.equals(jpeg)).toBe(true);
  // Someone outside the room cannot fetch it; a player cannot remove it; the host can, and then it is gone.
  expect((await app.inject({ method: 'GET', url: `${chat}/picture/${message!.picture!.id}`, headers })).statusCode).toBe(403);
  expect((await api(`${chat}/moderation`, { action: 'remove', messageId: message!.id }, bo.cookie)).statusCode).toBe(403);
  expect((await api(`${chat}/moderation`, { action: 'remove', messageId: message!.id }, f.cookie)).statusCode).toBe(200);
  expect((await fetchPicture(bo.cookie)).statusCode).toBe(403);
  expect((await read(bo.cookie)).some(entry => entry.picture)).toBe(false);
});

describe('test bench phones', () => {
  it('a phone that joins from a bench seat is remembered as a bench phone; one that joins normally is not', async () => {
    const f = await room();
    const gateway = createRoomGateway(prisma, config);
    // A bench seat joins only when the host allows bench phones.
    await expect(gateway.join({ roomCode: f.roomCode, displayName: 'Player 1', joinId: randomUUID() }, null, true)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await prisma.gameSession.update({ where: { id: f.sessionId }, data: { state: { ...(session.state as object), testBench: true } } });
    await gateway.join({ roomCode: f.roomCode, displayName: 'Player 1', joinId: randomUUID() }, null, true);
    await gateway.join({ roomCode: f.roomCode, displayName: 'Real', joinId: randomUUID() });
    const players = await prisma.sessionPlayer.findMany({ where: { sessionId: f.sessionId }, select: { id: true, displayName: true } });
    const state = readRoomState((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state);
    expect(state.benchPlayers).toEqual([players.find(p => p.displayName === 'Player 1')!.id]);
  });
});
