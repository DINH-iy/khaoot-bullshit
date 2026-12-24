import { GEO_STREET_RADIUS_M, GEO_STREET_WIDER_M, geoBearing, type GeoPoint, type GoogleStreet } from '@party/contracts';
import { z } from 'zod';

/**
 * Google Street View, Static API only (owner, 24 Dec 2026). The editor asks Google's metadata (free, no picture) for a
 * panorama near each place; a game's screens then get that panorama's four pictures from our server, which fetches
 * them from Google as they are asked for and keeps none (Google's terms). The key never leaves the server, and neither
 * does the panorama's id: a player could look the place up with either.
 */
type Fetch = typeof fetch;
const TIMEOUT_MS = 6000;
/** Google's largest free picture; phones show it covering the screen. */
const SIZE = '640x640';
export const GOOGLE_STILL_MAX = 2 * 1024 * 1024;

const MetadataSchema = z.object({ status: z.string(), pano_id: z.string().optional(), copyright: z.string().optional(),
  location: z.object({ lat: z.number(), lng: z.number() }).optional() });

/** The panorama nearest the place within 50 m, else within 200 m, outdoors only; null with none. A failing Google throws. */
export async function findGoogleStreet(at: GeoPoint, key: string, fetcher: Fetch = fetch): Promise<Omit<GoogleStreet, 'credit'> & { by: string } | null> {
  for (const radius of [GEO_STREET_RADIUS_M, GEO_STREET_WIDER_M]) {
    const url = new URL('https://maps.googleapis.com/maps/api/streetview/metadata');
    for (const [name, value] of Object.entries({ location: `${at.lat.toFixed(6)},${at.lon.toFixed(6)}`, radius: String(radius), source: 'outdoor', key })) url.searchParams.set(name, value);
    const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`google metadata ${response.status}`);
    const reply = MetadataSchema.parse(await response.json());
    if (reply.status === 'ZERO_RESULTS' || reply.status === 'NOT_FOUND') continue;
    if (reply.status !== 'OK' || !reply.pano_id || !/^[A-Za-z0-9_-]{8,128}$/.test(reply.pano_id)) throw new Error(`google metadata ${reply.status}`);
    // Face the place from where the panorama was taken (straight ahead when it is right there).
    const from = reply.location ? { lat: reply.location.lat, lon: reply.location.lng } : at;
    const heading = Math.round(geoBearing(from, at)) % 360;
    return { google: reply.pano_id, heading, by: (reply.copyright ?? '').replace(/^©\s*/, '© ').slice(0, 80) };
  }
  return null;
}

/** One of a panorama's four pictures (0: facing the place, then a quarter turn right each), as Google sends it. */
export async function googleStill(street: Pick<GoogleStreet, 'google' | 'heading'>, view: number, key: string, fetcher: Fetch = fetch): Promise<{ bytes: Buffer; type: string }> {
  const url = new URL('https://maps.googleapis.com/maps/api/streetview');
  const heading = Math.round(street.heading + view * 90) % 360;
  for (const [name, value] of Object.entries({ size: SIZE, pano: street.google, heading: String(heading), fov: '90', pitch: '0', source: 'outdoor', return_error_code: 'true', key })) url.searchParams.set(name, value);
  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS * 2) });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !response.body || !/^image\/(jpeg|png)$/.test(type)) throw new Error(`google still ${response.status}`);
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of response.body as AsyncIterable<Uint8Array>) { size += chunk.length; if (size > GOOGLE_STILL_MAX) throw new Error('google still too large'); chunks.push(Buffer.from(chunk)); }
  return { bytes: Buffer.concat(chunks), type };
}
