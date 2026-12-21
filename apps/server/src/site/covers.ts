import type { FastifyInstance } from 'fastify';
import { MinigameCoversSchema, SetMinigameCoverSchema, type MinigameCovers } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';

// The owner's minigame covers (Admin › Minigames): one row in site_settings, game → picture and the point kept in view.
// A game missing from it, or a row that no longer fits, keeps the drawn cover.
const KEY = 'minigameCovers';
export async function readCovers(client: PrismaClient): Promise<MinigameCovers> {
  const row = await client.siteSetting.findUnique({ where: { key: KEY } });
  const parsed = MinigameCoversSchema.safeParse(row?.value); return parsed.success ? parsed.data : {};
}

export function registerMinigameCovers(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  // For every screen and phone: pickers, the lobby, round headers and the shared-screen intro show them.
  app.get('/api/site/covers', async () => ({ ok: true, data: await readCovers(client) }));
  app.post('/api/host/minigame-covers', async (request, reply) => {
    try {
      owner.requireOwner(request, 'edit');
      const parsed = SetMinigameCoverSchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const { game, cover } = parsed.data;
      if (cover) {
        const picture = await client.gameMedia.findFirst({ where: { id: cover.mediaId, removedAt: null, kind: 'IMAGE' }, select: { id: true } });
        roomAssert(picture, 'NOT_FOUND');
      }
      // One statement, so two covers changed at once both stay.
      const change = cover ? JSON.stringify({ [game]: cover }) : '{}';
      await client.$executeRaw`INSERT INTO site_settings (key, value, "updatedAt") VALUES (${KEY}, ${change}::jsonb, now())
        ON CONFLICT (key) DO UPDATE SET value = (site_settings.value - ${game}::text) || ${change}::jsonb, "updatedAt" = now()`;
      return { ok: true, data: await readCovers(client) };
    } catch (error) { return owner.fail(reply, error); }
  });
}
