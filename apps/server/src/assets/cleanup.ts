import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PlayerLookSchema } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { assetPath } from './media.js';

const HOUR = 60 * 60 * 1000; const DAY = 24 * HOUR;
/** Work per run stays small, so the clean-up never competes with a running game. */
const BATCH = 200;

/**
 * Deletes stored files that are no longer needed, keeping the database rows
 * (marked `removedAt`) for history:
 * - everything of a room that ended, or was last used, more than the retention period ago;
 * - uploads and drawings never handed in (replaced, abandoned, unused relay turns), once their round is over;
 * - pictures a player no longer uses;
 * - half-written files left by a crash.
 * Safe to run at any time and to repeat; a missing file counts as removed.
 */
export async function cleanUpMedia(client: PrismaClient, directory: string, now: Date, retentionDays: number): Promise<{ removed: number; bytes: number; partials: number }> {
  const expired = new Date(now.getTime() - retentionDays * DAY); const settled = new Date(now.getTime() - HOUR);
  // Rooms that still have files, then those of them that are long over.
  const stored = await client.asset.groupBy({ by: ['sessionId'], where: { removedAt: null }, orderBy: { sessionId: 'asc' }, take: 1000 });
  const over = await client.gameSession.findMany({ where: { id: { in: stored.map(row => row.sessionId) }, OR: [{ endedAt: { lt: expired } }, { updatedAt: { lt: expired } }] }, select: { id: true } });
  const old = over.length ? await client.asset.findMany({ where: { removedAt: null, sessionId: { in: over.map(room => room.id) } }, select: { id: true, sessionId: true, byteSize: true }, take: BATCH }) : [];
  const orphans = old.length >= BATCH ? [] : await client.asset.findMany({
    where: { removedAt: null, purpose: 'ANSWER', submissionId: null, createdAt: { lt: settled }, stage: { status: { not: 'ACTIVE' } } }, select: { id: true, sessionId: true, byteSize: true }, take: BATCH - old.length });
  const pictures = old.length + orphans.length >= BATCH ? [] : await client.asset.findMany({
    where: { removedAt: null, purpose: 'AVATAR', createdAt: { lt: settled } }, select: { id: true, sessionId: true, byteSize: true, player: { select: { look: true } } }, orderBy: { createdAt: 'asc' }, take: 1000 });
  const unused = pictures.filter(unusedPicture)
    .slice(0, BATCH - old.length - orphans.length);
  let removed = 0; let bytes = 0;
  for (const asset of [...old, ...orphans, ...unused]) {
    // The file goes first: a row marked removed never points at a file that still exists.
    await rm(assetPath(directory, asset.sessionId, asset.id), { force: true });
    await client.asset.update({ where: { id: asset.id }, data: { removedAt: now } }); removed++; bytes += asset.byteSize;
  }
  return { removed, bytes, partials: await removePartials(directory, now) };
}

const unusedPicture = (asset: { id: string; player: { look: unknown } }) => { const look = PlayerLookSchema.safeParse(asset.player.look); return !(look.success && look.data.picture?.assetId === asset.id); };

/**
 * What the clean-up would remove now, without removing anything (Admin → Storage, “410 MB can go”): the same three
 * kinds of files as cleanUpMedia, counted in full rather than in batches. Unused pictures are counted among the oldest 5,000.
 */
export async function cleanUpEstimate(client: PrismaClient, now: Date, retentionDays: number): Promise<{ files: number; bytes: number }> {
  const expired = new Date(now.getTime() - retentionDays * DAY); const settled = new Date(now.getTime() - HOUR);
  const [rooms, pictures] = await Promise.all([
    client.$queryRaw<{ files: bigint; bytes: bigint }[]>`SELECT count(*)::bigint AS files, coalesce(sum(a."byteSize"), 0)::bigint AS bytes FROM assets a
      WHERE a."removedAt" IS NULL AND (
        EXISTS (SELECT 1 FROM game_sessions s WHERE s.id = a."sessionId" AND (s."endedAt" < ${expired} OR s."updatedAt" < ${expired}))
        OR (a.purpose = 'ANSWER' AND a."submissionId" IS NULL AND a."createdAt" < ${settled}
          AND EXISTS (SELECT 1 FROM stage_runs r WHERE r."sessionId" = a."sessionId" AND r.id = a."stageRunId" AND r.status <> 'ACTIVE')))`,
    client.asset.findMany({ where: { removedAt: null, purpose: 'AVATAR', createdAt: { lt: settled }, player: { session: { updatedAt: { gte: expired }, OR: [{ endedAt: null }, { endedAt: { gte: expired } }] } } },
      select: { id: true, byteSize: true, player: { select: { look: true } } }, orderBy: { createdAt: 'asc' }, take: 5000 }),
  ]);
  const unused = pictures.filter(unusedPicture);
  return { files: Number(rooms[0]?.files ?? 0n) + unused.length, bytes: Number(rooms[0]?.bytes ?? 0n) + unused.reduce((sum, asset) => sum + asset.byteSize, 0) };
}

/** Upload files that were never finished (".part"), older than an hour. */
async function removePartials(directory: string, now: Date): Promise<number> {
  let count = 0;
  const folders = await readdir(directory, { withFileTypes: true }).catch(() => []);
  for (const folder of folders.filter(entry => entry.isDirectory()).slice(0, 500)) {
    const files = await readdir(join(directory, folder.name)).catch(() => [] as string[]);
    for (const file of files.filter(name => name.endsWith('.part'))) {
      const path = join(directory, folder.name, file); const info = await stat(path).catch(() => null);
      if (info && now.getTime() - info.mtimeMs > HOUR) { await rm(path, { force: true }); count++; }
    }
  }
  return count;
}
