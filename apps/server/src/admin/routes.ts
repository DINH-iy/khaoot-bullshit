import { statfs } from 'node:fs/promises';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ACTION_LOG_DAYS, AdminCleanUpSchema, AdminCountsSchema, AdminHealthRecoverySchema, AdminHealthSchema, GameIdSchema, AdminActionListSchema, AdminRoomsSchema, AdminStorageSchema } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { createOwnerAccess } from '../hosting/owner-access.js';
import { ownerCreator } from '../hosting/owner-creator.js';
import { closeRoom } from '../rooms/close.js';
import { readRoomState } from '../rooms/reclaim.js';
import { roomAssert } from '../rooms/security.js';
import { defaultMediaDirectory } from '../assets/media.js';
import { cleanUpEstimate, cleanUpMedia } from '../assets/cleanup.js';
import { recordAction } from './actions.js';
import { readHealth, type HealthDeps } from './health.js';
import { recoverRoomUpdates, roomUpdateFilters, unreviewedProblems } from './health-recovery.js';
import { trackUptime } from './uptime.js';

const DAY = 86_400_000;
const megabytes = (bytes: number) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(bytes ? 0.1 : 0, bytes / 1024 ** 2).toFixed(1)} MB`;
/** The rooms' own tables: Storage's “Room history” (the rest of the database, device logs apart, is “Database”). */
const HISTORY_TABLES = ['game_sessions', 'session_players', 'room_credentials', 'player_credentials', 'session_teams', 'team_lineups', 'team_members', 'stage_runs',
  'submissions', 'assets', 'route_decisions', 'game_commands', 'answer_verdicts', 'stage_judgments', 'score_entries', 'audit_events', 'outbox_events',
  'side_rounds', 'collected_items', 'side_challenges', 'arcade_lobbies', 'arcade_members', 'arcade_rounds', 'arcade_seats', 'arcade_results'];

/** Deletes action log lines older than ACTION_LOG_DAYS. Safe to repeat. */
export async function pruneActions(client: PrismaClient, now = new Date()) {
  return (await client.adminAction.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - ACTION_LOG_DAYS * DAY) } } })).count;
}

/**
 * Admin → Live rooms, Storage and Action log, for the owner only. Live rooms lists every room still open
 * (the owner's, rehearsals and arcade rounds) and can close one; closing keeps its history like a finished
 * game. Storage shows what the server keeps and runs the usual clean-up at once. The action log reads
 * what the owner and editors changed.
 */
export function registerAdminRoutes(app: FastifyInstance, client: PrismaClient, config: Config, owner: ReturnType<typeof createOwnerAccess>,
  health?: Omit<HealthDeps, 'version' | 'mediaDirectory'>) {
  const directory = config.MEDIA_DIR ?? defaultMediaDirectory;
  trackUptime(app, client);
  let pruning: Promise<unknown> | undefined;
  const prune = () => { pruning ??= pruneActions(client).catch(() => app.log.warn({ event: 'actions_prune_failed' }, 'Deleting old action log lines failed')).finally(() => { pruning = undefined; }); };
  const pruneTimer = setInterval(prune, 6 * 60 * 60 * 1000); pruneTimer.unref();
  app.addHook('onReady', async () => { prune(); });
  app.addHook('preClose', async () => { clearInterval(pruneTimer); await pruning; });
  const sessionParam = (request: FastifyRequest) => { const id = GameIdSchema.safeParse((request.params as { sessionId?: string }).sessionId); roomAssert(id.success, 'INVALID_COMMAND'); return id.data; };

  // Every room still open, newest first (at most 200), and what kind it is.
  const openRooms = () => client.gameSession.findMany({ where: { status: { not: 'FINISHED' }, roomCode: { not: null } }, orderBy: { createdAt: 'desc' }, take: 200,
    select: { id: true, roomCode: true, status: true, mode: true, hostId: true, createdAt: true, updatedAt: true, state: true,
      arcadeRound: { select: { id: true, game: true, lobby: { select: { leaderId: true, members: { select: { id: true, displayName: true } } } } } },
      stages: { orderBy: { number: 'desc' }, take: 1, select: { number: true } },
      gameVersion: { select: { game: { select: { title: true } } } }, _count: { select: { players: { where: { leftAt: null } } } } } });
  const roomKind = (room: Awaited<ReturnType<typeof openRooms>>[number]) => {
    const state = readRoomState(room.state);
    return room.arcadeRound ? 'arcade' as const : state.tryout ? 'tryout' as const : room.mode === 'REHEARSAL' && state.rehearsalOf ? 'rehearsal' as const : 'game' as const;
  };

  // The sidebar's counts: what needs the owner, at a glance (Feedback open, games live, Health parts not ok).
  app.get('/api/host/admin/counts', async (request, reply) => {
    try {
      owner.requireOwner(request);
      const [people, roles, openFeedback, rooms, checked] = await Promise.all([
        client.person.count({ where: { removedAt: null } }), client.accessRole.count(),
        client.feedbackItem.count({ where: { status: { in: ['NEW', 'PLANNED', 'IN_PROGRESS'] } } }),
        // Games open now, counted the way roomKind sorts them (not capped like the list): no arcade round, tryout or rehearsal.
        client.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM game_sessions s WHERE s.status <> 'FINISHED' AND s."roomCode" IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM arcade_rounds a WHERE a."sessionId" = s.id) AND coalesce(s.state->>'tryout', 'false') <> 'true'
          AND NOT (s.mode = 'REHEARSAL' AND s.state->>'rehearsalOf' IS NOT NULL)`,
        health ? readHealth(client, { ...health, version: config.APP_VERSION, mediaDirectory: directory }).catch(() => null) : null,
      ]);
      return { ok: true, data: AdminCountsSchema.parse({ people, roles, openFeedback, liveRooms: Number(rooms[0]?.count ?? 0n),
        healthWarnings: checked ? checked.parts.filter(part => part.level !== 'ok').length : null }) };
    } catch (error) { return owner.fail(reply, error); }
  });

  app.get('/api/host/admin/rooms', async (request, reply) => {
    try {
      owner.requireOwner(request);
      const creator = await ownerCreator(client); const rooms = await openRooms();
      // A practice room says whose it is (rehearsalBy: “<person id or owner>:<browser>”); an arcade round its leader.
      const by = (room: typeof rooms[number]) => readRoomState(room.state).rehearsalBy?.split(':')[0];
      const personIds = [...new Set(rooms.map(by).filter((id): id is string => Boolean(id) && GameIdSchema.safeParse(id).success))];
      const people = new Map((await client.person.findMany({ where: { id: { in: personIds } }, select: { id: true, name: true } })).map(person => [person.id, person.name]));
      const host = (room: typeof rooms[number]) => {
        const lobby = room.arcadeRound?.lobby;
        if (lobby) return lobby.members.find(member => member.id === lobby.leaderId)?.displayName ?? null;
        const person = by(room); return person && person !== 'owner' ? people.get(person) ?? null : null;
      };
      return { ok: true, data: AdminRoomsSchema.parse({ rooms: rooms.map(room => ({
        sessionId: room.id, roomCode: room.roomCode, title: room.gameVersion.game.title, status: room.status, kind: roomKind(room), players: room._count.players,
        openedAt: room.createdAt.toISOString(), lastActiveAt: room.updatedAt.toISOString(), yours: room.hostId === creator.id,
        host: host(room), round: room.status === 'LOBBY' ? null : room.stages[0]?.number ?? null, game: room.arcadeRound?.game ?? null, testBench: readRoomState(room.state).testBench,
      })) }) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // Closing any open room (also an arcade round or someone's rehearsal): it ends as it is; answers and scores stay.
  app.post('/api/host/admin/rooms/:sessionId/close', async (request, reply) => {
    try {
      owner.requireOwner(request); const id = sessionParam(request);
      const room = await client.gameSession.findUnique({ where: { id }, select: { roomCode: true, gameVersion: { select: { game: { select: { title: true } } } } } }); roomAssert(room, 'NOT_FOUND');
      const closed = await client.$transaction(tx => closeRoom(tx, id));
      if (closed) await recordAction(client, { personId: null }, 'room.closed', `${room.gameVersion.game.title} (${room.roomCode ?? 'no code'})`);
      return { ok: true, data: { closed } };
    } catch (error) { return owner.fail(reply, error); }
  });

  app.get('/api/host/admin/storage', async (request, reply) => {
    try {
      owner.requireOwner(request);
      const now = new Date();
      const [library, uploads, sizes, canGo, updates, disk] = await Promise.all([
        client.gameMedia.aggregate({ where: { removedAt: null }, _sum: { byteSize: true }, _count: { _all: true } }),
        client.asset.aggregate({ where: { removedAt: null }, _sum: { byteSize: true }, _count: { _all: true } }),
        client.$queryRaw<{ total: bigint; history: bigint; logs: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS total,
          (SELECT coalesce(sum(pg_total_relation_size(c.oid)), 0) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = current_schema() AND c.relkind = 'r' AND c.relname = ANY(${HISTORY_TABLES}))::bigint AS history,
          (SELECT coalesce(sum(pg_total_relation_size(c.oid)), 0) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = current_schema() AND c.relkind = 'r' AND c.relname = 'device_logs')::bigint AS logs`,
        cleanUpEstimate(client, now, config.MEDIA_RETENTION_DAYS),
        client.outboxEvent.count({ where: roomUpdateFilters(health?.connectedRoomIds() ?? [], now.getTime()).obsolete }),
        statfs(directory).then(stats => ({ free: Number(stats.bavail) * Number(stats.bsize), total: Number(stats.blocks) * Number(stats.bsize) }), () => null),
      ]);
      const total = Number(sizes[0]?.total ?? 0n); const history = Number(sizes[0]?.history ?? 0n); const logs = Number(sizes[0]?.logs ?? 0n);
      return { ok: true, data: AdminStorageSchema.parse({
        parts: { library: Number(library._sum.byteSize ?? 0), history, uploads: Number(uploads._sum.byteSize ?? 0), logs, database: Math.max(0, total - history - logs) },
        libraryFiles: library._count._all, uploadFiles: uploads._count._all, canGo: { ...canGo, updates }, disk, retentionDays: config.MEDIA_RETENTION_DAYS,
      }) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // The usual clean-up (it also runs every 10 minutes), at once and to the end: files of rooms over the keeping time,
  // unsent uploads and unused pictures; and old undelivered updates of finished rooms (as Health's “Clear old updates”).
  app.post('/api/host/admin/storage/clean-up', async (request, reply) => {
    try {
      owner.requireOwner(request);
      const result = { removed: 0, bytes: 0, partials: 0, updates: 0 };
      // In batches, so a game running now keeps its share of the database; at most 5,000 files and 5,000 updates a click.
      for (let round = 0; round < 25; round++) {
        const batch = await cleanUpMedia(client, directory, new Date(), config.MEDIA_RETENTION_DAYS);
        result.removed += batch.removed; result.bytes += batch.bytes; result.partials += batch.partials;
        if (batch.removed < 200) break;
      }
      for (let round = 0; round < 10; round++) {
        const cleared = await recoverRoomUpdates(client, 'clear-finished-updates', health?.connectedRoomIds() ?? [], Date.now());
        result.updates += cleared; if (cleared < 500) break;
      }
      await recordAction(client, { personId: null }, 'storage.cleanup', megabytes(result.bytes), result);
      return { ok: true, data: AdminCleanUpSchema.parse(result) };
    } catch (error) { return owner.fail(reply, error); }
  });

  app.get('/api/host/admin/health', async (request, reply) => {
    try {
      owner.requireOwner(request); roomAssert(health, 'AUTH_UNAVAILABLE');
      return { ok: true, data: AdminHealthSchema.parse(await readHealth(client, { ...health!, version: config.APP_VERSION, mediaDirectory: directory })) };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/admin/health/recover', async (request, reply) => {
    try {
      owner.requireOwner(request); roomAssert(health, 'AUTH_UNAVAILABLE');
      const parsed = AdminHealthRecoverySchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const { action } = parsed.data; const now = Date.now();
      const affected = action === 'review-problems'
        ? (await client.deviceLog.updateMany({
          where: unreviewedProblems(now, Date.parse(parsed.data.checkedAt)), data: { reviewedAt: new Date(now) },
        })).count
        : await recoverRoomUpdates(client, action, health.connectedRoomIds(), now);
      if (affected) await recordAction(client, { personId: null }, `health.${action}`, `${affected} affected`);
      return { ok: true, data: { affected } };
    } catch (error) { return owner.fail(reply, error); }
  });

  app.get('/api/host/admin/actions', async (request, reply) => {
    try {
      owner.requireOwner(request);
      const rows = await client.adminAction.findMany({ where: { createdAt: { gte: new Date(Date.now() - ACTION_LOG_DAYS * DAY) } }, orderBy: { createdAt: 'desc' }, take: 500 });
      return { ok: true, data: AdminActionListSchema.parse({ actions: rows.map(row => ({ id: row.id, at: row.createdAt.toISOString(), actor: row.actorName, byOwner: row.actorPersonId === null, action: row.action, subject: row.subject })) }) };
    } catch (error) { return owner.fail(reply, error); }
  });
}
