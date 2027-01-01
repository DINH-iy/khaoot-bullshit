import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { GameIdSchema, GeoPlaceQuerySchema, GeoPointSchema, LIBRARY_LIMITS } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { versionDefinition } from '../game/definition.js';
import { createRoomGateway, lockRoom, recordRoomChange } from '../rooms/gateway.js';
import { allowedOrigin, RateLimiter, RoomError, roomAssert } from '../rooms/security.js';
import { photoLocation, photoPlace, withoutMetadata } from '../geo/photo.js';
import { searchPlaces } from '../geo/places.js';
import { placeAnswer } from '../geo/packs.js';
import { countryName } from '@party/contracts';
import { photosScene, pinned, roomPhotos, withPhoto, without } from '../minigames/where-in-the-world/room-photos.js';
import { defaultMediaDirectory, removeStored, sniffMedia, storeBytes, SESSION_MEDIA_BYTES, UploadTooLarge } from './media.js';

const PinSchema = z.strictObject({ at: GeoPointSchema, name: z.string().trim().min(1).max(120).nullable().optional(), country: z.string().max(3).nullable().optional() });

/**
 * Players' photos for a map round, added from the phone in the lobby (page 42; owner, 22 Dec 2026). The photo's location
 * is read, then every bit of its metadata is cut out before it is stored as a room file; a photo that cannot be cleaned
 * is refused. Its place goes into the room's state (the answer, which no phone gets before the reveal). Without a
 * location the phone drops a pin, with the place search. Only while the room waits in its lobby.
 */
export function registerGeoPhotoRoutes(app: FastifyInstance, client: PrismaClient, config: Config) {
  const directory = config.MEDIA_DIR ?? defaultMediaDirectory;
  const gateway = createRoomGateway(client, config); const limiter = new RateLimiter(1024);
  let active = 0;
  const status: Partial<Record<string, number>> = { UNAUTHORIZED: 401, CREDENTIAL_EXPIRED: 401, FORBIDDEN: 403, ORIGIN_REJECTED: 403, FILE_TOO_LARGE: 413, UNSUPPORTED_MEDIA: 415, RATE_LIMITED: 429, STORAGE_FULL: 507, INVALID_STATE: 409 };
  const ids = (request: FastifyRequest) => {
    const params = request.params as { sessionId?: string; photoId?: string };
    const sessionId = GameIdSchema.safeParse(params.sessionId); roomAssert(sessionId.success, 'INVALID_COMMAND');
    const photoId = params.photoId === undefined ? null : GameIdSchema.safeParse(params.photoId);
    roomAssert(!photoId || photoId.success, 'INVALID_COMMAND');
    return { sessionId: sessionId.data, photoId: photoId?.data ?? null };
  };
  /** The player, in a room whose lobby is open and whose game takes players' photos. */
  const lobbyPlayer = async (request: FastifyRequest, sessionId: string) => {
    roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
    const principal = await gateway.authenticate(sessionId, request.headers.cookie);
    roomAssert(principal.actor.role === 'player', 'FORBIDDEN');
    const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { status: true, gameVersion: { select: { id: true, definition: true } } } });
    const scene = photosScene(versionDefinition(session.gameVersion));
    roomAssert(session.status === 'LOBBY' && scene, 'INVALID_STATE');
    return { principal, playerId: principal.actor.playerId, max: scene.max };
  };
  /** Changes the room's photos under the room's lock, and tells every screen. */
  const change = (sessionId: string, update: (photos: ReturnType<typeof roomPhotos>) => ReturnType<typeof roomPhotos>) => client.$transaction(async tx => {
    await lockRoom(tx, sessionId);
    const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { status: true, state: true } });
    roomAssert(session.status === 'LOBBY', 'INVALID_STATE');
    await tx.gameSession.update({ where: { id: sessionId }, data: { state: { ...(session.state as object), geoPhotos: update(roomPhotos(session.state)) } } });
    await recordRoomChange(tx, sessionId, 'room.geoPhotos');
  });
  const fail = (reply: { header: (name: string, value: string) => { code: (code: number) => { send: (body: unknown) => unknown } } }, error: unknown) => {
    const code = error instanceof UploadTooLarge ? 'FILE_TOO_LARGE' : error instanceof RoomError ? error.code : 'GAME_UNAVAILABLE';
    if (code === 'GAME_UNAVAILABLE') app.log.warn({ event: 'geo_photo_failed' }, 'Player photo failed');
    return reply.header('connection', 'close').code(status[code] ?? (code === 'GAME_UNAVAILABLE' ? 500 : 400)).send({ ok: false, error: { code } });
  };

  void app.register(async scope => {
    scope.addContentTypeParser('application/octet-stream', (_request, payload, done) => { done(null, payload); });
    scope.post('/api/rooms/:sessionId/geo-photos', async (request, reply) => {
      let stored: string | null = null; let counted = false; const { sessionId } = ids(request);
      try {
        const { principal, playerId, max } = await lobbyPlayer(request, sessionId);
        roomAssert(limiter.allow(`geo-photo:${principal.id}`, 20), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > LIBRARY_LIMITS.image) throw new UploadTooLarge();
        const used = await client.asset.aggregate({ where: { sessionId, removedAt: null }, _sum: { byteSize: true } });
        roomAssert((used._sum.byteSize ?? 0) < SESSION_MEDIA_BYTES, 'STORAGE_FULL');
        roomAssert(active < 4, 'RATE_LIMITED'); active++; counted = true;
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of request.body as Readable) { size += (chunk as Buffer).length; if (size > LIBRARY_LIMITS.image) throw new UploadTooLarge(); chunks.push(chunk as Buffer); }
        const bytes = Buffer.concat(chunks);
        roomAssert(sniffMedia(bytes.subarray(0, 64))?.kind === 'IMAGE', 'UNSUPPORTED_MEDIA');
        const at = photoLocation(bytes);
        // Only a photo we could clean of its location (and the camera, and everything else) is kept.
        const clean = withoutMetadata(bytes); roomAssert(clean, 'UNSUPPORTED_MEDIA');
        const id = randomUUID(); const kept = await storeBytes(clean, directory, sessionId, id); stored = id;
        const place = at ? photoPlace(at) : null;
        const contentType = clean[0] === 0x89 ? 'image/png' : 'image/jpeg';
        await client.asset.create({ data: { id, sessionId, playerId, stageRunId: null, kind: 'IMAGE', purpose: 'PHOTO', contentType, byteSize: kept.byteSize, sha256: kept.sha256 } });
        await change(sessionId, photos => withPhoto(photos, { id, playerId, at, name: placeName(place), country: place?.country ?? null, addedAt: new Date().toISOString() }, max));
        stored = null;
        return { ok: true, data: { id, located: at !== null } };
      } catch (error) {
        if (stored) { await removeStored(directory, sessionId, stored).catch(() => undefined); await client.asset.updateMany({ where: { id: stored }, data: { removedAt: new Date() } }).catch(() => undefined); }
        return fail(reply, error);
      } finally { if (counted) active--; }
    });
  });
  // A pin for a photo without a location (or one the player moves), with the place they searched for.
  app.post('/api/rooms/:sessionId/geo-photos/:photoId/pin', async (request, reply) => {
    try {
      const { sessionId, photoId } = ids(request); const { principal, playerId } = await lobbyPlayer(request, sessionId);
      roomAssert(limiter.allow(`geo-pin:${principal.id}`, 60), 'RATE_LIMITED');
      const body = PinSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      const place = body.data.name ? null : photoPlace(body.data.at);
      await change(sessionId, photos => pinned(photos, photoId!, playerId, body.data.at, body.data.name ?? placeName(place), body.data.country ?? place?.country ?? null));
      return { ok: true, data: {} };
    } catch (error) { return fail(reply, error); }
  });
  // A player takes one of their photos out again (the red bin).
  app.delete('/api/rooms/:sessionId/geo-photos/:photoId', async (request, reply) => {
    try {
      const { sessionId, photoId } = ids(request); const { playerId } = await lobbyPlayer(request, sessionId);
      await change(sessionId, photos => without(photos, photoId!, playerId));
      await removeStored(directory, sessionId, photoId!).catch(() => undefined);
      await client.asset.updateMany({ where: { id: photoId!, sessionId, purpose: 'PHOTO' }, data: { removedAt: new Date() } });
      return { ok: true, data: {} };
    } catch (error) { return fail(reply, error); }
  });
  // The place search for Drop a pin: our own place table, as in the editor.
  app.get('/api/rooms/:sessionId/geo-places', async (request, reply) => {
    try {
      const { sessionId } = ids(request); const { principal } = await lobbyPlayer(request, sessionId);
      roomAssert(limiter.allow(`geo-search:${principal.id}`, 120), 'RATE_LIMITED');
      const query = GeoPlaceQuerySchema.safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      return { ok: true, data: await searchPlaces(client, query.data.q) };
    } catch (error) { return fail(reply, error); }
  });
}

/** A photo's place in words: the nearest town (“Lisbon, Portugal”), else its country. */
function placeName(place: ReturnType<typeof photoPlace> | null): string | null {
  if (!place) return null;
  return place.town ? placeAnswer(place.town).name ?? null : place.country ? countryName(place.country, 'en') : null;
}
