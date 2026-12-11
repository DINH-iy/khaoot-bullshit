import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { provisionRehearsal } from '../../../src/rooms/rehearsal.js';
import { db, prisma } from '../game-fixture.js';

// KLIPY GIFs in the chat (decision 3): the owner keeps several keys in Admin; players of a room with chat on get them,
// and a GIF message is only a KLIPY address.
const ownerToken = 'k'.repeat(43);
const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'b'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173', LOCAL_OWNER_TOKEN: ownerToken });
const headers = { origin: config.PUBLIC_ORIGIN, 'x-party-request': '1' };
let app: ReturnType<typeof buildApp>;
beforeAll(async () => { app = buildApp(config, { database: { ...db, close: async () => {} } }); await app.ready(); });
afterAll(async () => { await prisma.siteSetting.deleteMany({ where: { key: 'klipyKeys' } }); await app.close(); await db.close(); });
const call = (method: 'GET' | 'POST', url: string, body?: unknown, cookie?: string) => app.inject({ method, url,
  headers: { ...headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(cookie ? { cookie } : {}) }, ...(body === undefined ? {} : { payload: JSON.stringify(body) }) });
const cookieOf = (response: Awaited<ReturnType<typeof call>>) => String(response.headers['set-cookie']).split(';')[0]!;

it('keeps KLIPY keys owner-only and shows only their end; players of a chat room get them and send only KLIPY addresses', async () => {
  await prisma.siteSetting.deleteMany({ where: { key: 'klipyKeys' } });
  const owner = cookieOf(await call('POST', '/api/host/claim', { token: ownerToken }));
  const f = await provisionRehearsal(prisma);
  const host = cookieOf(await call('POST', `/api/rooms/${f.sessionId}/claim`, { token: f.hostToken }));
  const join = async (displayName: string) => cookieOf(await call('POST', '/api/rooms/join', { roomCode: f.roomCode, displayName, joinId: randomUUID() }));
  const [ada, bo] = [await join('Ada'), await join('Bo')];
  const chat = `/api/rooms/${f.sessionId}/chat`;
  const gif = { url: 'https://static.klipy.com/ii/abc/oops.gif', width: 320, height: 240 };

  // Admin only: a player or a stranger can neither read nor add keys.
  expect((await call('GET', '/api/host/klipy-keys', undefined, ada)).statusCode).toBe(401);
  expect((await call('POST', '/api/host/klipy-keys', { key: 'stolen-key-1234' }, host)).statusCode).toBe(401);
  // No key yet: no GIFs, even with chat on.
  expect((await call('POST', `/api/rooms/${f.sessionId}/settings`, { chat: true }, host)).statusCode).toBe(200);
  expect((await call('GET', chat, undefined, ada)).json().data.gifs).toBeUndefined();
  expect((await call('GET', `${chat}/gif-keys`, undefined, ada)).statusCode).toBe(403);
  expect((await call('POST', `${chat}/gif`, gif, ada)).statusCode).toBe(403);

  // The owner adds a key and a backup; the list shows their last four characters only, in order. No doubles, nothing odd.
  expect((await call('POST', '/api/host/klipy-keys', { key: 'first-key-AAAA1111' }, owner)).statusCode).toBe(200);
  const added = await call('POST', '/api/host/klipy-keys', { key: 'backup-key-BBBB2222' }, owner);
  expect(added.json().data.map((entry: { ending: string }) => entry.ending)).toEqual(['1111', '2222']);
  expect(added.body).not.toContain('first-key');
  expect((await call('POST', '/api/host/klipy-keys', { key: 'first-key-AAAA1111' }, owner)).statusCode).toBe(400);
  expect((await call('POST', '/api/host/klipy-keys', { key: 'has spaces<script>' }, owner)).statusCode).toBe(400);

  // A player of the room gets the keys in order; the host screen and strangers do not.
  expect((await call('GET', chat, undefined, ada)).json().data.gifs).toBe(true);
  expect((await call('GET', `${chat}/gif-keys`, undefined, ada)).json().data.keys).toEqual(['first-key-AAAA1111', 'backup-key-BBBB2222']);
  expect((await call('GET', `${chat}/gif-keys`, undefined, host)).statusCode).toBe(403);
  expect((await call('GET', `${chat}/gif-keys`)).statusCode).toBe(403);

  // Only KLIPY addresses over https; the room sees the GIF as its address and size.
  for (const url of ['https://evil.example/oops.gif', 'http://static.klipy.com/a.gif', 'https://klipy.com.evil.example/a.gif', 'https://user:pw@static.klipy.com/a.gif', 'javascript:alert(1)']) {
    expect((await call('POST', `${chat}/gif`, { ...gif, url }, ada)).statusCode).toBe(403);
  }
  expect((await call('POST', `${chat}/gif`, gif, host)).statusCode).toBe(403);
  expect((await call('POST', `${chat}/gif`, gif, ada)).statusCode).toBe(200);
  const seen = (await call('GET', chat, undefined, bo)).json().data.messages as { name: string; gif?: unknown }[];
  expect(seen.find(message => message.gif)).toMatchObject({ name: 'Ada', gif });

  // Chat off: no keys for anyone.
  expect((await call('POST', `/api/rooms/${f.sessionId}/settings`, { chat: false }, host)).statusCode).toBe(200);
  expect((await call('GET', `${chat}/gif-keys`, undefined, ada)).statusCode).toBe(403);

  // Removing the first key leaves the backup; with none left the GIF button goes away.
  const list = (await call('GET', '/api/host/klipy-keys', undefined, owner)).json().data as { id: string }[];
  expect((await call('POST', `/api/host/klipy-keys/${list[0]!.id}/remove`, {}, ada)).statusCode).toBe(401);
  expect((await call('POST', `/api/host/klipy-keys/${list[0]!.id}/remove`, {}, owner)).json().data).toHaveLength(1);
  expect((await call('POST', `/api/host/klipy-keys/${list[1]!.id}/remove`, {}, owner)).json().data).toEqual([]);
  expect((await call('POST', `/api/rooms/${f.sessionId}/settings`, { chat: true }, host)).statusCode).toBe(200);
  expect((await call('GET', chat, undefined, ada)).json().data.gifs).toBeUndefined();
});
