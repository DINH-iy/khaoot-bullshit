import type { FastifyInstance } from 'fastify';
import { GoogleStreetKeyAddSchema, MapillaryKeyAddSchema, type MapillaryKeyListed } from '@party/contracts';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';

// The owner's street view keys (Admin › Street view), one row each in site_settings; Admin only ever sees their end again.
// Mapillary (owner, 22 Dec 2026): the editor's lookups use it on the server, and street view's viewer needs it in the
// browser too (Mapillary client tokens are made for that), so phones that show a Mapillary street get it.
// Google (owner, 24 Dec 2026): only ever used on the server, for the editor's lookups and a run's street pictures.
const StoredSchema = z.object({ token: z.string(), addedAt: z.iso.datetime() }).strict();
type Client = Pick<PrismaClient, 'siteSetting'>;

function siteToken(key: string) {
  const read = async (client: Client) => StoredSchema.safeParse((await client.siteSetting.findUnique({ where: { key } }))?.value).data ?? null;
  // Views and street pictures ask often: the token is read again at most every 30 s, or after Admin changes it.
  let cache: { token: string | null; at: number } | null = null;
  return {
    read,
    token: async (client: Client) => (await read(client))?.token ?? null,
    cached: async (client: Client) => {
      if (cache && Date.now() - cache.at < 30_000) return cache.token;
      const token = (await read(client))?.token ?? null; cache = { token, at: Date.now() }; return token;
    },
    forget: () => { cache = null; },
  };
}
const mapillary = siteToken('mapillaryToken');
const google = siteToken('googleStreetKey');

export const readMapillaryToken = (client: Client) => mapillary.token(client);
export const mapillaryTokenForRooms = (client: Client) => mapillary.cached(client);
export const readGoogleStreetKey = (client: Client) => google.token(client);
export const googleStreetKeyForRooms = (client: Client) => google.cached(client);

const listed = (stored: z.infer<typeof StoredSchema> | null): MapillaryKeyListed => stored ? { set: true, ending: stored.token.slice(-4), addedAt: stored.addedAt } : { set: false };

function registerToken(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess, path: string, token: ReturnType<typeof siteToken>, key: string, schema: typeof MapillaryKeyAddSchema) {
  app.get(path, async (request, reply) => {
    try { owner.requireOwner(request); return { ok: true, data: listed(await token.read(client)) }; } catch (error) { return owner.fail(reply, error); }
  });
  app.post(path, async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      const parsed = schema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const stored = { token: parsed.data.token, addedAt: new Date().toISOString() };
      await client.siteSetting.upsert({ where: { key }, create: { key, value: stored }, update: { value: stored } }); token.forget();
      return { ok: true, data: listed(stored) };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.post(`${path}/remove`, async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      await client.siteSetting.deleteMany({ where: { key } }); token.forget();
      return { ok: true, data: listed(null) };
    } catch (error) { return owner.fail(reply, error); }
  });
}

export function registerMapillaryKey(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  registerToken(app, client, owner, '/api/host/mapillary-key', mapillary, 'mapillaryToken', MapillaryKeyAddSchema);
  registerToken(app, client, owner, '/api/host/google-street-key', google, 'googleStreetKey', GoogleStreetKeyAddSchema);
}
