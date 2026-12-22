import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectNames, placeRow, type Names } from '../../../src/geo/import/divisions.js';
import { countryAt, findPlace, searchPlaces } from '../../../src/geo/places.js';
import { db, prisma } from '../game-fixture.js';

const square = (south: number, west: number, north: number, east: number): [number, number][][] => [[[west, south], [east, south], [east, north], [west, north], [west, south]]];
const feature = (properties: Record<string, unknown>, coordinates: [number, number][][]) => ({ type: 'Feature', properties: { id: `test-${properties['key']}`, ...properties }, geometry: { type: 'Polygon', coordinates } });
const features = [
  feature({ key: 'nl', subtype: 'country', country: 'NL', names: { primary: 'Netherlands' } }, square(50.8, 3.3, 53.6, 7.2)),
  feature({ key: 'ams', subtype: 'locality', country: 'NL', names: { primary: 'Amsterdam' }, population: 921_000 }, square(52.28, 4.73, 52.43, 5.08)),
  feature({ key: 'ams-ny', subtype: 'locality', country: 'US', names: { primary: 'Amsterdam' }, population: 18_000 }, square(42.9, -74.24, 42.97, -74.15)),
  feature({ key: 'nh', subtype: 'region', country: 'NL', region: 'NL-NH', names: { primary: 'Noord-Holland' } }, square(52.2, 4.5, 53.2, 5.3)),
  feature({ key: 'amstel', subtype: 'locality', country: 'NL', names: { primary: 'Amstelveen' }, population: 92_000 }, square(52.27, 4.82, 52.32, 4.9)),
];

beforeAll(async () => {
  await prisma.geoPlace.deleteMany({ where: { id: { startsWith: 'test-' } } });
  const names: Names = { countries: new Map(), regions: new Map() };
  for (const item of features) collectNames(item, names);
  await prisma.geoPlace.createMany({ data: features.map(item => { const row = placeRow(item, names)!; return { ...row, outline: row.outline as object }; }) });
});
afterAll(async () => { await prisma.geoPlace.deleteMany({ where: { id: { startsWith: 'test-' } } }); await db.close(); });

describe('Where in the world? places', () => {
  it('finds places by the start of their name, the biggest first, without asking anyone outside', async () => {
    const found = await searchPlaces(prisma, 'amst');
    expect(found.map(place => place.id).filter(id => id.startsWith('test-'))).toEqual(['test-ams', 'test-amstel', 'test-ams-ny']);
    expect(found[0]).toMatchObject({ kind: 'city', name: 'Amsterdam', country: 'Netherlands' });
    // An exact name before a longer one, whatever their size.
    expect((await searchPlaces(prisma, 'Amstelveen'))[0]?.id).toBe('test-amstel');
    expect(await searchPlaces(prisma, 'a')).toEqual([]);
    expect((await searchPlaces(prisma, '%')).length).toBe(0);
  });

  it('gives a picked place with its outline', async () => {
    const place = await findPlace(prisma, 'test-nh');
    expect(place).toMatchObject({ kind: 'region', name: 'Noord-Holland', outline: { type: 'Polygon' } });
    expect(await findPlace(prisma, 'test-none')).toBeNull();
  });

  it('names the country under a pin, and none at sea', async () => {
    expect(await countryAt(prisma, { lat: 52.37, lon: 4.89 })).toBe('Netherlands');
    expect(await countryAt(prisma, { lat: 54.5, lon: 3 })).toBeNull();
  });
});
