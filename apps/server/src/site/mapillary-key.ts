import type { FastifyInstance } from 'fastify';
import { MapillaryKeyAddSchema, type MapillaryKeyListed } from '@party/contracts';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';

// The owner's Mapillary token for street view and Surprise me (owner, 22 Dec 2026: in Admin). One row in site_settings.
// The editor's lookups use it on the server; street view's viewer needs it in the browser too (Mapillary client tokens
// are made for that), so phones that show a street get it. Admin only ever sees its end again.
const KEY = 'mapillaryToken';
const StoredSchema = z.object({ token: z.string(), addedAt: z.iso.datetime() }).strict();

export async function readMapillaryToken(client: Pick<PrismaClient, 'siteSetting'>): Promise<string | null> {
  const row = await client.siteSetting.findUnique({ where: { key: KEY } });
  return StoredSchema.safeParse(row?.value).data?.token ?? null;
}
// Views ask often (every phone's view of a street round): the token is read again at most every 30 s, or after Admin changes it.
let cache: { token: string | null; at: number } | null = null;
export async function mapillaryTokenForRooms(client: Pick<PrismaClient, 'siteSetting'>) {
  if (cache && Date.now() - cache.at < 30_000) return cache.token;
  const token = await readMapillaryToken(client); cache = { token, at: Date.now() }; return token;
}
const listed = (stored: z.infer<typeof StoredSchema> | null): MapillaryKeyListed => stored ? { set: true, ending: stored.token.slice(-4), addedAt: stored.addedAt } : { set: false };

export function registerMapillaryKey(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  const read = async () => StoredSchema.safeParse((await client.siteSetting.findUnique({ where: { key: KEY } }))?.value).data ?? null;
  app.get('/api/host/mapillary-key', async (request, reply) => {
    try { owner.requireOwner(request); return { ok: true, data: listed(await read()) }; } catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/mapillary-key', async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      const parsed = MapillaryKeyAddSchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const stored = { token: parsed.data.token, addedAt: new Date().toISOString() };
      await client.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: stored }, update: { value: stored } }); cache = null;
      return { ok: true, data: listed(stored) };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/mapillary-key/remove', async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      await client.siteSetting.deleteMany({ where: { key: KEY } }); cache = null;
      return { ok: true, data: listed(null) };
    } catch (error) { return owner.fail(reply, error); }
  });
}
