import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, prisma } from '../game-fixture.js';

// Street view (page 45; owner, 22–23 Dec 2026): the owner's Mapillary token in Admin, and who gets which street when.
const ownerToken = 'm'.repeat(43);
const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'c'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173', LOCAL_OWNER_TOKEN: ownerToken });
const headers = { origin: config.PUBLIC_ORIGIN, 'x-party-request': '1' };
let app: ReturnType<typeof buildApp>;
beforeAll(async () => { app = buildApp(config, { database: { ...db, close: async () => {} } }); await app.ready(); });
afterAll(async () => { await prisma.siteSetting.deleteMany({ where: { key: 'mapillaryToken' } }); await app.close(); await db.close(); });
const call = (method: 'GET' | 'POST', url: string, body?: unknown, cookie?: string) => app.inject({ method, url, headers: { ...headers, ...(cookie ? { cookie } : {}) }, ...(body === undefined ? {} : { payload: body as object }) });
const cookieOf = (response: Awaited<ReturnType<typeof call>>) => String(response.headers['set-cookie']).split(';')[0]!;

const credit = { source: 'mapillary', by: '@lisboa_walks', licence: 'CC BY-SA' };
const place = (name: string, lat: number, n: number) => ({ answer: { kind: 'spot', at: { lat, lon: -9 }, name }, from: 'pack', packId: `c:${n}`,
  picture: { id: randomUUID() }, street: { id: String(5550 + n), pano: true, credit } });
const game = (who?: 'host') => parseDefinition({
  formatVersion: 2, title: 'Streets', startNodeKey: 'mini', edges: [],
  nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', game: 'where-in-the-world', prompt: 'Where are you?', durationMs: 30_000, ready: false,
    settings: { answer: place('Lisbon', 38.7, 1).answer, places: [place('Lisbon', 38.7, 1), place('Porto', 41.1, 2)], clue: 'street', ...(who ? { street: { who } } : {}),
      draw: { pack: 'world-cities', count: 2, level: 'medium' }, spares: [place('Valparaíso', -33, 9)] }, scoring: { kind: 'halve', distance: 100, pointsMilli: '1000000' } }] }],
});
async function started(who?: 'host') {
  const f = await fixture(2, game(who)); const service = createGameService(prisma);
  const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
  await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'session.start' });
  return { phone: await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId), display: await readSessionView(prisma, { role: 'display', sessionId: f.sessionId }, f.sessionId),
    host: await readSessionView(prisma, f.host, f.sessionId) };
}

describe('street view', () => {
  it('keeps the owner’s Mapillary token in Admin, shown again only by its end', async () => {
    const owner = cookieOf(await call('POST', '/api/host/claim', { token: ownerToken }));
    expect((await call('GET', '/api/host/mapillary-key')).statusCode).toBe(401);
    expect((await call('POST', '/api/host/mapillary-key', { token: 'MLY|1234567890|abcdef' })).statusCode).toBe(401);
    expect((await call('GET', '/api/host/mapillary-key', undefined, owner)).json().data).toEqual({ set: false });
    const added = await call('POST', '/api/host/mapillary-key', { token: 'MLY|1234567890|abcdef' }, owner);
    expect(added.json().data).toMatchObject({ set: true, ending: 'cdef' }); expect(added.body).not.toContain('1234567890');
    expect((await call('POST', '/api/host/mapillary-key', { token: 'has spaces<script>' }, owner)).statusCode).toBe(400);
    expect((await call('GET', '/api/host/geo/sources', undefined, owner)).json().data).toEqual({ mapillary: true, google: false });
    expect((await call('POST', '/api/host/mapillary-key/remove', {}, owner)).json().data).toEqual({ set: false });
  });

  it('sends the street and the token to every screen when everyone looks around, never the spares or the place', async () => {
    await prisma.siteSetting.upsert({ where: { key: 'mapillaryToken' }, create: { key: 'mapillaryToken', value: { token: 'MLY|street|token', addedAt: new Date().toISOString() } },
      update: { value: { token: 'MLY|street|token', addedAt: new Date().toISOString() } } });
    // A fresh token is read within 30 s; this test file is the only one that sets it.
    await new Promise(resolve => setTimeout(resolve, 0));
    const { phone, display } = await started();
    for (const view of [phone, display]) {
      expect(view.stage!.minigame!.settings).toMatchObject({ shown: { street: { id: '5551', pano: true }, credit } });
      expect(view.stage!.minigame!.geoStreetToken).toBe('MLY|street|token');
      expect(JSON.stringify(view)).not.toMatch(/Valpara|Lisbon|38\.7|5559|spares/);
    }
    expect(phone.stage!.media).toMatchObject({ kind: 'image' });
  });

  it('with only the host looking around, gives the players’ phones the map only', async () => {
    const { phone, display, host } = await started('host');
    expect(phone.stage!.minigame!.settings).not.toHaveProperty('shown.street');
    expect(phone.stage!.minigame!.geoStreetToken).toBeUndefined();
    expect(phone.stage!.media).toBeNull();
    expect(display.stage!.minigame!.settings).toMatchObject({ shown: { street: { id: '5551' } } });
    expect(host.stage!.minigame!.geoPlaces).toMatchObject({ street: true, current: { swap: true } });
  });
});
