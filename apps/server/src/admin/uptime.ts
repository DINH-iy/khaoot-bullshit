import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '../generated/prisma/client.js';

const MINUTE = 60_000; const DAY = 86_400_000;
/** Uptime is measured over this window (owner, 21 Dec 2026: the board's “99.98%”). */
export const UPTIME_DAYS = 30;

/**
 * Keeps this run's row in server_runs: made at start, its last minute moved on every minute. A run that stops
 * (a crash, a power cut, an update) leaves its last minute behind, so the gap until the next start counts as down.
 */
export function trackUptime(app: FastifyInstance, client: PrismaClient) {
  let id: string | undefined;
  const beat = () => { if (id) void client.serverRun.update({ where: { id }, data: { lastSeenAt: new Date() } }).catch(() => {}); };
  const timer = setInterval(beat, MINUTE); timer.unref();
  app.addHook('onReady', async () => {
    const now = new Date();
    await client.serverRun.deleteMany({ where: { lastSeenAt: { lt: new Date(now.getTime() - (UPTIME_DAYS + 1) * DAY) } } }).catch(() => {});
    id = (await client.serverRun.create({ data: { startedAt: now, lastSeenAt: now }, select: { id: true } }).catch(() => undefined))?.id;
  });
  app.addHook('preClose', async () => { clearInterval(timer); beat(); });
}

/**
 * The share of the last 30 days (or since the first run, if that is later) the server was running. A run counts up
 * to a minute after its last beat; overlapping runs (two servers on one database) are counted once. Null: no runs yet.
 */
export async function readUptime(client: PrismaClient, now: number): Promise<number | null> {
  const from = now - UPTIME_DAYS * DAY;
  const runs = await client.serverRun.findMany({ where: { lastSeenAt: { gte: new Date(from - MINUTE) } }, orderBy: { startedAt: 'asc' }, select: { startedAt: true, lastSeenAt: true } });
  if (!runs.length) return null;
  const start = Math.max(from, runs[0]!.startedAt.getTime());
  if (now - start < MINUTE) return 1;
  let up = 0; let reached = start;
  for (const run of runs) {
    const begin = Math.max(reached, run.startedAt.getTime()); const end = Math.min(now, run.lastSeenAt.getTime() + MINUTE);
    if (end > begin) { up += end - begin; reached = end; }
  }
  return Math.min(1, up / (now - start));
}
