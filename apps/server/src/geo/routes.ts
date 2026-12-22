import type { FastifyInstance } from 'fastify';
import { GeoPlaceQuerySchema } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';
import { findPlace, searchPlaces } from './places.js';

/**
 * Where in the world?'s place routes: the editor searches places as the author types (`games.make`), from our own
 * table only. (The country under a phone's pin is worked out on the phone from the app's own shapes, maps/countries.)
 */
export function registerGeoPlaces(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  app.get('/api/host/geo/places', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make', 'edit');
      const query = GeoPlaceQuerySchema.safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      reply.header('cache-control', 'private, max-age=300');
      return { ok: true, data: await searchPlaces(client, query.data.q) };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.get('/api/host/geo/places/:id', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make');
      const id = (request.params as { id?: string }).id ?? ''; roomAssert(id.length > 0 && id.length <= 64, 'INVALID_COMMAND');
      const place = await findPlace(client, id); roomAssert(place, 'NOT_FOUND');
      reply.header('cache-control', 'private, max-age=3600');
      return { ok: true, data: place };
    } catch (error) { return owner.fail(reply, error); }
  });
}
