import type { FastifyInstance } from 'fastify';
import { GeoPlaceQuerySchema, GeoPointSchema } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { allowedOrigin, RateLimiter, roomAssert } from '../rooms/security.js';
import { countryAt, findPlace, searchPlaces } from './places.js';

/**
 * Where in the world?'s place routes. The editor searches places as the author types (`games.make`); a phone asks
 * which country is under its pin (anyone in a room: a country's name is no secret). Both read our own table only.
 */
export function registerGeoPlaces(app: FastifyInstance, client: PrismaClient, config: Config, owner: OwnerAccess) {
  const limiter = new RateLimiter(2048);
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
  app.get('/api/geo/country', async (request, reply) => {
    try {
      roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
      roomAssert(limiter.allow(`country:${request.ip}`, 240), 'RATE_LIMITED');
      const { lat, lon } = request.query as { lat?: string; lon?: string };
      const point = GeoPointSchema.safeParse({ lat: Number(lat), lon: Number(lon) }); roomAssert(point.success, 'INVALID_COMMAND');
      reply.header('cache-control', 'private, max-age=86400');
      return { ok: true, data: { country: await countryAt(client, point.data) } };
    } catch (error) { return owner.fail(reply, error); }
  });
}
