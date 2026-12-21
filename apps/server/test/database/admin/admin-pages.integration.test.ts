import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { db, prisma } from '../game-fixture.js';
import { pruneActions } from '../../../src/admin/routes.js';
import { readUptime } from '../../../src/admin/uptime.js';

const ownerToken = 'q'.repeat(43);
const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'f'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173', LOCAL_OWNER_TOKEN: ownerToken });
const headers = { origin: config.PUBLIC_ORIGIN, 'x-party-request': '1' };
let app: ReturnType<typeof buildApp>; let owner: string;
const call = (method: 'GET' | 'POST', url: string, body?: unknown, cookie = owner) =>
  app.inject({ method, url, ...(body === undefined ? {} : { payload: body as object }), headers: { ...headers, ...(cookie ? { cookie } : {}) } });
const cookieOf = (response: Awaited<ReturnType<typeof call>>) => String(response.headers['set-cookie']).split(';')[0]!;
beforeAll(async () => {
  app = buildApp(config, { database: { ...db, close: async () => {} } }); await app.ready();
  owner = cookieOf(await call('POST', '/api/host/claim', { token: ownerToken }, ''));
});
afterAll(async () => { await app.close(); await db.close(); });

describe('admin: live rooms, storage and the action log', () => {
  it('are the owner’s alone; closing a room keeps its history; actions of the owner and editors are logged', async () => {
    // An editor may edit games, but never sees these pages.
    const name = `Ed ${randomUUID().slice(0, 8)}`;
    const made = (await call('POST', '/api/host/people', { name, canEdit: true })).json().data as { id: string; key: string };
    const editor = cookieOf(await call('POST', '/api/people/claim', { token: made.key }, ''));
    for (const path of ['/api/host/admin/counts', '/api/host/admin/rooms', '/api/host/admin/storage', '/api/host/admin/actions', '/api/host/admin/health']) expect((await call('GET', path, undefined, editor)).statusCode).toBe(401);
    expect((await call('POST', '/api/host/admin/storage/clean-up', {}, editor)).statusCode).toBe(401);

    // A room the owner opened shows as open; closing it ends it without removing anything.
    const sessionId = randomUUID();
    const before = (await call('GET', '/api/host/admin/counts')).json().data as { liveRooms: number; people: number; roles: number; openFeedback: number; healthWarnings: number | null };
    expect((await call('POST', '/api/host/rooms', { sessionId, commandId: randomUUID(), gameKey: 'timed-quiz' })).statusCode).toBe(200);
    // The sidebar's counts: the new game counts as live; people, roles and Health are counted too.
    const counts = (await call('GET', '/api/host/admin/counts')).json().data as typeof before;
    expect(counts.liveRooms).toBe(before.liveRooms + 1);
    expect(counts.people).toBe(await prisma.person.count({ where: { removedAt: null } }));
    expect(counts.roles).toBe(await prisma.accessRole.count());
    expect(counts.openFeedback).toBe(await prisma.feedbackItem.count({ where: { status: { in: ['NEW', 'PLANNED', 'IN_PROGRESS'] } } }));
    expect(counts.healthWarnings).toEqual(expect.any(Number));
    const rooms = (await call('GET', '/api/host/admin/rooms')).json().data.rooms as { sessionId: string; kind: string; yours: boolean; status: string }[];
    // The owner's own game: no host name (the page says “You”), no round yet in the lobby, no test bench.
    expect(rooms.find(room => room.sessionId === sessionId)).toMatchObject({ kind: 'game', yours: true, status: 'LOBBY', host: null, round: null, game: null, testBench: false });
    expect((await call('POST', `/api/host/admin/rooms/${sessionId}/close`, {})).json().data).toEqual({ closed: true });
    expect((await call('GET', '/api/host/admin/rooms')).json().data.rooms.some((room: { sessionId: string }) => room.sessionId === sessionId)).toBe(false);
    expect(await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } })).toMatchObject({ status: 'FINISHED' });

    // Health: every part with a verdict; the database is reachable and its migrations all went through.
    // Health: the board's six cards, each with its one number.
    const health = (await call('GET', '/api/host/admin/health')).json().data as { level: string; uptimeSeconds: number; parts: { key: string; level: string; value: number | null; facts: { label: string; value: string }[] }[] };
    expect(health.parts.map(part => part.key)).toEqual(['server', 'database', 'answers', 'rooms', 'reconnects', 'errors']);
    // This server's run is recorded at start, so the uptime share is known; answers of the last hour were counted.
    expect(health.parts.find(part => part.key === 'server')!.value).toBeGreaterThan(0);
    expect(health.parts.find(part => part.key === 'answers')!.value).toEqual(expect.any(Number));
    expect(health.parts.find(part => part.key === 'reconnects')!.value).toBe(0);
    const database = health.parts.find(part => part.key === 'database')!;
    expect(database.facts).toContainEqual({ label: 'Reachable', value: 'yes' });
    expect(database.facts.some(fact => fact.label === 'Migrations that failed')).toBe(false);
    // Storage: sizes, and the usual clean-up run at once.
    const storage = (await call('GET', '/api/host/admin/storage')).json().data;
    expect(storage).toMatchObject({ retentionDays: config.MEDIA_RETENTION_DAYS, uploadFiles: expect.any(Number), canGo: { files: expect.any(Number), updates: expect.any(Number) } });
    // Room history is measured from the rooms' tables, the database part is what is left; they never add up to more than the database.
    const total = (await prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS bytes`)[0]!.bytes;
    expect(storage.parts.history).toBeGreaterThan(0);
    expect(storage.parts.history + storage.parts.logs + storage.parts.database).toBe(Number(total));
    // Clean up also clears an old undelivered update of a finished room, and says how many.
    const old = await prisma.outboxEvent.create({ data: { sessionId, revision: 9999, eventIndex: 0, audience: 'HOST', audienceKey: 'host', type: 'room.update', payload: {}, createdAt: new Date('2000-01-01T00:00:00Z') } }); // the oldest: cleared first
    const cleaned = (await call('POST', '/api/host/admin/storage/clean-up', {})).json().data as { removed: number; bytes: number; partials: number; updates: number };
    expect(cleaned).toMatchObject({ removed: expect.any(Number), bytes: expect.any(Number) });
    expect(cleaned.updates).toBeGreaterThanOrEqual(1);
    expect(await prisma.outboxEvent.findUnique({ where: { id: old.id } })).toBeNull();

    // The editor makes and publishes a game: logged under their name, next to the owner's actions.
    const gameId = randomUUID();
    expect((await call('POST', '/api/host/games', { gameId, title: `Logged ${name}`, startFrom: null }, editor)).statusCode).toBe(200);
    expect((await call('POST', `/api/host/games/${gameId}/publish`, { expectedRevision: 0 }, editor)).statusCode).toBe(200);
    const actions = (await call('GET', '/api/host/admin/actions')).json().data.actions as { actor: string; byOwner: boolean; action: string; subject: string }[];
    expect(actions.find(row => row.action === 'game.published' && row.subject.startsWith(`Logged ${name}`))).toMatchObject({ actor: name, byOwner: false });
    expect(actions.find(row => row.action === 'person.added' && row.subject === name)).toMatchObject({ byOwner: true });
    expect(actions.some(row => row.action === 'room.closed')).toBe(true);
    expect(actions.some(row => row.action === 'storage.cleanup')).toBe(true);
  });

  it('keeps the action log for 90 days', async () => {
    const now = new Date();
    const [old, recent] = await Promise.all([
      prisma.adminAction.create({ data: { actorName: 'Owner', action: 'role.added', subject: 'Old', createdAt: new Date(now.getTime() - 91 * 86_400_000) } }),
      prisma.adminAction.create({ data: { actorName: 'Owner', action: 'role.added', subject: 'Recent', createdAt: new Date(now.getTime() - 89 * 86_400_000) } }),
    ]);
    expect(await pruneActions(prisma, now)).toBeGreaterThanOrEqual(1);
    expect(await prisma.adminAction.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.adminAction.findUnique({ where: { id: recent.id } })).not.toBeNull();
    await prisma.adminAction.delete({ where: { id: recent.id } });
  });

  it('measures uptime from the server runs: a gap between runs counts as down, overlaps once', async () => {
    const saved = await prisma.serverRun.findMany();
    await prisma.serverRun.deleteMany();
    try {
      const now = Date.UTC(2026, 11, 21, 12); const hour = 3_600_000;
      expect(await readUptime(prisma, now)).toBeNull();
      // 10 hours of history: up 0–4 h, down 4–5 h (its last beat at 4 h counts one more minute), up 5–10 h, a second server 6–7 h.
      await prisma.serverRun.createMany({ data: [
        { startedAt: new Date(now - 10 * hour), lastSeenAt: new Date(now - 6 * hour - 60_000) },
        { startedAt: new Date(now - 5 * hour), lastSeenAt: new Date(now) },
        { startedAt: new Date(now - 4 * hour), lastSeenAt: new Date(now - 3 * hour) },
      ] });
      expect(await readUptime(prisma, now)).toBeCloseTo(9 / 10, 5);
    } finally {
      await prisma.serverRun.deleteMany();
      if (saved.length) await prisma.serverRun.createMany({ data: saved });
    }
  });
});
