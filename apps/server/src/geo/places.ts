import { GeoOutlineSchema, outlineContains, type GeoPlace, type GeoPlaceHit, type GeoPlaceKind, type GeoPoint } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * Where in the world?'s places: countries, regions, cities and districts in our own database (imported from Overture
 * Maps divisions by `npm run geo:import`). The editor searches them as you type; phones ask which country a pin is in.
 * Nothing here calls an outside service (the public Nominatim server forbids search-as-you-type).
 */

/** A name as the search compares it: lower case, without accents or punctuation, single spaces. */
export function placeKey(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 200);
}

const HIT = { id: true, kind: true, name: true, country: true, region: true, lat: true, lon: true, areaKm2: true, searchKey: true } as const;
type Row = { id: string; kind: string; name: string; country: string; region: string; lat: number; lon: number; areaKm2: number | null };
const hit = (row: Row): GeoPlaceHit => ({ id: row.id, kind: row.kind as GeoPlaceKind, name: row.name, country: row.country, region: row.region, at: { lat: row.lat, lon: row.lon }, areaKm2: row.areaKm2 });

/** Places whose name starts with the words typed: an exact name first, then the biggest (population, then area). */
export async function searchPlaces(client: PrismaClient, query: string, limit = 8): Promise<GeoPlaceHit[]> {
  const key = placeKey(query);
  if (key.length < 2) return [];
  const rows = await client.geoPlace.findMany({ where: { searchKey: { startsWith: key } }, orderBy: [{ rank: 'desc' }, { id: 'asc' }], take: 40, select: HIT });
  return rows.map((row, index) => ({ row, index })).sort((a, b) => Number(b.row.searchKey === key) - Number(a.row.searchKey === key) || a.index - b.index)
    .slice(0, limit).map(({ row }) => hit(row));
}

/** One place with its outline, when it is picked. */
export async function findPlace(client: PrismaClient, id: string): Promise<GeoPlace | null> {
  const row = await client.geoPlace.findUnique({ where: { id }, select: { ...HIT, outline: true } });
  if (!row) return null;
  return { ...hit(row), outline: GeoOutlineSchema.safeParse(row.outline).data ?? null };
}

/** The country a point is in (its box first, then its outline), or null at sea. */
export async function countryAt(client: PrismaClient, point: GeoPoint): Promise<string | null> {
  const rows = await client.geoPlace.findMany({
    where: { kind: 'country', south: { lte: point.lat }, north: { gte: point.lat },
      // A box across the date line has west > east.
      OR: [{ west: { lte: point.lon }, east: { gte: point.lon } }, { west: { gt: client.geoPlace.fields.east }, OR: [{ west: { lte: point.lon } }, { east: { gte: point.lon } }] }] },
    orderBy: { areaKm2: 'asc' }, take: 12, select: { name: true, outline: true },
  });
  for (const row of rows) {
    const outline = GeoOutlineSchema.safeParse(row.outline).data;
    if (outline && outlineContains(outline, point)) return row.name;
  }
  return null;
}
