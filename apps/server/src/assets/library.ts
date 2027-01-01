import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { recordAction } from '../admin/actions.js';
import { createReadStream } from 'node:fs';
import { rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FontLibrarySchema, FontUploadResultSchema, GameIdSchema, GoogleFontImportSchema, ImportYouTubeAudioSchema, cleanFolder, LIBRARY_LIMITS, LibraryItemSchema, MediaLibrarySchema, SheetUploadSchema, TrimAudioSchema, UpdateLibraryItemSchema, GeoFindSchema, geoCreditLine, type GeoPoint, type FontUploadResult, type RoomReply, type SceneMediaKind } from '@party/contracts';
import type { Config } from '../config.js';
import type { GameMediaKind, PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { allowedOrigin, RateLimiter, RoomError, roomAssert } from '../rooms/security.js';
import { downloadGoogleFont, FONT_UPLOAD, googleFontFamily } from './fonts.js';
import { withMp3, youtubeAudioSource } from './audio-tools.js';
import { libraryUsage, lockMediaLibrary } from './usage.js';
import { photoLocation, photoPlace, withoutMetadata } from '../geo/photo.js';
import { placeSummary } from '../geo/packs.js';
import { sendFlag } from '../minigames/where-in-the-world/flags.js';
import { downloadStill, findCommons, findMapillary } from '../geo/street.js';
import { readGoogleStreetKey, readMapillaryToken } from '../site/mapillary-key.js';
import { findGoogleStreet, googleStill } from '../geo/google-street.js';
import { addSheet, answerSheets, answersWithIds } from './sheets.js';
import { boardFile } from '../game/quiz-board/media.js';
import { defaultMediaDirectory, removeStored, sendStored, sniffMedia, storeBytes, storeUpload, UploadTooLarge, type UploadRules } from './media.js';

// The media library (contracts/media.ts): the owner and editors upload pictures, videos and songs,
// and scenes use them. Files go to <media folder>/game-media/<id>; the rooms' clean-up never touches them.
export const LIBRARY_FOLDER = 'game-media';
const MAX_ACTIVE_UPLOADS = 2;
const KIND = { image: 'IMAGE', video: 'VIDEO', audio: 'AUDIO', font: 'FONT' } as const satisfies Record<SceneMediaKind | 'font', GameMediaKind>;
type LibraryType = { kind: SceneMediaKind; contentType: string };

/**
 * Recognises library files by their first bytes (the name and declared type are never trusted):
 * the players' picture and video types, plus MP3, M4A, Ogg, WAV and FLAC songs. GIFs count as pictures.
 */
export function sniffLibrary(head: Uint8Array): LibraryType | null {
  const known = sniffMedia(head);
  if (known) return { kind: known.kind === 'VIDEO' ? 'video' : 'image', contentType: known.contentType };
  if (head.length < 12) return null;
  const ascii = (start: number, length: number) => String.fromCharCode(...head.subarray(start, start + length));
  if (ascii(0, 3) === 'ID3') return { kind: 'audio', contentType: 'audio/mpeg' };
  // An MPEG audio frame without a tag: sync bits, and a layer (AAC's ADTS frames have layer 0).
  if (head[0] === 0xff && (head[1]! & 0xe0) === 0xe0 && (head[1]! & 0x06) !== 0) return { kind: 'audio', contentType: 'audio/mpeg' };
  if (ascii(0, 4) === 'OggS') return { kind: 'audio', contentType: 'audio/ogg' };
  if (ascii(0, 4) === 'fLaC') return { kind: 'audio', contentType: 'audio/flac' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return { kind: 'audio', contentType: 'audio/wav' };
  if (ascii(4, 4) === 'ftyp' && ['M4A ', 'M4B '].includes(ascii(8, 4))) return { kind: 'audio', contentType: 'audio/mp4' };
  return null;
}
const RULES: UploadRules<LibraryType> = { sniff: sniffLibrary, limit: type => LIBRARY_LIMITS[type.kind], max: Math.max(LIBRARY_LIMITS.image, LIBRARY_LIMITS.video, LIBRARY_LIMITS.audio) };
const AUDIO_UPLOAD: UploadRules<LibraryType> = {
  sniff: head => { const type = sniffLibrary(head); return type?.kind === 'audio' ? type : null; },
  limit: () => LIBRARY_LIMITS.audio, max: LIBRARY_LIMITS.audio,
};
export const cleanName = (value: unknown) => (typeof value === 'string' ? value : '').replace(/[\u0000-\u001f\u007f/\\]+/g, ' ').trim().slice(0, 120) || 'Untitled';

class AudioAlreadyPresent extends RoomError {
  constructor(readonly existingName: string) { super('AUDIO_ALREADY_PRESENT'); }
}

async function rejectDuplicateAudio(db: Pick<PrismaClient, 'gameMedia'>, youtubeVideoId: string, sha256?: string) {
  const existing = await db.gameMedia.findFirst({
    where: { kind: 'AUDIO', removedAt: null, ...(sha256 ? { OR: [{ youtubeVideoId }, { sha256 }] } : { youtubeVideoId }) },
    select: { name: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  if (existing) throw new AudioAlreadyPresent(existing.name);
}

export function registerMediaLibrary(app: FastifyInstance, client: PrismaClient, config: Config, owner: OwnerAccess) {
  const directory = config.MEDIA_DIR ?? defaultMediaDirectory; const limiter = new RateLimiter(2048); let active = 0;
  let audioJobActive = false;
  const idParam = (request: FastifyRequest) => { const id = GameIdSchema.safeParse((request.params as { id?: string }).id); roomAssert(id.success, 'INVALID_COMMAND'); return id.data; };
  const used = async () => (await client.gameMedia.aggregate({ where: { removedAt: null }, _sum: { byteSize: true } }))._sum.byteSize ?? 0;
  const item = (row: { id: string; kind: GameMediaKind; name: string; credit: string | null; contentType: string; byteSize: number; createdAt: Date; folder?: string | null; tags?: string[] }, answers?: number) =>
    LibraryItemSchema.parse({ id: row.id, kind: row.kind.toLowerCase(), ...(answers ? { answers } : {}), name: row.name, credit: row.credit, contentType: row.contentType, byteSize: row.byteSize, createdAt: row.createdAt.toISOString(),
      ...(row.folder ? { folder: row.folder } : {}), ...(row.tags?.length ? { tags: row.tags } : {}) });
  const fontResult = ({ id, name, alreadyPresent }: FontUploadResult) => FontUploadResultSchema.parse({ id, name, alreadyPresent });

  async function addFile(source: Readable, name: string, personId: string | null, credit: string | null = null, { font = false, audioOnly = false, youtubeVideoId }: {
    font?: boolean; audioOnly?: boolean; youtubeVideoId?: string;
  } = {}) {
    const id = randomUUID();
    const file = font
      ? await storeUpload(source, directory, LIBRARY_FOLDER, id, FONT_UPLOAD)
      : await storeUpload(source, directory, LIBRARY_FOLDER, id, audioOnly ? AUDIO_UPLOAD : RULES);
    roomAssert(file, 'UNSUPPORTED_MEDIA');
    let row;
    try {
      row = await client.$transaction(async tx => {
        // Uploads and derived clips share the same quota, even when their final writes overlap.
        await lockMediaLibrary(tx);
        if (youtubeVideoId) await rejectDuplicateAudio(tx, youtubeVideoId, file.sha256);
        if (font) {
          const existing = await tx.gameMedia.findFirst({ where: { kind: 'FONT', removedAt: null, sha256: file.sha256 },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
          if (existing) return { ...existing, alreadyPresent: true as const };
        }
        const total = await tx.gameMedia.aggregate({ where: { removedAt: null }, _sum: { byteSize: true } });
        roomAssert((total._sum.byteSize ?? 0) + file.byteSize <= LIBRARY_LIMITS.total, 'STORAGE_FULL');
        return tx.gameMedia.create({ data: { id, kind: KIND[file.kind], contentType: file.contentType, byteSize: file.byteSize,
          sha256: file.sha256, name, credit, personId, ...(youtubeVideoId ? { youtubeVideoId } : {}) } });
      }, { isolationLevel: 'ReadCommitted' });
    } catch (error) {
      await removeStored(directory, LIBRARY_FOLDER, id).catch(() => undefined);
      throw error;
    }
    if ('alreadyPresent' in row) await removeStored(directory, LIBRARY_FOLDER, id);
    else app.log.info({ event: 'library_media_added', kind: file.kind, byteSize: file.byteSize }, 'Media added to the library');
    return row;
  }

  async function processAudio<T>(personId: string | null, job: () => Promise<T>) {
    roomAssert(!audioJobActive && limiter.allow(`audio:${personId ?? 'owner'}`, 6), 'RATE_LIMITED');
    audioJobActive = true;
    try {
      roomAssert(await used() < LIBRARY_LIMITS.total, 'STORAGE_FULL');
      return await job();
    } finally { audioJobActive = false; }
  }

  app.get('/api/host/media', async (request, reply) => {
    try {
      await owner.requireEditor(request);
      // A spreadsheet's answers stay on the server: the list only says how many.
      const [rows, usage, sheets] = await Promise.all([
        client.gameMedia.findMany({ where: { removedAt: null, kind: { not: 'FONT' } }, omit: { answers: true }, orderBy: { createdAt: 'desc' }, take: 1000 }), libraryUsage(client), answerSheets(client)]);
      const answers = new Map(sheets.map(sheet => [sheet.id, sheet.answers]));
      return { ok: true, data: MediaLibrarySchema.parse({ items: rows.map(row => ({ ...item(row, answers.get(row.id)), gameIds: usage.byMedia.get(row.id) ?? [] })),
        games: usage.games, usedBytes: await used(), limitBytes: LIBRARY_LIMITS.total }) };
    } catch (error) { return owner.fail(reply, error); }
  });

  app.get('/api/host/fonts', async (request, reply) => {
    try {
      await owner.requireEditor(request);
      const rows = await client.gameMedia.findMany({ where: { removedAt: null, kind: 'FONT' },
        select: { id: true, name: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 1000 });
      return { ok: true, data: FontLibrarySchema.parse(rows) };
    } catch (error) { return owner.fail(reply, error); }
  });

  // The upload streams to disk (never into memory); its body is the file itself, its name in ?name=.
  void app.register(async scope => {
    scope.addContentTypeParser('*', (_request, payload, done) => { done(null, payload); });
    const upload = async (request: FastifyRequest, reply: FastifyReply, font: boolean) => {
      let counted = false;
      try {
        const editor = await owner.requirePermission(request, 'media.manage', 'edit');
        roomAssert(limiter.allow(`library:${editor.personId ?? 'owner'}`, 30), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        const query = request.query as { name?: unknown; kind?: unknown };
        const audioOnly = !font && query.kind === 'audio';
        const rules = font ? FONT_UPLOAD : audioOnly ? AUDIO_UPLOAD : RULES;
        if (Number.isFinite(declared) && declared > rules.max) throw new UploadTooLarge();
        roomAssert(active < MAX_ACTIVE_UPLOADS, 'RATE_LIMITED'); active++; counted = true;
        // Font duplicates reuse the existing file, so check their quota after fingerprinting.
        if (!font) roomAssert(await used() + (Number.isFinite(declared) ? declared : 0) <= LIBRARY_LIMITS.total, 'STORAGE_FULL');
        const name = cleanName(query.name);
        const row = await addFile(request.body as Readable, font ? name.replace(/\.(woff2?|ttf|otf)$/i, '') || name : name, editor.personId, null, { font, audioOnly });
        return { ok: true, data: font ? fontResult(row) : item(row) };
      } catch (error) {
        // A refused upload must not leave its unread bytes on a reused connection.
        reply.header('connection', 'close');
        return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error);
      } finally { if (counted) active--; }
    };
    scope.post('/api/host/media', (request, reply) => upload(request, reply, false));
    // Players' photos for Where in the world? (page 43): the photo's location is read, then every bit of metadata (the
    // location, the camera) is cut out before the photo goes into the library under a plain name. The answer goes back
    // to the editor only: the photo's place, its country and the nearest town from our own data.
    scope.post('/api/host/geo/photo', async (request, reply) => {
      let counted = false;
      try {
        const editor = await owner.requirePermission(request, 'games.make', 'edit');
        roomAssert(limiter.allow(`library:${editor.personId ?? 'owner'}`, 30), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > LIBRARY_LIMITS.image) throw new UploadTooLarge();
        roomAssert(active < MAX_ACTIVE_UPLOADS, 'RATE_LIMITED'); active++; counted = true;
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of request.body as Readable) { size += (chunk as Buffer).length; if (size > LIBRARY_LIMITS.image) throw new UploadTooLarge(); chunks.push(chunk as Buffer); }
        const bytes = Buffer.concat(chunks);
        roomAssert(sniffMedia(bytes.subarray(0, 64))?.kind === 'IMAGE', 'UNSUPPORTED_MEDIA');
        const at = photoLocation(bytes);
        // Only a photo we could clean of its location is stored.
        const clean = withoutMetadata(bytes); roomAssert(clean, 'UNSUPPORTED_MEDIA');
        const row = await addFile(Readable.from([clean]), 'Holiday photo', editor.personId);
        const place = at ? photoPlace(at) : null;
        return { ok: true, data: { media: item(row), at, country: place?.country ?? null, town: place?.town ? placeSummary(place.town) : null } };
      } catch (error) {
        reply.header('connection', 'close');
        return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error);
      } finally { if (counted) active--; }
    });
    scope.post('/api/host/fonts', (request, reply) => upload(request, reply, true));
    // A smaller copy of a library picture (made in the editor's browser: at most 2560 px, WebP; owner, 1 Jan 2027) takes
    // the place of the file under the same id, so every game that uses it keeps it. Only a still picture, only smaller.
    scope.post('/api/host/media/:id/smaller', async (request, reply) => {
      let counted = false;
      try {
        const editor = await owner.requirePermission(request, 'media.manage', 'edit'); const id = idParam(request);
        roomAssert(limiter.allow(`library:${editor.personId ?? 'owner'}`, 30), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > LIBRARY_LIMITS.image) throw new UploadTooLarge();
        roomAssert(active < MAX_ACTIVE_UPLOADS, 'RATE_LIMITED'); active++; counted = true;
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of request.body as Readable) { size += (chunk as Buffer).length; if (size > LIBRARY_LIMITS.image) throw new UploadTooLarge(); chunks.push(chunk as Buffer); }
        const bytes = Buffer.concat(chunks); const type = sniffMedia(bytes.subarray(0, 64));
        roomAssert(type?.kind === 'IMAGE', 'UNSUPPORTED_MEDIA');
        const row = await client.gameMedia.findFirst({ where: { id, removedAt: null, kind: 'IMAGE' }, select: { byteSize: true, contentType: true, name: true } });
        roomAssert(row && row.contentType !== 'image/gif', 'NOT_FOUND');
        roomAssert(bytes.length < row.byteSize, 'INVALID_COMMAND');
        const spare = `${id}.smaller-${randomUUID()}`;
        const stored = await storeBytes(bytes, directory, LIBRARY_FOLDER, spare);
        try {
          // The row and the file change together: the row only if it is still the file that was read, the file just before the commit.
          await client.$transaction(async tx => {
            const changed = await tx.gameMedia.updateMany({ where: { id, removedAt: null, byteSize: row.byteSize }, data: { byteSize: stored.byteSize, sha256: stored.sha256, contentType: type.contentType } });
            roomAssert(changed.count === 1, 'REVISION_CONFLICT');
            await rename(join(directory, LIBRARY_FOLDER, spare), join(directory, LIBRARY_FOLDER, id));
          });
        } finally { await rm(join(directory, LIBRARY_FOLDER, spare), { force: true }); }
        await recordAction(client, editor, 'media.smaller', row.name, { from: row.byteSize, to: stored.byteSize });
        return { ok: true, data: item(await client.gameMedia.findUniqueOrThrow({ where: { id }, omit: { answers: true } })) };
      } catch (error) {
        reply.header('connection', 'close');
        return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error);
      } finally { if (counted) active--; }
    });
  });

  app.post('/api/host/fonts/google', async (request, reply) => {
    let counted = false;
    try {
      const editor = await owner.requirePermission(request, 'media.manage', 'edit');
      const input = GoogleFontImportSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      const family = googleFontFamily(input.data.url);
      roomAssert(family, 'INVALID_COMMAND');
      roomAssert(active < MAX_ACTIVE_UPLOADS && limiter.allow(`fonts:${editor.personId ?? 'owner'}`, 15), 'RATE_LIMITED');
      active++; counted = true;
      const source = await downloadGoogleFont(family);
      const row = await addFile(source, family, editor.personId, `https://fonts.google.com/specimen/${encodeURIComponent(family).replace(/%20/g, '+')}`, { font: true });
      return { ok: true, data: fontResult(row) };
    } catch (error) { return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error); }
    finally { if (counted) active--; }
  });

  // Street view and Surprise me (pages 43 and 45; owner, 23 Dec 2026: looked up only here, in the editor): a street or a
  // photo near each place. A Mapillary or Commons still goes into the library under a plain name, cleaned of metadata,
  // with its credit. Google comes first when its key is set (owner, 24 Dec 2026), and keeps no still: Google's terms.
  app.get('/api/host/geo/sources', async (request, reply) => {
    try { await owner.requirePermission(request, 'games.make'); return { ok: true, data: { mapillary: Boolean(await readMapillaryToken(client)), google: Boolean(await readGoogleStreetKey(client)) } }; }
    catch (error) { return owner.fail(reply, error); }
  });
  // A Google street's picture in the editor's list (the author knows the panorama already); Google's, never kept.
  app.get('/api/host/geo/street-still', async (request, reply) => {
    try {
      const editor = await owner.requirePermission(request, 'games.make');
      const query = z.object({ pano: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/), heading: z.coerce.number().min(0).max(360) }).safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      roomAssert(limiter.allow(`geo-still:${editor.personId ?? 'owner'}`, 120), 'RATE_LIMITED');
      const key = await readGoogleStreetKey(client); if (!key) return reply.code(404).send();
      const still = await googleStill({ google: query.data.pano, heading: query.data.heading }, 0, key).catch(() => null);
      if (!still) return reply.code(502).send();
      return reply.header('content-type', still.type).header('cache-control', 'private, max-age=600').header('x-content-type-options', 'nosniff').send(still.bytes);
    } catch (error) { return owner.fail(reply, error); }
  });
  // The flag of a country in the minigame's set-up window: the author chose it, so nothing is given away.
  app.get('/api/host/geo/flags/:code', async (request, reply) => {
    try { await owner.requirePermission(request, 'games.make'); return sendFlag(reply, (request.params as { code?: string }).code); }
    catch (error) { return owner.fail(reply, error); }
  });
  app.post('/api/host/geo/find', async (request, reply) => {
    let counted = false;
    try {
      const editor = await owner.requirePermission(request, 'games.make', 'edit');
      const input = GeoFindSchema.safeParse(request.body); roomAssert(input.success, 'INVALID_COMMAND');
      roomAssert(limiter.allow(`geo-find:${editor.personId ?? 'owner'}`, 20), 'RATE_LIMITED');
      roomAssert(active < MAX_ACTIVE_UPLOADS, 'RATE_LIMITED'); active++; counted = true;
      const token = await readMapillaryToken(client); const googleKey = await readGoogleStreetKey(client);
      const { kind, mapillary = true, commons = true, google = true } = input.data;
      if (kind === 'street' && !token && !googleKey) return { ok: true, data: { mapillary: false, google: false, found: input.data.places.map(() => null) } };
      const reason = (error: unknown) => (error instanceof Error ? error.message : 'unknown').replace(/(access_token|key)=[^&\s]+/g, '$1=…').slice(0, 200);
      const one = async (at: GeoPoint) => {
        // Google first; if Google fails, Mapillary may still have a street, and only when nothing is found does it count as failed.
        let googleFailed = false;
        if (googleKey && (kind === 'street' || google)) {
          try {
            const street = await findGoogleStreet(at, googleKey);
            if (street) return { credit: { source: 'google' as const, by: street.by, licence: '' }, street: { google: street.google, heading: street.heading } };
          } catch (error) { googleFailed = true; app.log.warn({ event: 'geo_find_failed', kind, source: 'google', reason: reason(error) }, 'A street or photo lookup failed'); }
        }
        try {
          const picture = (token && (kind === 'street' || mapillary) ? await findMapillary(at, token, { pano: false }) : null)
            ?? (kind === 'surprise' && commons ? await findCommons(at) : null);
          if (!picture) return googleFailed ? 'failed' as const : null;
          const clean = withoutMetadata(await downloadStill(picture.still, LIBRARY_LIMITS.image));
          if (!clean || sniffMedia(clean.subarray(0, 64))?.kind !== 'IMAGE') return null;
          const row = await addFile(Readable.from([clean]), kind === 'street' ? 'Street photo' : 'Found photo', editor.personId, `${geoCreditLine(picture.credit)} · ${picture.page}`);
          return { picture: { id: row.id }, credit: picture.credit, ...(picture.street ? { street: picture.street } : {}) };
        } catch (error) {
          if (error instanceof RoomError && error.code === 'STORAGE_FULL') throw error;
          // Only the message, without the token or key its address carries.
          app.log.warn({ event: 'geo_find_failed', kind, reason: reason(error) }, 'A street or photo lookup failed');
          return 'failed' as const;
        }
      };
      // A few at a time, so a long list neither waits for each in turn nor floods the outside services.
      const results: (Awaited<ReturnType<typeof one>>)[] = new Array(input.data.places.length).fill(null); let next = 0;
      await Promise.all(Array.from({ length: 3 }, async () => { while (next < input.data.places.length) { const at = next++; results[at] = await one(input.data.places[at]!.at); } }));
      const failed = results.flatMap((result, index) => result === 'failed' ? [index] : []);
      const found = results.map(result => result === 'failed' ? null : result);
      return { ok: true, data: { mapillary: Boolean(token), google: Boolean(googleKey), found, ...(failed.length ? { failed } : {}) } };
    } catch (error) { return owner.fail(reply, error); }
    finally { if (counted) active--; }
  });

  // A spreadsheet of answers given before the game (Who wrote this?): the browser reads the file and sends it with its answers.
  app.post('/api/host/media/sheet', { bodyLimit: 4 * 1024 * 1024 }, async (request, reply) => {
    let counted = false;
    try {
      const editor = await owner.requirePermission(request, 'media.manage', 'edit');
      const input = SheetUploadSchema.safeParse(request.body); roomAssert(input.success, 'INVALID_COMMAND');
      roomAssert(active < MAX_ACTIVE_UPLOADS && limiter.allow(`library:${editor.personId ?? 'owner'}`, 30), 'RATE_LIMITED'); active++; counted = true;
      const answers = answersWithIds(input.data.entries);
      const row = await addSheet(client, directory, { name: cleanName(input.data.file.name), bytes: Buffer.from(input.data.file.data, 'base64'), answers, personId: editor.personId });
      app.log.info({ event: 'library_media_added', kind: 'SHEET', byteSize: row.byteSize }, 'Media added to the library');
      return { ok: true, data: item(row, answers.length) };
    } catch (error) { return owner.fail(reply, error); }
    finally { if (counted) active--; }
  });

  app.post('/api/host/media/youtube', async (request, reply) => {
    try {
      const editor = await owner.requirePermission(request, 'media.manage', 'edit');
      const input = ImportYouTubeAudioSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      const source = youtubeAudioSource(input.data.url);
      roomAssert(source, 'INVALID_COMMAND');
      const { url, videoId } = source;
      await rejectDuplicateAudio(client, videoId);
      const data = item(await processAudio(editor.personId, () => withMp3({ url }, async path => {
        // Compare converted bytes before copying to the media volume, including for older uploads without a source ID.
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(path)) hash.update(chunk);
        await rejectDuplicateAudio(client, videoId, hash.digest('hex'));
        return addFile(createReadStream(path), cleanName(input.data.name), editor.personId, url, { youtubeVideoId: videoId });
      })));
      return { ok: true, data };
    } catch (error) {
      if (error instanceof AudioAlreadyPresent) return reply.code(409).send({ ok: false, error: { code: error.code, existingName: error.existingName } } satisfies RoomReply<never>);
      return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error);
    }
  });

  app.post('/api/host/media/:id/trim', async (request, reply) => {
    try {
      const editor = await owner.requirePermission(request, 'media.manage', 'edit');
      const id = idParam(request);
      const input = TrimAudioSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      const source = await client.gameMedia.findFirst({ where: { id, removedAt: null } });
      roomAssert(source, 'NOT_FOUND');
      roomAssert(source.kind === 'AUDIO', 'UNSUPPORTED_MEDIA');
      const { start, end, name, fadeIn, fadeOut, quality } = input.data;
      const data = item(await processAudio(editor.personId, () => withMp3({ path: join(directory, LIBRARY_FOLDER, id), start, end, fadeIn, fadeOut, quality },
        path => addFile(createReadStream(path), cleanName(name), editor.personId, source.credit))));
      return { ok: true, data };
    } catch (error) { return owner.fail(reply, error instanceof UploadTooLarge ? new RoomError('FILE_TOO_LARGE') : error); }
  });

  // A new name, the credit shown when it plays (composer and licence; empty removes it), its folder (empty: none) or its tags.
  app.put('/api/host/media/:id', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'media.manage', 'edit'); const id = idParam(request);
      const parsed = UpdateLibraryItemSchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      const changed = await client.gameMedia.updateMany({ where: { id, removedAt: null, kind: { not: 'FONT' } }, data: {
        ...(parsed.data.name !== undefined ? { name: cleanName(parsed.data.name) } : {}), ...(parsed.data.credit !== undefined ? { credit: parsed.data.credit || null } : {}),
        ...(parsed.data.folder !== undefined ? { folder: cleanFolder(parsed.data.folder) || null } : {}),
        ...(parsed.data.tags !== undefined ? { tags: [...new Set(parsed.data.tags.map(tag => tag.toLocaleLowerCase().replace(/\s+/g, ' ')))] } : {}) } });
      roomAssert(changed.count === 1, 'NOT_FOUND');
      return { ok: true, data: item(await client.gameMedia.findUniqueOrThrow({ where: { id }, omit: { answers: true } })) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // Keep files used by drafts, current published games, a running room's cues or the site's settings (join screen,
  // minigame covers). Fonts in saved looks and scene prefabs are also kept.
  const removeItem = (id: string, font: boolean) => client.$transaction(async tx => {
    await lockMediaLibrary(tx);
    const row = await tx.gameMedia.findFirst({ where: { id, removedAt: null, kind: font ? 'FONT' : { not: 'FONT' } } }); roomAssert(row, 'NOT_FOUND');
    const pattern = `%"${id}"%`;
    const [drafts, versions, prefabs, styles, rooms, site] = await Promise.all([
      tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM game_drafts WHERE definition::text LIKE ${pattern}`,
      tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM game_versions v WHERE v.definition::text LIKE ${pattern}
        AND v.number = (SELECT max(w.number) FROM game_versions w WHERE w."gameId" = v."gameId")`,
      font ? tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM scene_prefabs WHERE content::text LIKE ${pattern}` : [],
      font ? tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM theme_styles WHERE theme::text LIKE ${pattern}` : [],
      row.kind === 'AUDIO' ? tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM game_sessions
        WHERE status IN ('LOBBY', 'RUNNING', 'PAUSED') AND (state->'eventCues')::text LIKE ${pattern}` : [],
      // The site's own settings: the join screen's picture and logo, a minigame's cover.
      tx.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM site_settings WHERE value::text LIKE ${pattern}`,
    ]);
    roomAssert([drafts, versions, prefabs, styles, rooms, site].every(rows => Number(rows[0]?.count ?? 0) === 0), 'MEDIA_IN_USE');
    // The file goes first: a row marked removed never points at a file that still exists.
    await removeStored(directory, LIBRARY_FOLDER, id);
    await tx.gameMedia.update({ where: { id }, data: { removedAt: new Date() } });
    app.log.info({ event: 'library_media_removed', kind: row.kind.toLowerCase() }, 'Media removed from the library');
  });
  for (const [path, font] of [['/api/host/media/:id/remove', false], ['/api/host/fonts/:id/remove', true]] as const) {
    app.post(path, async (request, reply) => {
      try {
        const access = await owner.requirePermission(request, 'media.manage', 'edit'); const id = idParam(request);
        const name = (await client.gameMedia.findUnique({ where: { id }, select: { name: true } }))?.name ?? id;
        await removeItem(id, font);
        await recordAction(client, access, font ? 'font.removed' : 'media.removed', name);
        return { ok: true, data: {} };
      } catch (error) { return owner.fail(reply, error); }
    });
  }

  // For the screens and phones of a room, and the editor's previews. The id is a random UUID that a
  // phone only learns once the scene is on; nothing else about the file or its game is exposed.
  const serveAsset = async (request: FastifyRequest, reply: FastifyReply, font: boolean, find: (request: FastifyRequest) => string | Promise<string | null> = idParam) => {
    try {
      roomAssert(allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
      roomAssert(limiter.allow(`media:${request.ip}`, 600), 'RATE_LIMITED');
      const id = await find(request); roomAssert(id, 'NOT_FOUND');
      // Spreadsheets hold people's names and answers: never served here (see the download below).
      const row = await client.gameMedia.findFirst({ where: { id, removedAt: null, kind: font ? 'FONT' : { notIn: ['FONT', 'SHEET'] } }, select: { contentType: true, byteSize: true } }); roomAssert(row, 'NOT_FOUND');
      const path = join(directory, LIBRARY_FOLDER, id);
      const size = await stat(path).then(file => file.size, () => -1); roomAssert(size === row.byteSize, 'NOT_FOUND');
      return sendStored(request, reply, path, size, row.contentType, 'private, max-age=604800, immutable');
    } catch (error) { return owner.fail(reply, error); }
  };
  app.get('/api/media/:id', (request, reply) => serveAsset(request, reply, false));
  // A quiz board's picture, sound or video goes by its round: only the question that is open now, and never the file's own id.
  app.get('/api/rooms/:sessionId/board/:runId/:turn', (request, reply) => serveAsset(request, reply, false, () => boardFile(client, request.params)));
  app.get('/api/fonts/:id', (request, reply) => serveAsset(request, reply, true));
  // Any library file (a spreadsheet, a picture, a video, a song; owner, 15 Dec 2026: to keep a copy on your own device), for
  // the owner and editors only, as a download under its own name. A name without an extension gets its type's.
  app.get('/api/host/media/:id/download', async (request, reply) => {
    try {
      await owner.requireEditor(request);
      const id = idParam(request);
      const row = await client.gameMedia.findFirst({ where: { id, removedAt: null, kind: { not: 'FONT' } }, select: { name: true, contentType: true, byteSize: true } }); roomAssert(row, 'NOT_FOUND');
      const path = join(directory, LIBRARY_FOLDER, id);
      const size = await stat(path).then(file => file.size, () => -1); roomAssert(size === row.byteSize, 'NOT_FOUND');
      const extension = /\.[a-z0-9]{2,5}$/i.test(row.name) ? '' : DOWNLOAD_EXTENSIONS[row.contentType.split(';')[0]!.trim().toLowerCase()] ?? '';
      const named = `${row.name}${extension}`;
      const ascii = named.replace(/[^\x20-\x7e]|["\\]/g, '_');
      return sendStored(request, reply, path, size, row.contentType, 'private, no-store', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(named)}`);
    } catch (error) { return owner.fail(reply, error); }
  });
}

/** The extension a downloaded file gets when its library name has none. */
const DOWNLOAD_EXTENSIONS: Record<string, string> = {
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif', 'image/svg+xml': '.svg',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/aac': '.aac', 'audio/ogg': '.ogg', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav', 'audio/flac': '.flac', 'audio/webm': '.weba',
  'text/csv': '.csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
};
