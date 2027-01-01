import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { readConfig } from '../../../src/config.js';
import { sniffLibrary } from '../../../src/assets/library.js';
import { writeXlsx } from '../../../src/assets/sheets.js';
import { SHEET_TYPES } from '@party/contracts';
import { db } from '../game-fixture.js';

const ownerToken = 'm'.repeat(43);
let mediaDir = ''; let app: ReturnType<typeof buildApp>; let origin = '';
const headers = () => ({ origin, 'x-party-request': '1' });
beforeAll(async () => {
  mediaDir = await mkdtemp(join(tmpdir(), 'party-library-'));
  const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'a'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173', LOCAL_OWNER_TOKEN: ownerToken, MEDIA_DIR: mediaDir });
  origin = config.PUBLIC_ORIGIN;
  app = buildApp(config, { database: { ...db, close: async () => {} } }); await app.ready();
});
afterAll(async () => { await app.close(); await db.close(); await rm(mediaDir, { recursive: true, force: true }); });
let owner = '';
async function ownerCookie() { if (!owner) owner = String((await app.inject({ method: 'POST', url: '/api/host/claim', payload: { token: ownerToken }, headers: headers() })).headers['set-cookie']).split(';')[0]!; return owner; }
const json = async (method: 'GET' | 'POST' | 'PUT', url: string, body?: object, cookie?: string) =>
  app.inject({ method, url, ...(body ? { payload: body } : {}), headers: { ...headers(), cookie: cookie ?? await ownerCookie() } });
const upload = async (bytes: Buffer, name: string, cookie?: string) =>
  app.inject({ method: 'POST', url: `/api/host/media?name=${encodeURIComponent(name)}`, payload: bytes, headers: { ...headers(), cookie: cookie ?? await ownerCookie(), 'content-type': 'application/octet-stream' } });
const uploadFont = async (bytes: Buffer, name: string, cookie?: string) =>
  app.inject({ method: 'POST', url: `/api/host/fonts?name=${encodeURIComponent(name)}`, payload: bytes, headers: { ...headers(), cookie: cookie ?? await ownerCookie(), 'content-type': 'application/octet-stream' } });

// Small real headers: enough for recognising the type; the rest is filler.
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]);
const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(500, 2)]);
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypM4A '), Buffer.alloc(300, 3)]);

// A minimal TrueType header. The test database outlives a run, and identical font files are
// deduplicated, so every call makes a different file.
function newFont() {
  const font = Buffer.alloc(60);
  font.writeUInt32BE(0x00010000, 0);
  font.writeUInt16BE(2, 4);
  randomBytes(15).copy(font, 44);
  return font;
}

describe('the media library', () => {
  it('recognises pictures, videos and songs by their bytes, never by their name', () => {
    expect(sniffLibrary(png)).toEqual({ kind: 'image', contentType: 'image/png' });
    expect(sniffLibrary(mp3)).toEqual({ kind: 'audio', contentType: 'audio/mpeg' });
    expect(sniffLibrary(m4a)).toEqual({ kind: 'audio', contentType: 'audio/mp4' });
    expect(sniffLibrary(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(20)]))).toEqual({ kind: 'audio', contentType: 'audio/wav' });
    expect(sniffLibrary(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(20)]))?.kind).toBe('video');
    // AAC ADTS frames (layer bits 0) and anything else are refused.
    expect(sniffLibrary(Buffer.concat([Buffer.from([0xff, 0xf1]), Buffer.alloc(20)]))).toBeNull();
    expect(sniffLibrary(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
  });

  it('shows the flag of any country to who may make games, as a picture that can run nothing', async () => {
    expect((await json('GET', '/api/host/geo/flags/DEU', undefined, '')).statusCode).toBe(401);
    const flag = await json('GET', '/api/host/geo/flags/DEU');
    expect(flag.statusCode).toBe(200);
    expect(flag.headers).toMatchObject({ 'content-type': expect.stringContaining('image/svg+xml'), 'x-content-type-options': 'nosniff', 'content-security-policy': expect.stringContaining('sandbox') });
    expect((await json('GET', '/api/host/geo/flags/XXX')).statusCode).toBe(404);
    expect((await json('GET', '/api/host/geo/flags/..%2F..%2Fpackage')).statusCode).toBe(404);
  });

  it('puts a smaller copy of a picture in its place under the same id, and only a smaller still picture', async () => {
    const big = Buffer.concat([png.subarray(0, 8), randomBytes(4000)]);
    const id = (await upload(big, 'big.png')).json().data.id as string;
    const smaller = (bytes: Buffer, target = id, cookie?: string) => app.inject({ method: 'POST', url: `/api/host/media/${target}/smaller`, payload: bytes,
      headers: { ...headers(), cookie: cookie ?? '', 'content-type': 'application/octet-stream' } });
    const cookie = await ownerCookie();
    expect((await smaller(Buffer.concat([png.subarray(0, 8), Buffer.alloc(100)]), id, '')).statusCode).toBe(401);
    // Not smaller, or no picture: refused, and the file stays as it was.
    expect((await smaller(Buffer.concat([png.subarray(0, 8), randomBytes(5000)]), id, cookie)).json().error.code).toBe('INVALID_COMMAND');
    expect((await smaller(mp3, id, cookie)).json().error.code).toBe('UNSUPPORTED_MEDIA');
    const song = (await upload(Buffer.concat([mp3, randomBytes(4000)]), 'song.mp3')).json().data.id as string;
    expect((await smaller(Buffer.concat([png.subarray(0, 8), Buffer.alloc(100)]), song, cookie)).json().error.code).toBe('NOT_FOUND');
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), randomBytes(300)]);
    const done = await smaller(webp, id, cookie);
    expect(done.json().data).toMatchObject({ id, kind: 'image', contentType: 'image/webp', byteSize: webp.length });
    const served = await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: headers() });
    expect(served.statusCode).toBe(200); expect(served.headers['content-type']).toContain('image/webp'); expect(served.rawPayload.equals(webp)).toBe(true);
    // No spare copy is left behind.
    expect((await readdir(join(mediaDir, 'game-media'))).filter(name => name.includes('.smaller-'))).toEqual([]);
    for (const target of [id, song]) expect((await json('POST', `/api/host/media/${target}/remove`)).statusCode).toBe(200);
  });

  it('takes uploads from the owner only (or editors), refuses other files, and lists them', async () => {
    expect((await upload(png, 'x.png', '')).statusCode).toBe(401);
    const refused = await upload(Buffer.from('<html><script>alert(1)</script></html>'), 'song.mp3');
    expect(refused.json().error.code).toBe('UNSUPPORTED_MEDIA');
    const picture = await upload(png, 'Eiffel tower.png'); expect(picture.statusCode).toBe(200);
    expect(picture.json().data).toMatchObject({ kind: 'image', name: 'Eiffel tower.png', contentType: 'image/png', byteSize: png.length });
    const song = await upload(mp3, '../../etc/Thinking music.mp3'); expect(song.json().data).toMatchObject({ kind: 'audio', contentType: 'audio/mpeg' });
    // A path in the name is never used as one: files are stored by id only.
    expect(song.json().data.name).not.toContain('/');
    expect((await readdir(join(mediaDir, 'game-media'))).sort()).toEqual([picture.json().data.id, song.json().data.id].sort());
    const listed = (await json('GET', '/api/host/media')).json().data;
    expect(listed.items.map((entry: { id: string }) => entry.id)).toEqual(expect.arrayContaining([picture.json().data.id, song.json().data.id]));
    expect(listed.usedBytes).toBeGreaterThanOrEqual(png.length + mp3.length);
    expect((await app.inject({ method: 'GET', url: '/api/host/media', headers: headers() })).statusCode).toBe(401);
    // A credit (composer and licence) for the song, shown when it plays; empty removes it again.
    const credited = await json('PUT', `/api/host/media/${song.json().data.id}`, { credit: '“Hotrock” Kevin MacLeod (incompetech.com), CC BY 4.0' });
    expect(credited.json().data.credit).toBe('“Hotrock” Kevin MacLeod (incompetech.com), CC BY 4.0');
    expect((await json('PUT', `/api/host/media/${song.json().data.id}`, { credit: '' })).json().data.credit).toBeNull();
    expect((await json('PUT', `/api/host/media/${song.json().data.id}`, {})).statusCode).toBe(400);
  });

  it('serves a file as inert media, with byte ranges for seeking', async () => {
    const id = (await upload(mp3, 'clip.mp3')).json().data.id;
    const whole = await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: { host: '127.0.0.1:4173' } });
    expect(whole.statusCode).toBe(200); expect(whole.rawPayload.equals(mp3)).toBe(true);
    expect(whole.headers).toMatchObject({ 'content-type': 'audio/mpeg', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' });
    expect(String(whole.headers['content-security-policy'])).toContain('sandbox');
    const part = await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: { host: '127.0.0.1:4173', range: 'bytes=3-9' } });
    expect(part.statusCode).toBe(206); expect(part.rawPayload.equals(mp3.subarray(3, 10))).toBe(true);
    expect((await app.inject({ method: 'GET', url: `/api/media/${randomUUID()}`, headers: { host: '127.0.0.1:4173' } })).statusCode).toBe(404);
  });

  it('keeps spreadsheets of answers with their answers, for the owner and editors only', async () => {
    const csv = Buffer.from('Name,Secret talent\nZoë,Juggling\n');
    const entries = [{ name: 'Zoë', question: 'Secret talent', text: 'Juggling' }];
    const added = await json('POST', '/api/host/media/sheet', { file: { name: 'answers.csv', data: csv.toString('base64') }, entries });
    expect(added.json().data).toMatchObject({ kind: 'sheet', name: 'answers.csv', answers: 1, contentType: 'text/csv', byteSize: csv.length });
    const id = added.json().data.id as string;
    const stored = await db.client.gameMedia.findUniqueOrThrow({ where: { id } });
    expect(stored.answers).toEqual([expect.objectContaining({ ...entries[0], id: expect.any(String), personId: expect.any(String) })]);
    expect((await json('GET', '/api/host/media')).json().data.items).toContainEqual(expect.objectContaining({ id, kind: 'sheet', answers: 1 }));
    // Not a scene's media: never served to rooms; downloaded by the owner under its own name.
    expect((await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: { host: '127.0.0.1:4173' } })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: `/api/host/media/${id}/download`, headers: headers() })).statusCode).toBe(401);
    const download = await app.inject({ method: 'GET', url: `/api/host/media/${id}/download`, headers: { ...headers(), cookie: await ownerCookie() } });
    expect(download.statusCode).toBe(200); expect(download.rawPayload.equals(csv)).toBe(true);
    expect(download.headers['content-disposition']).toContain('attachment; filename="answers.csv"');
    // Neither a picture nor without answers.
    expect((await json('POST', '/api/host/media/sheet', { file: { name: 'x.csv', data: png.toString('base64') }, entries })).json().error.code).toBe('UNSUPPORTED_MEDIA');
    expect((await json('POST', '/api/host/media/sheet', { file: { name: 'x.csv', data: csv.toString('base64') }, entries: [] })).json().error.code).toBe('INVALID_COMMAND');
    // An Excel file (its content type is the longest the library keeps).
    const xlsx = writeXlsx('Answers', [['Name', 'Secret talent'], ['Zoë', 'Juggling']]);
    expect((await json('POST', '/api/host/media/sheet', { file: { name: 'answers.xlsx', data: xlsx.toString('base64') }, entries })).json().data)
      .toMatchObject({ kind: 'sheet', contentType: SHEET_TYPES.xlsx, byteSize: xlsx.length, answers: 1 });
    // A plain upload of a CSV is refused: it goes in with its answers.
    expect((await upload(csv, 'answers.csv')).json().error.code).toBe('UNSUPPORTED_MEDIA');
  });

  it('shares uploaded and imported font files with visitors while reserving uploads for editors', async () => {
    const font = newFont();
    expect((await uploadFont(font, 'House Font.ttf', '')).statusCode).toBe(401);
    expect((await uploadFont(png, 'Fake.ttf')).json().error.code).toBe('UNSUPPORTED_MEDIA');
    expect((await uploadFont(font.subarray(0, 16), 'Truncated.ttf')).json().error.code).toBe('UNSUPPORTED_MEDIA');
    const stored = (await uploadFont(font, 'House Font.ttf')).json().data;
    expect(stored).toMatchObject({ name: 'House Font' });
    expect((await json('GET', '/api/host/fonts')).json().data).toContainEqual(stored);
    expect((await app.inject({ method: 'GET', url: '/api/host/fonts', headers: headers() })).statusCode).toBe(401);
    const publicFont = await app.inject({ method: 'GET', url: `/api/fonts/${stored.id}`, headers: { host: '127.0.0.1:4173' } });
    expect(publicFont.statusCode).toBe(200);
    expect(publicFont.headers).toMatchObject({ 'content-type': 'font/ttf', 'x-content-type-options': 'nosniff' });
    expect(publicFont.rawPayload).toEqual(font);
    expect((await json('GET', `/api/media/${stored.id}`)).statusCode).toBe(404);
    expect((await json('GET', '/api/host/media')).json().data.items).not.toContainEqual(expect.objectContaining({ id: stored.id }));

    const beforeRepeat = (await readdir(join(mediaDir, 'game-media'))).sort();
    const repeated = await uploadFont(font, 'Same file renamed.ttf');
    expect(repeated.json().data).toEqual({ ...stored, alreadyPresent: true });
    expect((await readdir(join(mediaDir, 'game-media'))).sort()).toEqual(beforeRepeat);

    const otherFont = Buffer.from(font);
    otherFont[59] = 1;
    const simultaneous = await Promise.all([uploadFont(otherFont, 'Second font.ttf'), uploadFont(otherFont, 'Another copy.ttf')]);
    const entries = simultaneous.map(response => response.json().data);
    expect(entries.map(entry => entry.id)).toEqual([entries[0].id, entries[0].id]);
    expect(entries.filter(entry => entry.alreadyPresent)).toHaveLength(1);
    expect(await readdir(join(mediaDir, 'game-media'))).toHaveLength(beforeRepeat.length + 1);

    const upstream = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', upstream);
    try {
      expect((await json('POST', '/api/host/fonts/google', { url: 'https://fonts.google.com/specimen/Inter' }, '')).statusCode).toBe(401);
      expect((await json('POST', '/api/host/fonts/google', { url: 'https://fonts.google.com.example.org/specimen/Inter' })).statusCode).toBe(400);
      expect(upstream).not.toHaveBeenCalled();
      upstream.mockResolvedValueOnce(new Response('@font-face { src: url(https://example.org/file.ttf); }'));
      expect((await json('POST', '/api/host/fonts/google', { url: 'https://fonts.google.com/specimen/Inter' })).json().error.code).toBe('FONT_IMPORT_FAILED');
      expect(upstream).toHaveBeenCalledTimes(1);

      const googleFont = Buffer.from(font);
      googleFont[59] = 2;
      const simulateGoogle = () => upstream.mockResolvedValueOnce(new Response('@font-face { src: url(https://fonts.gstatic.com/s/inter/file.ttf); }'))
        .mockResolvedValueOnce(new Response(new Uint8Array(googleFont)));
      simulateGoogle();
      const imported = await json('POST', '/api/host/fonts/google', { url: 'https://fonts.google.com/share?selection.family=Inter:wght@400;700' });
      expect(imported.json().data).toMatchObject({ name: 'Inter' });
      expect(upstream).toHaveBeenCalledWith(new URL('https://fonts.googleapis.com/css2?family=Inter'), expect.objectContaining({ redirect: 'error' }));
      expect(upstream).toHaveBeenCalledWith(new URL('https://fonts.gstatic.com/s/inter/file.ttf'), expect.objectContaining({ redirect: 'error' }));
      expect((await json('GET', '/api/host/fonts')).json().data).toContainEqual(imported.json().data);
      simulateGoogle();
      const duplicate = await json('POST', '/api/host/fonts/google', { url: 'https://fonts.google.com/specimen/Inter' });
      expect(duplicate.json().data).toEqual({ ...imported.json().data, alreadyPresent: true });
      expect((await uploadFont(googleFont, 'Downloaded Inter.ttf')).json().data).toEqual(duplicate.json().data);
    } finally { vi.unstubAllGlobals(); }
  });

  it('keeps a file a game still uses, and removes one that is no longer used', async () => {
    const id = (await upload(png, 'question.png')).json().data.id;
    const gameId = randomUUID();
    const draft = (await json('POST', '/api/host/games', { gameId, title: 'Media game', startFrom: null })).json().data;
    const withMedia = { ...draft.definition, nodes: draft.definition.nodes.map((node: { stages: object[] }, index: number) => index === 0 ? { ...node, stages: [{ ...node.stages[0], media: { id, kind: 'image' } }, ...node.stages.slice(1)] } : node) };
    const saved = await json('PUT', `/api/host/games/${gameId}/draft`, { expectedRevision: draft.revision, definition: withMedia });
    expect(saved.statusCode).toBe(200);
    expect((await json('POST', `/api/host/media/${id}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
    // The library lists it under that game (to group by game), by the same rule that keeps it.
    const listed = (await json('GET', '/api/host/media')).json().data;
    expect(listed.items.find((entry: { id: string }) => entry.id === id).gameIds).toEqual([gameId]);
    expect(listed.games).toContainEqual({ id: gameId, title: 'Media game', archived: false });
    // A rehearsal's hidden copy (a game without a draft, holding a version) is no game of its own in the library.
    // A file of its own, since versions are kept for good and keep their files in use.
    const rehearsed = (await upload(Buffer.concat([png, randomBytes(16)]), 'rehearsed.png')).json().data.id;
    const game = await db.client.game.findUniqueOrThrow({ where: { id: gameId }, select: { creatorId: true } });
    const hidden = await db.client.game.create({ data: { creatorId: game.creatorId, title: 'Rehearsal · Media game' } });
    await db.client.gameVersion.create({ data: { gameId: hidden.id, number: 1, definition: { note: rehearsed }, contentHash: randomBytes(32).toString('hex'), createdById: game.creatorId } });
    const withRehearsal = (await json('GET', '/api/host/media')).json().data;
    expect(withRehearsal.items.find((entry: { id: string }) => entry.id === rehearsed).gameIds).toEqual([]);
    expect(withRehearsal.items.find((entry: { id: string }) => entry.id === id).gameIds).toEqual([gameId]);
    expect(withRehearsal.games.map((entry: { id: string }) => entry.id)).not.toContain(hidden.id);
    // Taken out of the scene again: no longer listed under the game, and now it can go, file first.
    expect((await json('PUT', `/api/host/games/${gameId}/draft`, { expectedRevision: saved.json().data.revision, definition: draft.definition })).statusCode).toBe(200);
    expect((await json('GET', '/api/host/media')).json().data.items.find((entry: { id: string }) => entry.id === id).gameIds).toEqual([]);
    expect((await json('POST', `/api/host/media/${id}/remove`, {})).statusCode).toBe(200);
    expect(await readdir(join(mediaDir, 'game-media'))).not.toContain(id);
    expect((await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: { host: '127.0.0.1:4173' } })).statusCode).toBe(404);
    expect((await json('GET', '/api/host/media')).json().data.items.some((entry: { id: string }) => entry.id === id)).toBe(false);
  });

  it('keeps a picture the join screen uses until it is taken off there', async () => {
    const id = (await upload(Buffer.concat([png, randomBytes(16)]), 'party-night.png')).json().data.id;
    const before = (await json('GET', '/api/host/site-look')).json().data;
    try {
      expect((await json('POST', '/api/host/site-look', { ...before, backgroundId: id, welcome: 'Ready to party?' })).statusCode).toBe(200);
      // Every visitor reads it before a code is typed.
      expect((await app.inject({ method: 'GET', url: '/api/site/look' })).json().data).toMatchObject({ backgroundId: id, welcome: 'Ready to party?' });
      expect((await json('POST', `/api/host/media/${id}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
      expect((await json('POST', '/api/host/site-look', before)).statusCode).toBe(200);
      expect((await json('POST', `/api/host/media/${id}/remove`, {})).statusCode).toBe(200);
    } finally { await json('POST', '/api/host/site-look', before); }
  });

  it('sets minigame covers for the owner only, one game at a time, and keeps their pictures while used', async () => {
    const first = (await upload(Buffer.concat([png, randomBytes(16)]), 'tap.png')).json().data.id;
    const second = (await upload(Buffer.concat([png, randomBytes(16)]), 'reaction.png')).json().data.id;
    const font = (await uploadFont(newFont(), 'Not a cover.ttf')).json().data.id;
    const set = (body: object, cookie?: string) => json('POST', '/api/host/minigame-covers', body, cookie);
    try {
      expect((await set({ game: 'tap-race', cover: { mediaId: first, x: 50, y: 50 } }, '')).statusCode).toBe(401);
      expect((await set({ game: 'tap-race', cover: { mediaId: font, x: 50, y: 50 } })).json().error.code).toBe('NOT_FOUND');
      expect((await set({ game: 'not-a-game', cover: null })).json().error.code).toBe('INVALID_COMMAND');
      expect((await set({ game: 'tap-race', cover: { mediaId: first, x: 101, y: 50 } })).json().error.code).toBe('INVALID_COMMAND');
      // Two games' covers, set at the same moment, both stay.
      await Promise.all([set({ game: 'tap-race', cover: { mediaId: first, x: 20, y: 80 } }), set({ game: 'reaction', cover: { mediaId: second, x: 50, y: 50 } })]);
      // Every screen and phone reads them, signed in or not.
      expect((await app.inject({ method: 'GET', url: '/api/site/covers' })).json().data).toEqual({
        'tap-race': { mediaId: first, x: 20, y: 80 }, reaction: { mediaId: second, x: 50, y: 50 } });
      expect((await json('POST', `/api/host/media/${first}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
      // Back to the drawn cover: the other game keeps its picture, and the first picture may go.
      expect((await set({ game: 'tap-race', cover: null })).json().data).toEqual({ reaction: { mediaId: second, x: 50, y: 50 } });
      expect((await json('POST', `/api/host/media/${first}/remove`, {})).statusCode).toBe(200);
    } finally { await set({ game: 'tap-race', cover: null }); await set({ game: 'reaction', cover: null }); }
  });

  it('removes a font only once no game draft, latest version, prefab or saved style uses it', async () => {
    const font = (await uploadFont(newFont(), 'Removable.ttf')).json().data as { id: string; name: string };
    const picture = (await upload(png, 'not a font.png')).json().data.id;
    // Each route removes only its own kind of file, and only for editors.
    expect((await json('POST', `/api/host/media/${font.id}/remove`, {})).json().error.code).toBe('NOT_FOUND');
    expect((await json('POST', `/api/host/fonts/${picture}/remove`, {})).json().error.code).toBe('NOT_FOUND');
    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {}, '')).statusCode).toBe(401);

    const gameId = randomUUID();
    const draft = (await json('POST', '/api/host/games', { gameId, title: 'Font game', startFrom: null })).json().data;
    const withFont = { ...draft.definition, presentation: { ...draft.definition.presentation, theme: { ...draft.definition.presentation?.theme, headingFont: font } } };
    const saved = await json('PUT', `/api/host/games/${gameId}/draft`, { expectedRevision: draft.revision, definition: withFont });
    expect(saved.statusCode).toBe(200);
    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
    expect((await json('PUT', `/api/host/games/${gameId}/draft`, { expectedRevision: saved.json().data.revision, definition: draft.definition })).statusCode).toBe(200);

    // A saved prefab carries its scenes' looks, so it keeps the font too.
    const node = draft.definition.nodes[0];
    const prefabId = randomUUID();
    const prefab = await json('POST', '/api/host/prefabs', { prefabId, name: 'Font scene', content: {
      nodes: [{ ...node, stages: [{ ...node.stages[0], presentation: { theme: { font } } }, ...node.stages.slice(1)] }],
      edges: [], positions: { [node.key]: { x: 0, y: 0 } }, keys: [node.key] } });
    expect(prefab.statusCode).toBe(200);
    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
    expect((await json('POST', `/api/host/prefabs/${prefabId}/delete`, {})).statusCode).toBe(200);

    // So does a saved style: a game that picks it later gets the font with it.
    const styleId = randomUUID();
    expect((await json('POST', '/api/host/styles', { styleId, name: 'Font style', theme: { preset: 'clean', font } })).statusCode).toBe(200);
    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {})).json().error.code).toBe('MEDIA_IN_USE');
    expect((await json('POST', `/api/host/styles/${styleId}/delete`, {})).statusCode).toBe(200);

    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {})).statusCode).toBe(200);
    expect(await readdir(join(mediaDir, 'game-media'))).not.toContain(font.id);
    expect((await app.inject({ method: 'GET', url: `/api/fonts/${font.id}`, headers: { host: '127.0.0.1:4173' } })).statusCode).toBe(404);
    expect((await json('GET', '/api/host/fonts')).json().data).not.toContainEqual(font);
    expect((await json('POST', `/api/host/fonts/${font.id}/remove`, {})).json().error.code).toBe('NOT_FOUND');
  });
});
