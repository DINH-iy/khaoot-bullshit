import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { KlipyKeyAddSchema, KLIPY_KEYS_MAX, type KlipyKeyListed } from '@party/contracts';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';

// The owner's KLIPY API keys for chat GIFs (decision 3, 11 Dec 2026): one row in site_settings, in the order added.
// Phones call KLIPY themselves (KLIPY's terms), so a key reaches the phones of rooms with chat on; when one key hits its
// rate limit the phone tries the next. Admin only ever sees the end of a key.
const KEY = 'klipyKeys';
const StoredSchema = z.array(z.object({ id: z.uuid(), key: z.string(), addedAt: z.iso.datetime() }).strict()).max(KLIPY_KEYS_MAX);
type Stored = z.infer<typeof StoredSchema>;

export async function readKlipyKeys(client: PrismaClient): Promise<Stored> {
  const row = await client.siteSetting.findUnique({ where: { key: KEY } });
  const parsed = StoredSchema.safeParse(row?.value); return parsed.success ? parsed.data : [];
}
// Phones ask for the chat every 3 s: the keys are read again at most every 30 s, or at once after Admin changes them.
const cache = new WeakMap<PrismaClient, { keys: string[]; at: number }>();
export async function klipyKeysForRooms(client: PrismaClient) {
  const hit = cache.get(client); if (hit && Date.now() - hit.at < 30_000) return hit.keys;
  const keys = (await readKlipyKeys(client)).map(entry => entry.key); cache.set(client, { keys, at: Date.now() }); return keys;
}
const listed = (keys: Stored): KlipyKeyListed[] => keys.map(entry => ({ id: entry.id, ending: entry.key.slice(-4), addedAt: entry.addedAt }));

export function registerKlipyKeys(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  const write = async (keys: Stored) => { await client.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: keys }, update: { value: keys } }); cache.delete(client); };
  app.get('/api/host/klipy-keys', async (request, reply) => {
    try { owner.requireOwner(request); return { ok: true, data: listed(await readKlipyKeys(client)) }; } catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/klipy-keys', async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      const parsed = KlipyKeyAddSchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const keys = await readKlipyKeys(client);
      roomAssert(keys.length < KLIPY_KEYS_MAX && !keys.some(entry => entry.key === parsed.data.key), 'INVALID_COMMAND');
      const next = [...keys, { id: randomUUID(), key: parsed.data.key, addedAt: new Date().toISOString() }];
      await write(next); return { ok: true, data: listed(next) };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/klipy-keys/:id/remove', async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      const id = z.uuid().safeParse((request.params as { id?: unknown }).id); roomAssert(id.success, 'INVALID_COMMAND');
      const next = (await readKlipyKeys(client)).filter(entry => entry.id !== id.data);
      await write(next); return { ok: true, data: listed(next) };
    } catch (error) { return owner.fail(reply, error); }
  });
}
