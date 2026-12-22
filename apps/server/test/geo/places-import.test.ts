import { GeoOutlineSchema, MAX_OUTLINE_POINTS, outlineContains, type GeoOutline } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { collectNames, placeRow, type Names } from '../../src/geo/import/divisions.js';
import { simplifyOutline } from '../../src/geo/import/simplify.js';
import { placeKey } from '../../src/geo/places.js';

/** A wobbly circle of `points` points: many more than a game may save. */
const circle = (lat: number, lon: number, radius: number, points: number): [number, number][] => {
  const ring = Array.from({ length: points }, (_, index) => { const a = 2 * Math.PI * index / points; const r = radius * (1 + 0.02 * Math.sin(a * 40));
    return [lon + r * Math.cos(a), lat + r * Math.sin(a)] as [number, number]; });
  return [...ring, ring[0]!];
};
const total = (outline: GeoOutline) => (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates).flat(2).length;
const feature = (properties: Record<string, unknown>, coordinates = [circle(52.37, 4.9, 0.1, 50)]) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates } });

describe('importing places for Where in the world?', () => {
  it('simplifies an outline to fit a game and keeps its shape', () => {
    const big: GeoOutline = { type: 'Polygon', coordinates: [circle(-10, 50, 5, 20_000)] };
    const small = simplifyOutline(big)!;
    expect(total(small)).toBeLessThanOrEqual(MAX_OUTLINE_POINTS);
    expect(GeoOutlineSchema.safeParse(small).success).toBe(true);
    expect(outlineContains(small, { lat: -10, lon: 50 })).toBe(true);
    expect(outlineContains(small, { lat: -10, lon: 56 })).toBe(false);
  });

  it('drops the smallest islands first when many islands do not fit', () => {
    const islands = Array.from({ length: 300 }, (_, index) => [circle(index * 0.3 - 40, 120, index === 0 ? 3 : 0.05, 60)]);
    const small = simplifyOutline({ type: 'MultiPolygon', coordinates: islands }, 600)!;
    expect(total(small)).toBeLessThanOrEqual(600);
    expect(outlineContains(small, { lat: -40, lon: 120 })).toBe(true); // the big island stays
  });

  it('turns divisions into countries, regions, cities and spots with their country’s name', () => {
    const names: Names = { countries: new Map(), regions: new Map() };
    const nl = feature({ id: 'nl', subtype: 'country', country: 'NL', names: { primary: 'Netherlands' } }, [circle(52, 5, 1.5, 200)]);
    const nh = feature({ id: 'nh', subtype: 'region', country: 'NL', region: 'NL-NH', names: { primary: 'Noord-Holland' } }, [circle(52.5, 4.8, 0.4, 100)]);
    const ams = feature({ division_id: 'ams', subtype: 'locality', country: 'NL', region: 'NL-NH', names: { primary: 'Amsterdam' }, population: 921_000 });
    const dam = feature({ id: 'dam', subtype: 'neighborhood', country: 'NL', region: 'NL-NH', names: { primary: 'Dam' } }, [circle(52.373, 4.893, 0.002, 12)]);
    for (const item of [nl, nh, ams, dam]) collectNames(item, names);
    expect(placeRow(nl, names)).toMatchObject({ kind: 'country', name: 'Netherlands', country: '', countryCode: 'NL' });
    expect(placeRow(nh, names)).toMatchObject({ kind: 'region', country: 'Netherlands' });
    const city = placeRow(ams, names)!;
    expect(city).toMatchObject({ id: 'ams', kind: 'city', country: 'Netherlands', region: 'Noord-Holland', searchKey: 'amsterdam', rank: 921_000n });
    expect(city.lat).toBeCloseTo(52.37, 1);
    expect(placeRow(dam, names)).toMatchObject({ kind: 'spot' });
    expect(placeRow(feature({ id: 'x', subtype: 'ocean', names: { primary: 'Sea' } }), names)).toBeNull();
  });

  it('boxes a place across the date line from its west edge past 180', () => {
    const fiji = feature({ id: 'fj', subtype: 'country', country: 'FJ', names: { primary: 'Fiji' } }, [[[177, -18], [180, -18], [180, -16], [177, -16], [177, -18]]]);
    const east = { type: 'Feature', properties: fiji.properties, geometry: { type: 'MultiPolygon', coordinates: [fiji.geometry.coordinates, [[[-180, -17], [-179, -17], [-179, -16], [-180, -16], [-180, -17]]]] } };
    const row = placeRow(east, { countries: new Map(), regions: new Map() })!;
    expect(row.west).toBe(177);
    expect(row.east).toBe(-179);
  });

  it('searches names without accents or case', () => {
    expect(placeKey('São Paulo')).toBe('sao paulo');
    expect(placeKey('  Noord-Holland ')).toBe('noord holland');
    expect(placeKey('Zürich')).toBe('zurich');
  });
});
