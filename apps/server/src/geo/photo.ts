import { countryAtPoint, decodeCountries, geoDistanceKm, type CountryTopology, type GeoPoint, type PackPlace } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { packFile } from './packs.js';

/**
 * Players' photos (page 43): the place comes from the photo's own location. A JPEG's EXIF data is read for its GPS
 * position, then every metadata segment (EXIF with the location and the camera, XMP, comments) is cut out before the
 * file is stored, so the stored photo says nothing about where or with what it was taken. Only the answer pin is kept,
 * in the game, which only the host and the editor see before the reveal.
 */

const isJpeg = (bytes: Buffer) => bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8;

/** The segments of a JPEG up to its image data: [marker, start, end] (end exclusive, including the 4 header bytes). */
function segments(bytes: Buffer): { marker: number; start: number; end: number }[] | null {
  if (!isJpeg(bytes)) return null;
  const found: { marker: number; start: number; end: number }[] = [];
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    if (marker === 0xff) { at++; continue; } // fill byte
    if (marker === 0xda || marker === 0xd9) break; // start of scan: the image itself follows
    if (marker >= 0xd0 && marker <= 0xd7) { at += 2; continue; }
    const length = bytes.readUInt16BE(at + 2);
    if (length < 2 || at + 2 + length > bytes.length) return null;
    found.push({ marker, start: at, end: at + 2 + length });
    at += 2 + length;
  }
  return found;
}

/** The GPS position in a JPEG's EXIF data, or null (no EXIF, no GPS, not a JPEG). */
export function photoLocation(bytes: Buffer): GeoPoint | null {
  const exif = segments(bytes)?.find(segment => segment.marker === 0xe1 && bytes.toString('latin1', segment.start + 4, segment.start + 10) === 'Exif\0\0');
  if (!exif) return null;
  const tiff = exif.start + 10; const end = exif.end;
  if (tiff + 8 > end) return null;
  const little = bytes.toString('latin1', tiff, tiff + 2) === 'II';
  const u16 = (offset: number) => offset + 2 <= end ? (little ? bytes.readUInt16LE(offset) : bytes.readUInt16BE(offset)) : -1;
  const u32 = (offset: number) => offset + 4 <= end ? (little ? bytes.readUInt32LE(offset) : bytes.readUInt32BE(offset)) : -1;
  /** The entries of the directory at `offset` (from the TIFF start): tag → [type, count, value offset]. */
  const directory = (offset: number) => {
    const entries = new Map<number, { type: number; count: number; at: number }>();
    const count = u16(tiff + offset); if (count < 0 || count > 500) return entries;
    for (let index = 0; index < count; index++) {
      const entry = tiff + offset + 2 + index * 12;
      if (entry + 12 > end) break;
      entries.set(u16(entry), { type: u16(entry + 2), count: u32(entry + 4), at: entry + 8 });
    }
    return entries;
  };
  const first = u32(tiff + 4); if (first < 0) return null;
  const gpsPointer = directory(first).get(0x8825); if (!gpsPointer) return null;
  const gps = directory(u32(gpsPointer.at));
  const text = (tag: number) => { const entry = gps.get(tag); return entry ? String.fromCharCode(bytes[entry.at] ?? 0) : ''; };
  const degrees = (tag: number) => {
    const entry = gps.get(tag); if (!entry || entry.type !== 5 || entry.count !== 3) return null;
    const values = tiff + u32(entry.at); if (values + 24 > end) return null;
    const part = (index: number) => { const denominator = u32(values + index * 8 + 4); return denominator > 0 ? u32(values + index * 8) / denominator : NaN; };
    const value = part(0) + part(1) / 60 + part(2) / 3600;
    return Number.isFinite(value) ? value : null;
  };
  const lat = degrees(0x0002); const lon = degrees(0x0004);
  if (lat === null || lon === null || lat > 90 || lon > 180) return null;
  const point = { lat: text(0x0001) === 'S' ? -lat : lat, lon: text(0x0003) === 'W' ? -lon : lon };
  // A camera without a fix writes 0, 0: that is no location.
  return point.lat === 0 && point.lon === 0 ? null : point;
}

/**
 * The photo without its metadata, or null when it cannot be cleaned (then it is not stored: fail closed).
 * JPEG: every APP segment but JFIF (APP0), the colour profile (APP2 ICC) and Adobe's colour note (APP14), and every
 * comment. PNG: every text, EXIF and time chunk. Other kinds (WebP, GIF, HEIC…) are refused: they can carry a location too.
 */
export function withoutMetadata(bytes: Buffer): Buffer | null {
  if (isPng(bytes)) return pngWithoutMetadata(bytes);
  const found = segments(bytes); if (!found) return null;
  const keep = (segment: { marker: number; start: number }) => {
    if (segment.marker === 0xfe) return false; // comment
    if (segment.marker < 0xe0 || segment.marker > 0xef) return true; // tables, frame header…
    if (segment.marker === 0xe0) return bytes.toString('latin1', segment.start + 4, segment.start + 9) === 'JFIF\0';
    if (segment.marker === 0xe2) return bytes.toString('latin1', segment.start + 4, segment.start + 15) === 'ICC_PROFILE';
    return segment.marker === 0xee;
  };
  const parts = [bytes.subarray(0, 2)];
  for (const segment of found) if (keep(segment)) parts.push(bytes.subarray(segment.start, segment.end));
  parts.push(bytes.subarray(found.at(-1)?.end ?? 2));
  return Buffer.concat(parts);
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const isPng = (bytes: Buffer) => bytes.length > 8 && bytes.subarray(0, 8).equals(PNG);
const PNG_DROPPED = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
function pngWithoutMetadata(bytes: Buffer): Buffer | null {
  const parts = [bytes.subarray(0, 8)];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(at); const type = bytes.toString('latin1', at + 4, at + 8);
    const end = at + 12 + length; if (end > bytes.length) return null;
    if (!PNG_DROPPED.has(type)) parts.push(bytes.subarray(at, end));
    at = end;
    if (type === 'IEND') return Buffer.concat(parts);
  }
  return null;
}

const shapes = decodeCountries((topology as unknown as { hi: CountryTopology }).hi);
/** Where a photo was taken, in our own words: the country under it and the nearest town (within 30 km) from World cities. */
export function photoPlace(at: GeoPoint): { country: string | null; town: PackPlace | null } {
  const country = countryAtPoint(shapes, at);
  let town: PackPlace | null = null; let best = 30;
  for (const place of packFile('world-cities').places) {
    if (Math.abs(place.at[0] - at.lat) > 0.5) continue;
    const km = geoDistanceKm(at, { lat: place.at[0], lon: place.at[1] });
    if (km < best) { best = km; town = place; }
  }
  return { country, town };
}
