import type { PrismaClient } from '../generated/prisma/client.js';
import { removeStored, SESSION_MEDIA_BYTES, storeBytes } from '../assets/media.js';

/**
 * Photos sent to the room's chat, kept on disk with the room's other files so the finished game's gallery has
 * them (owner, 20 Dec 2026). The chat itself still shows a photo for 30 minutes from memory; this copy lives as
 * long as the room's files and goes with them in the clean-up. Keeping it is best effort: a full room or a disk
 * error never stops the photo reaching the chat. Only room chat comes here; team and private chat are never kept.
 */
export function chatPhotoKeeper(client: PrismaClient, directory: string, failed: () => void = () => undefined) {
  return {
    async keep(sessionId: string, playerId: string, pictureId: string, data: Buffer) {
      try {
        const used = await client.asset.aggregate({ where: { sessionId, removedAt: null }, _sum: { byteSize: true } });
        if ((used._sum.byteSize ?? 0) + data.length > SESSION_MEDIA_BYTES) return;
        const stored = await storeBytes(data, directory, sessionId, pictureId);
        try {
          await client.asset.create({ data: { id: pictureId, sessionId, playerId, stageRunId: null, kind: 'IMAGE', purpose: 'CHAT', contentType: 'image/jpeg', byteSize: stored.byteSize, sha256: stored.sha256 } });
        } catch (error) { await removeStored(directory, sessionId, pictureId).catch(() => undefined); throw error; }
      } catch { failed(); /* the chat keeps working without the gallery copy */ }
    },
    /** The host took the photo out of the chat: it leaves the gallery too. */
    async drop(sessionId: string, pictureId: string) {
      await removeStored(directory, sessionId, pictureId).catch(() => undefined);
      await client.asset.updateMany({ where: { id: pictureId, sessionId, purpose: 'CHAT', removedAt: null }, data: { removedAt: new Date() } });
    },
  };
}
export type ChatPhotoKeeper = ReturnType<typeof chatPhotoKeeper>;
