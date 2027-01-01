import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AssetKind } from '../generated/prisma/client.js';
import { MAX_DRAWING_BYTES, TEAM_SOUND_MAX_BYTES } from '@party/contracts';

export interface MediaType { kind: AssetKind; contentType: string }
// Per-kind size limits. Nothing is transcoded: the Pi stores and serves the
// verified original, so limits are what keeps memory, disk and mobile data bounded.
export const MEDIA_LIMITS: Record<AssetKind, number> = { IMAGE: 8 * 1024 * 1024, GIF: 12 * 1024 * 1024, VIDEO: 40 * 1024 * 1024, DRAWING: MAX_DRAWING_BYTES, AUDIO: TEAM_SOUND_MAX_BYTES };
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(MEDIA_LIMITS));
export const SESSION_MEDIA_BYTES = 1024 * 1024 * 1024;
export const UPLOAD_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
export const defaultMediaDirectory = fileURLToPath(new URL('../../../../.local/media/', import.meta.url));

/**
 * Identifies a file by its leading bytes. The declared content type and file
 * name are never trusted. SVG, HTML, HEIC/AVIF and everything else is refused.
 */
export function sniffMedia(head: Uint8Array): MediaType | null {
  const ascii = (start: number, length: number) => String.fromCharCode(...head.subarray(start, start + length));
  const starts = (...bytes: number[]) => bytes.every((byte, index) => head[index] === byte);
  if (head.length < 12) return null;
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { kind: 'IMAGE', contentType: 'image/png' };
  if (starts(0xff, 0xd8, 0xff)) return { kind: 'IMAGE', contentType: 'image/jpeg' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return { kind: 'IMAGE', contentType: 'image/webp' };
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return { kind: 'GIF', contentType: 'image/gif' };
  if (starts(0x1a, 0x45, 0xdf, 0xa3)) return { kind: 'VIDEO', contentType: 'video/webm' };
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (brand === 'qt  ') return { kind: 'VIDEO', contentType: 'video/quicktime' };
    // ISO media brands used by phone and browser video. Still-image brands (heic, avif, mif1…) are refused.
    if (['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'MSNV', '3gp4', '3gp5', 'dash', 'mmp4'].includes(brand)) return { kind: 'VIDEO', contentType: 'video/mp4' };
  }
  return null;
}

export class UploadTooLarge extends Error {}
export const assetPath = (directory: string, sessionId: string, assetId: string) => join(directory, sessionId, assetId);

/**
 * Streams an upload to disk without holding it in memory, stopping at the byte
 * limit, then identifies it from the stored bytes. Returns null (and leaves no
 * file) when it is not supported media or exceeds its kind's limit.
 */
/** What an upload may be: how it is recognised and how large each kind may get. Players' uploads by default. */
export interface UploadRules<T extends { kind: string; contentType: string }> { sniff: (head: Uint8Array, byteSize: number) => T | null; limit: (type: T) => number; max: number }
const PLAYER_UPLOADS: UploadRules<MediaType> = { sniff: sniffMedia, limit: type => MEDIA_LIMITS[type.kind], max: MAX_UPLOAD_BYTES };
export async function storeUpload(source: Readable, directory: string, sessionId: string, assetId: string): Promise<(MediaType & { byteSize: number; sha256: string }) | null>;
export async function storeUpload<T extends { kind: string; contentType: string }>(source: Readable, directory: string, sessionId: string, assetId: string, rules: UploadRules<T>): Promise<(T & { byteSize: number; sha256: string }) | null>;
// The rules are only used inside, where any kind type will do.
export async function storeUpload(source: Readable, directory: string, sessionId: string, assetId: string, rules: UploadRules<{ kind: string; contentType: string }> = PLAYER_UPLOADS as unknown as UploadRules<{ kind: string; contentType: string }>) {
  const folder = join(directory, sessionId); const target = join(folder, assetId); const partial = `${target}.part`;
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const hash = createHash('sha256'); let byteSize = 0;
  const meter = new Transform({ transform(chunk: Buffer, _encoding, done) {
    byteSize += chunk.length;
    if (byteSize > rules.max) { done(new UploadTooLarge()); return; }
    hash.update(chunk); done(null, chunk);
  } });
  try {
    await pipeline(source, meter, createWriteStream(partial, { mode: 0o600, flags: 'wx' }));
    const file = await open(partial, 'r');
    const head = Buffer.alloc(48);
    const { bytesRead } = await file.read(head).finally(() => file.close());
    const type = byteSize >= 12 ? rules.sniff(head.subarray(0, bytesRead), byteSize) : null;
    if (!type) { await rm(partial, { force: true }); return null; }
    if (byteSize > rules.limit(type)) throw new UploadTooLarge();
    await rename(partial, target);
    return { ...type, byteSize, sha256: hash.digest('hex') };
  } catch (error) { await rm(partial, { force: true }); throw error; }
}
export const removeStored = (directory: string, sessionId: string, assetId: string) =>
  Promise.all([rm(assetPath(directory, sessionId, assetId), { force: true }), rm(smallPath(directory, sessionId, assetId), { force: true })]).then(() => undefined);
/**
 * A photo's small copy (at most SMALL_PICTURE_SIDE on its longest side), made by the phone that sent it, beside the photo:
 * vote tiles load it instead of the full photo (owner, 1 Jan 2027: a vote on 40 photos moved about 110 MB through the
 * home internet connection). A JPEG only; a photo without one is shown in full.
 */
export const smallPath = (directory: string, sessionId: string, assetId: string) => `${assetPath(directory, sessionId, assetId)}.small`;
export const SMALL_PICTURE_SIDE = 480; export const MAX_SMALL_PICTURE_BYTES = 96 * 1024;
export const SMALL_PICTURE_RULES: UploadRules<{ kind: 'IMAGE'; contentType: 'image/jpeg' }> = {
  sniff: head => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff ? { kind: 'IMAGE', contentType: 'image/jpeg' } : null,
  limit: () => MAX_SMALL_PICTURE_BYTES, max: MAX_SMALL_PICTURE_BYTES,
};

/** Writes server-made bytes (a validated drawing, a cleaned picture) to the store, the same way as uploads. */
export async function storeBytes(bytes: Buffer, directory: string, sessionId: string, assetId: string): Promise<{ byteSize: number; sha256: string }> {
  const folder = join(directory, sessionId); const target = join(folder, assetId); const partial = `${target}.part`;
  await mkdir(folder, { recursive: true, mode: 0o700 });
  try {
    const file = await open(partial, 'wx', 0o600); try { await file.writeFile(bytes); } finally { await file.close(); }
    await rename(partial, target);
    return { byteSize: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  } catch (error) { await rm(partial, { force: true }); throw error; }
}

export const MAX_PICTURE_BYTES = 512 * 1024; export const MAX_PICTURE_SIDE = 512;
/**
 * A player's photo, as made by the phone (cropped and re-drawn on a canvas,
 * which already drops the camera's metadata). Accepted only as a PNG of at
 * most 512 × 512, and rebuilt from its image chunks alone, so no text, location
 * or other metadata chunk survives even from a modified phone.
 * Returns null when it is not such a PNG.
 */
export function cleanPicture(bytes: Buffer): Buffer | null {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length < 33 || bytes.length > MAX_PICTURE_BYTES || !bytes.subarray(0, 8).equals(signature)) return null;
  const kept: Buffer[] = [signature]; let offset = 8; let header = false; let end = false; let data = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset); const type = bytes.toString('latin1', offset + 4, offset + 8);
    if (offset + 12 + length > bytes.length) return null;
    const chunk = bytes.subarray(offset, offset + 12 + length);
    if (type === 'IHDR') {
      if (header || length !== 13) return null;
      const width = bytes.readUInt32BE(offset + 8); const height = bytes.readUInt32BE(offset + 12);
      if (width < 16 || height < 16 || width > MAX_PICTURE_SIDE || height > MAX_PICTURE_SIDE) return null;
      header = true;
    }
    // Only what the image needs: header, palette, transparency, pixels, end.
    if (['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(type)) { if (!header) return null; kept.push(chunk); }
    if (type === 'IDAT') data = true;
    offset += 12 + length;
    if (type === 'IEND') { end = true; break; }
  }
  return header && data && end ? Buffer.concat(kept) : null;
}

/**
 * Sends a stored file with byte-range support (videos and songs seek, and Safari needs ranges to play at all).
 * Stored bytes are served as inert media: the verified type, no sniffing, no script or navigation.
 */
export function sendStored(request: FastifyRequest, reply: FastifyReply, path: string, size: number, contentType: string, cache: string, disposition = 'inline') {
  let start = 0; let end = size - 1; let partial = false;
  const range = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(request.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    partial = true;
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(Number(range[2]), size - 1); }
    else start = Math.max(0, size - Number(range[2]));
    if (start > end) return reply.code(416).header('content-range', `bytes */${size}`).send();
  }
  reply.code(partial ? 206 : 200).headers({ 'content-type': contentType, 'content-length': end - start + 1, 'accept-ranges': 'bytes', 'content-disposition': disposition,
    'content-security-policy': "sandbox; default-src 'none'", 'x-content-type-options': 'nosniff', 'cache-control': cache, ...(partial ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) });
  return reply.send(createReadStream(path, { start, end }));
}
