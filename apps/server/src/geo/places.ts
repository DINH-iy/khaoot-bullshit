import { GeoOutlineSchema, type GeoPlace, type GeoPlaceHit, type GeoPlaceKind } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * Where in the world?'s places: countries, regions, cities and districts in our own database (imported from Overture
 * Maps divisions by `npm run geo:import`). The editor searches them as you type. (The country under a phone's pin
 * comes from the app's own shapes, on the phone.) Nothing here calls an outside service (the public Nominatim server forbids search-as-you-type).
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
