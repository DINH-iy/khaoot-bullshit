import type { PrismaClient } from '../generated/prisma/client.js';
import { announcedRevision, shared } from '../game/read-share.js';
import type { createRoomGateway, Principal } from '../rooms/gateway.js';
import { cookieToken, roomAssert } from '../rooms/security.js';

/**
 * What a picture's download reads, read once for the room instead of once per picture per screen. In a vote on 40 photos
 * the host and the shared screen load all of them and every phone its first screenful: 600 downloads, each with its own
 * sign-in, picture and round reads, kept a Raspberry Pi busy for seconds and the votes waited 18 s (load test, 1 Jan 2027).
 *
 * - Who is asking: checked once per READER_MS for the same room key, as a connected screen's room reads are (rooms/network.ts).
 * - The picture and the round on show: read once per room revision for every screen (game/read-share.ts), so a reveal, a
 *   removal or the next round (each raises the revision) is never answered from before it.
 *   The revision is the one the room's screens were last told of (read-share.ts announce), else read from the database.
 */
export const READER_MS = 15_000;
/** Downloads reading the database at the same moment (routes.ts): with room reads' 3 (rooms/sync-limit.ts) this leaves most of the pool's 12 for commands. */
export const PICTURE_CHECKS_AT_ONCE = 2;
const MAX_READERS = 4096;

export function createPictureReads(client: PrismaClient, gateway: ReturnType<typeof createRoomGateway>) {
  const readers = new Map<string, { at: number; value: Promise<Principal> }>();
  return {
    /** The screen a download is for: a phone's or host's room key, else the shared screen's. */
    reader(sessionId: string, cookie: string | undefined): Promise<Principal> {
      const key = `${sessionId}:${cookieToken(cookie, sessionId) ?? ''}:${cookieToken(cookie, sessionId, true) ?? ''}`;
      const now = Date.now(); const hit = readers.get(key);
      if (hit && now - hit.at < READER_MS) return hit.value.then(principal => { roomAssert(principal.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED'); return principal; });
      const value = gateway.authenticate(sessionId, cookie).catch(() => gateway.authenticate(sessionId, cookie, true));
      readers.set(key, { at: now, value });
      // A refused key is not kept: it is checked again next time.
      value.catch(() => { if (readers.get(key)?.value === value) readers.delete(key); });
      if (readers.size > MAX_READERS) for (const [old, entry] of readers) if (now - entry.at >= READER_MS || readers.size > MAX_READERS / 2) readers.delete(old);
      return value;
    },
    async revision(sessionId: string): Promise<number> {
      const known = announcedRevision(sessionId); if (known !== undefined) return known;
      const room = await client.gameSession.findUnique({ where: { id: sessionId }, select: { revision: true } });
      roomAssert(room, 'NOT_FOUND'); return room.revision;
    },
    picture: (sessionId: string, revision: number, assetId: string) => shared(sessionId, revision, `picture:${assetId}`, () => client.asset.findFirst({ where: { id: assetId, sessionId },
      include: { stage: { select: { revealedAt: true, presentation: true, nodeKey: true, stageKey: true } }, submission: { select: { slotKey: true } } } })),
    latestRound: (sessionId: string, revision: number) => shared(sessionId, revision, 'picture-round', () => client.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' }, select: { presentation: true } })),
  };
}
