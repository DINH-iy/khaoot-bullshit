import type { FastifyInstance, FastifyRequest } from 'fastify';
import { GallerySchema, GameIdSchema, PlayedAnswersSchema, PlayedRoomsSchema } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { createRoomGateway } from '../rooms/gateway.js';
import { allowedOrigin, newToken, RateLimiter, roomAssert, roomCookie, tokenHash } from '../rooms/security.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { ownerCreator } from '../hosting/owner-creator.js';
import { readPlayedAnswers } from './answers.js';
import { keptUntil, readGallery } from './collect.js';

/** The most games the list shows, newest first. */
const MAX_PLAYED = 500;
/** How long a pass to look at a played game's gallery from My games lasts. */
const PASS_MS = 12 * 60 * 60 * 1000;

/**
 * The gallery of a finished game (owner, 20 Dec 2026). Everyone who was in the room (players, the host, the shared
 * screen) gets it from the room; its files come from the room's own file route, which opens a finished room's files
 * to all of them. The owner (or a role that may host rooms) lists their played games, and opening one gives a read-only
 * pass (a shared-screen credential) to that finished room, so the gallery works the same. Every answer given in a played
 * game stays available to them as a table, also after the clean-up removed the room's files.
 */
export function registerGalleryRoutes(app: FastifyInstance, client: PrismaClient, config: Config, owner: OwnerAccess) {
  const gateway = createRoomGateway(client, config); const limiter = new RateLimiter(512);
  const sessionParam = (request: FastifyRequest) => { const id = GameIdSchema.safeParse((request.params as { sessionId?: string }).sessionId); roomAssert(id.success, 'INVALID_COMMAND'); return id.data; };

  app.get('/api/rooms/:sessionId/gallery', async (request, reply) => {
    try {
      const sessionId = sessionParam(request);
      roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
      const principal = await gateway.authenticate(sessionId, request.headers.cookie).catch(() => gateway.authenticate(sessionId, request.headers.cookie, true));
      roomAssert(limiter.allow(`gallery:${principal.id}`, 30), 'RATE_LIMITED');
      reply.header('cache-control', 'private, no-store');
      return { ok: true, data: GallerySchema.parse(await readGallery(client, sessionId, config.MEDIA_RETENTION_DAYS)) };
    } catch (error) { return owner.fail(reply, error); }
  });

  // My games → Played games: the owner's finished live games. Older ones have lost their files, never their answers.
  app.get('/api/host/played', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'rooms.host');
      const creator = await ownerCreator(client);
      // Practice rooms and try-outs are left out here, so they never push a real game off the list.
      const ids = await client.$queryRaw<{ id: string }[]>`SELECT s.id FROM game_sessions s WHERE s."hostId" = ${creator.id}::uuid AND s.status = 'FINISHED' AND s."endedAt" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM arcade_rounds a WHERE a."sessionId" = s.id) AND EXISTS (SELECT 1 FROM stage_runs r WHERE r."sessionId" = s.id)
        AND coalesce(s.state->>'tryout', 'false') = 'false' AND s.state->>'rehearsalOf' IS NULL ORDER BY s."endedAt" DESC LIMIT ${MAX_PLAYED}`;
      const rooms = await client.gameSession.findMany({
        where: { id: { in: ids.map(row => row.id) } },
        select: { id: true, endedAt: true, updatedAt: true, gameVersion: { select: { game: { select: { title: true } } } }, _count: { select: { players: true } } },
        orderBy: { endedAt: 'desc' },
      });
      const files = rooms.length ? await client.asset.groupBy({ by: ['sessionId'], where: { sessionId: { in: rooms.map(room => room.id) }, removedAt: null }, _count: { _all: true }, orderBy: { sessionId: 'asc' } }) : [];
      const count = new Map(files.map(row => [row.sessionId, row._count._all]));
      reply.header('cache-control', 'no-store');
      return { ok: true, data: PlayedRoomsSchema.parse(rooms.map(room => ({ sessionId: room.id, title: room.gameVersion.game.title.slice(0, 160), endedAt: room.endedAt!.toISOString(),
        keptUntil: count.has(room.id) ? keptUntil(room, config.MEDIA_RETENTION_DAYS).toISOString() : null, players: room._count.players, files: count.get(room.id) ?? 0 }))) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // Every answer of one played game, for the spreadsheet. Only for who hosts: it also says who voted for whom.
  app.get('/api/host/played/:sessionId/answers', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'rooms.host'); const sessionId = sessionParam(request);
      const creator = await ownerCreator(client);
      roomAssert(await client.gameSession.count({ where: { id: sessionId, hostId: creator.id, status: 'FINISHED' } }) === 1, 'NOT_FOUND');
      reply.header('cache-control', 'private, no-store');
      return { ok: true, data: PlayedAnswersSchema.parse(await readPlayedAnswers(client, sessionId)) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // A read-only pass to one played game: the gallery page then reads it from the room like everyone who played.
  app.post('/api/host/played/:sessionId/open', async (request, reply) => {
    try {
      const access = await owner.requirePermission(request, 'rooms.host'); const sessionId = sessionParam(request);
      const creator = await ownerCreator(client);
      roomAssert(await client.gameSession.count({ where: { id: sessionId, hostId: creator.id, status: 'FINISHED' } }) === 1, 'NOT_FOUND');
      const token = newToken(); const expiresAt = new Date(Date.now() + PASS_MS);
      await client.roomCredential.create({ data: { sessionId, role: 'DISPLAY', source: 'LOCAL_REHEARSAL', tokenHash: tokenHash(token), expiresAt } });
      app.log.info({ event: 'gallery_opened', role: access.role }, 'Played game gallery opened');
      reply.header('set-cookie', roomCookie(config, sessionId, token, expiresAt, true));
      return { ok: true, data: {} };
    } catch (error) { return owner.fail(reply, error); }
  });
}
