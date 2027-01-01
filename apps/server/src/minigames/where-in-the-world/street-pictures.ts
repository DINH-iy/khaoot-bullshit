import type { FastifyInstance } from 'fastify';
import { GOOGLE_STREET_VIEWS, type GeoSettings } from '@party/contracts';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { versionDefinition } from '../../game/definition.js';
import { locateRunStage } from '../../game/graph.js';
import { googleStill } from '../../geo/google-street.js';
import { googleStreetKeyForRooms } from '../../site/mapillary-key.js';
import { RateLimiter } from '../../rooms/security.js';

/**
 * A Google street's pictures (owner, 24 Dec 2026: Static Street View, four directions, through our server). A screen
 * asks for picture 0–3 of a run, never of a place: /api/geo/street/<run>/<view> fetches it from Google as it is asked
 * for and keeps none (Google's terms), so neither the address nor the reply says where it is, and the key stays here.
 * Every picture is a paid load past Google's free ones: each address (a whole home behind one router, if it comes
 * through a proxy) is held to a number a minute, and each run to a ceiling an hour, so nobody can run up the bill.
 */
const PER_ADDRESS = 120; const PER_RUN = 1200;

export function registerStreetPictures(app: FastifyInstance, client: PrismaClient) {
  const limiter = new RateLimiter(4096);
  app.get('/api/geo/street/:run/:view', async (request, reply) => {
    const params = z.object({ run: z.uuid(), view: z.coerce.number().int().min(0).max(GOOGLE_STREET_VIEWS - 1) }).safeParse(request.params);
    if (!params.success) return reply.code(404).send();
    const { run: id, view } = params.data;
    if (!limiter.allow(`device:${request.ip}:${id}`, PER_ADDRESS) || !limiter.allow(`run:${id}`, PER_RUN, 60 * 60_000)) return reply.code(429).send();
    const run = await client.stageRun.findUnique({ where: { id }, select: { nodeKey: true, stageKey: true, presentation: true, session: { select: { status: true, gameVersion: { select: { id: true, definition: true } } } } } });
    if (!run || run.session.status === 'FINISHED') return reply.code(404).send();
    const stage = locateRunStage(versionDefinition(run.session.gameVersion), run)?.stage;
    const street = stage?.kind === 'minigame' && stage.game === 'where-in-the-world' ? (stage.settings as GeoSettings).secret?.street : undefined;
    const key = street ? await googleStreetKeyForRooms(client) : null;
    if (!street || !key) return reply.code(404).send();
    const still = await googleStill(street, view, key).catch((error: unknown) => {
      request.log.warn({ event: 'geo_street_picture_failed', reason: error instanceof Error ? error.message.slice(0, 120) : 'unknown' }, 'A Google street picture did not load'); return null;
    });
    if (!still) return reply.code(502).send();
    // Kept by this browser only, for the round: a phone turning back does not load it again.
    return reply.header('content-type', still.type).header('cache-control', 'private, max-age=900').header('x-content-type-options', 'nosniff').send(still.bytes);
  });
}
