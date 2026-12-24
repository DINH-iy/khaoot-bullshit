import { GEO_STREET_RADIUS_M, GEO_STREET_WIDER_M, geoDistanceKm, type GeoCredit, type GeoPoint } from '@party/contracts';
import { z } from 'zod';

/**
 * Street view and Surprise me (pages 43 and 45): a real picture near a place, looked up only in the editor (owner,
 * 23 Dec 2026), never during a game. Mapillary first (street photos and 360° panoramas, CC BY-SA, with the owner's
 * token), then Wikimedia Commons (landmark photos) for Surprise me when no street photo is near. Only these hosts are
 * asked, with a short time limit, and a picture is only downloaded from their own image servers.
 */
export interface FoundPicture { street: { id: string; pano: boolean } | null; credit: GeoCredit; still: string; page: string }
type Fetch = typeof fetch;
const TIMEOUT_MS = 6000;
// Wikimedia asks automated clients to name themselves; a generic name, nothing about who runs this server.
const USER_AGENT = 'PartyGameServer/1.0 (self-hosted party game; map rounds)';

const MapillaryReplySchema = z.object({ data: z.array(z.object({
  id: z.string().regex(/^\d{1,24}$/), is_pano: z.boolean().optional(),
  computed_geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }).optional(),
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }).optional(),
  creator: z.object({ username: z.string().max(80).optional() }).optional(),
  thumb_1024_url: z.string().url().optional(),
}).passthrough()) });

/** A box of `meters` around a point, as Mapillary's bbox (west, south, east, north). */
export function boxAround(at: GeoPoint, meters: number): [number, number, number, number] {
  const dLat = meters / 111_320; const dLon = meters / (111_320 * Math.max(0.05, Math.cos(at.lat * Math.PI / 180)));
  return [at.lon - dLon, at.lat - dLat, at.lon + dLon, at.lat + dLat];
}

/** The nearest Mapillary picture within `radius` metres (a panorama when asked), from Mapillary's reply. */
export function pickMapillary(reply: unknown, at: GeoPoint, { pano, radius = GEO_STREET_RADIUS_M }: { pano: boolean; radius?: number }): FoundPicture | null {
  const parsed = MapillaryReplySchema.safeParse(reply); if (!parsed.success) return null;
  const near = parsed.data.data.flatMap(image => {
    const point = image.computed_geometry?.coordinates ?? image.geometry?.coordinates; if (!point || !image.thumb_1024_url) return [];
    const meters = geoDistanceKm(at, { lat: point[1], lon: point[0] }) * 1000;
    return meters <= radius && (!pano || image.is_pano) && allowedStill(image.thumb_1024_url) ? [{ image, meters }] : [];
  }).sort((a, b) => Number(b.image.is_pano === true) - Number(a.image.is_pano === true) || a.meters - b.meters);
  const best = near[0]?.image; if (!best) return null;
  const by = best.creator?.username ? `@${best.creator.username}` : '';
  return { street: { id: best.id, pano: best.is_pano === true }, credit: { source: 'mapillary', by, licence: 'CC BY-SA' }, still: best.thumb_1024_url!, page: `https://www.mapillary.com/app/?pKey=${best.id}` };
}

const CommonsReplySchema = z.object({ query: z.object({ pages: z.array(z.object({
  title: z.string(), index: z.number().optional(),
  imageinfo: z.array(z.object({ thumburl: z.string().url().optional(), mime: z.string().optional(), descriptionurl: z.string().url().optional(),
    extmetadata: z.record(z.string(), z.object({ value: z.unknown() }).passthrough()).optional() }).passthrough()).optional(),
}).passthrough()) }).optional() });
/** Free licences a found photo may have: Creative Commons with attribution (and share-alike), CC0 or the public domain. */
const FREE = /^(CC BY(-SA)? [0-9.]+|CC BY(-SA)?|CC0|Public domain)$/i;
const plain = (html: unknown) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/\s+/g, ' ').trim();

/** The first freely licensed JPEG or PNG of Commons' geosearch reply (nearest first). */
export function pickCommons(reply: unknown): FoundPicture | null {
  const pages = CommonsReplySchema.safeParse(reply).data?.query?.pages ?? [];
  for (const page of [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
    const info = page.imageinfo?.[0]; const meta = info?.extmetadata ?? {};
    const licence = plain(meta['LicenseShortName']?.value);
    if (!info?.thumburl || !/^image\/(jpeg|png)$/.test(info.mime ?? '') || !FREE.test(licence) || !allowedStill(info.thumburl)) continue;
    const by = plain(meta['Artist']?.value).slice(0, 80);
    return { street: null, credit: { source: 'commons', by, licence: licence.slice(0, 40) }, still: info.thumburl, page: info.descriptionurl ?? 'https://commons.wikimedia.org/' };
  }
  return null;
}

/** Pictures are only downloaded from Mapillary's and Wikimedia's own image servers, over https. */
export function allowedStill(address: string): boolean {
  try {
    const url = new URL(address);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password
      && (url.hostname === 'upload.wikimedia.org' || /(^|\.)fbcdn\.net$/.test(url.hostname) || /(^|\.)mapillary\.com$/.test(url.hostname));
  } catch { return false; }
}

async function getJson(fetcher: Fetch, url: URL): Promise<unknown> {
  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'user-agent': USER_AGENT, accept: 'application/json' } });
  if (!response.ok) throw new Error(`lookup ${response.status}`);
  const text = await response.text(); if (text.length > 2_000_000) throw new Error('lookup too large');
  return JSON.parse(text) as unknown;
}

/**
 * The nearest Mapillary picture within 50 m of the place, else within 200 m (a spot tapped in the middle of a block
 * or a park); panoramas only when asked. A service that fails throws, so it is not taken for “no street here”.
 */
export async function findMapillary(at: GeoPoint, token: string, { pano }: { pano: boolean }, fetcher: Fetch = fetch): Promise<FoundPicture | null> {
  for (const radius of [GEO_STREET_RADIUS_M, GEO_STREET_WIDER_M]) {
    const url = new URL('https://graph.mapillary.com/images');
    url.searchParams.set('access_token', token);
    url.searchParams.set('fields', 'id,is_pano,computed_geometry,geometry,creator,thumb_1024_url');
    url.searchParams.set('bbox', boxAround(at, radius).map(value => value.toFixed(6)).join(','));
    url.searchParams.set('limit', '100');
    if (pano) url.searchParams.set('is_pano', 'true');
    const found = pickMapillary(await getJson(fetcher, url), at, { pano, radius });
    if (found) return found;
  }
  return null;
}

/** Commons' freely licensed photos taken within `meters` of the place. */
export async function findCommons(at: GeoPoint, meters = 500, fetcher: Fetch = fetch): Promise<FoundPicture | null> {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  for (const [key, value] of Object.entries({ action: 'query', format: 'json', formatversion: '2', generator: 'geosearch', ggscoord: `${at.lat.toFixed(6)}|${at.lon.toFixed(6)}`,
    ggsradius: String(meters), ggsnamespace: '6', ggslimit: '20', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName' })) url.searchParams.set(key, value);
  return pickCommons(await getJson(fetcher, url));
}

/** The picture's bytes (at most `max`), from an allowed image server. */
export async function downloadStill(address: string, max: number, fetcher: Fetch = fetch): Promise<Buffer> {
  if (!allowedStill(address)) throw new Error('not an image server');
  const response = await fetcher(address, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS * 2), headers: { 'user-agent': USER_AGENT } });
  if (!response.ok || !response.body) throw new Error(`still ${response.status}`);
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of response.body as AsyncIterable<Uint8Array>) { size += chunk.length; if (size > max) throw new Error('still too large'); chunks.push(Buffer.from(chunk)); }
  return Buffer.concat(chunks);
}
