import { describe, expect, it } from 'vitest';
import { compassWord, countryInfo, countryShare, countrySteps, geoAlong, geoBearing, geoDistanceKm, geoNumberShare, hotShare, hotWord, paintShare, paintShares, shapePath, shapeTurn, tapsToFind, outlineContains, type GeoOutline } from '../../src/index.js';

// The other map games (page 44): the rules every screen and the server read.
const square = (lat: number, lon: number, half: number): GeoOutline => ({ type: 'Polygon', coordinates: [[[lon - half, lat - half], [lon + half, lat - half], [lon + half, lat + half], [lon - half, lat + half], [lon - half, lat - half]]] });

describe('whose flag / whose shape: steps through land borders', () => {
  it('counts borders between countries on our map', () => {
    expect(countrySteps('DEU', 'DEU')).toBe(0);
    expect(countrySteps('DEU', 'NLD')).toBe(1);
    expect(countrySteps('NLD', 'POL')).toBe(2);
    // No land route: an island is never “next door”.
    expect(countrySteps('ISL', 'DEU')).toBeNull();
    expect(countryInfo('DEU')?.neighbours).toContain('LUX');
  });
  it('pays right 1, a neighbour the rule, then less, and nothing far off', () => {
    expect(countryShare(0, 700)).toBe(1);
    expect(countryShare(1, 700)).toBeCloseTo(0.7);
    expect(countryShare(2, 700)).toBeCloseTo(0.5);
    expect(countryShare(3, 700)).toBeCloseTo(0.3);
    expect(countryShare(5, 700)).toBe(0);
    expect(countryShare(null, 700)).toBe(0);
    expect(countryShare(1, 0)).toBe(0);
  });
});

describe('hot & cold', () => {
  it('says hot within the distance, warm or cold first, then warmer or colder', () => {
    expect(hotWord(100, null, 300)).toBe('hot');
    expect(hotWord(2000, null, 300)).toBe('warm');
    expect(hotWord(6000, null, 300)).toBe('cold');
    expect(hotWord(1000, 2000, 300)).toBe('warmer');
    expect(hotWord(3000, 2000, 300)).toBe('colder');
  });
  it('counts the taps to the first one within the distance; fewer taps pay more, at least a tenth', () => {
    const km = (a: { lat: number }, b: { lat: number }) => Math.abs(a.lat - b.lat) * 111;
    const probes = [{ lat: 0, lon: 0 }, { lat: 10, lon: 0 }, { lat: 19, lon: 0 }];
    expect(tapsToFind(probes, { lat: 20, lon: 0 }, 300, km)).toBe(3);
    expect(tapsToFind(probes.slice(0, 2), { lat: 20, lon: 0 }, 300, km)).toBeNull();
    expect(hotShare(1)).toBe(1);
    expect(hotShare(3)).toBeCloseTo(0.8);
    expect(hotShare(30)).toBe(0.1);
    expect(hotShare(null)).toBe(0);
  });
});

/** The plain way to measure a painting, on the same grid. */
function cellByCell(outline: GeoOutline, dots: [number, number, number][]) {
  let west = 180, east = -180, south = 90, north = -90;
  for (const [edge] of outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates) for (const [lon, lat] of edge!) { west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat); }
  for (const [lat, lon, km] of dots) { const dLat = km / 110.57; const dLon = km / (111.32 * Math.max(0.05, Math.cos(lat * Math.PI / 180)));
    west = Math.min(west, lon - dLon); east = Math.max(east, lon + dLon); south = Math.max(-90, Math.min(south, lat - dLat)); north = Math.min(90, Math.max(north, lat + dLat)); }
  const cell = Math.max(east - west, north - south) / 110; let area = 0, covered = 0, outside = 0;
  for (let row = 0; row < Math.ceil((north - south) / cell); row++) for (let column = 0; column < Math.ceil((east - west) / cell); column++) {
    const lat = south + (row + 0.5) * cell; const lon = west + (column + 0.5) * cell; const weight = Math.cos(lat * Math.PI / 180);
    const painted = dots.some(([dotLat, dotLon, km]) => Math.hypot((lon - dotLon) * 111.32 * weight, (lat - dotLat) * 110.57) <= km);
    if (outlineContains(outline, { lat, lon })) { area += weight; if (painted) covered += weight; } else if (painted) outside += weight;
  }
  return { share: covered / area, outside: outside / area };
}
describe('paint it', () => {
  it('measures the share covered and the share painted outside', () => {
    const area = square(10, 10, 2);
    expect(paintShares(area, []).share).toBe(0);
    const covered = paintShares(area, [[10, 10, 400]]);
    expect(covered.share).toBeGreaterThan(0.95);
    const outside = paintShares(area, [[40, 40, 200]]);
    expect(outside.share).toBe(0);
    expect(outside.outside).toBeGreaterThan(0);
  });
  it('counts the same cells as asking the outline cell by cell: holes, several parts, across the date line', () => {
    const ring = (west: number, south: number, east: number, north: number): [number, number][] => [[west, south], [east, south], [east + 1, (south + north) / 2], [east, north], [west, north], [west, south]];
    const areas: GeoOutline[] = [
      { type: 'Polygon', coordinates: [ring(0, 0, 20, 14), ring(6, 5, 11, 9)] },
      { type: 'MultiPolygon', coordinates: [[ring(-8, 30, 2, 41)], [ring(9, 33, 15, 39), ring(11, 35, 12, 36)]] },
      { type: 'Polygon', coordinates: [[[170, -20], [-172, -20], [-175, -8], [172, -6], [170, -20]]] }];
    for (const area of areas) {
      const [x, y] = area.type === 'Polygon' ? area.coordinates[0]![0]! : area.coordinates[0]![0]![0]!;
      const dots = Array.from({ length: 25 }, (_, index): [number, number, number] => [y + index % 7 * 2, x + index * 0.7, 90 + index * 13]);
      const slow = cellByCell(area, dots); const fast = paintShares(area, dots);
      expect(slow.share).toBeGreaterThan(0.05); expect(fast.share).toBeCloseTo(slow.share, 6); expect(fast.outside).toBeCloseTo(slow.outside, 6);
    }
  });
  it('takes painting outside off the score, never below 0', () => {
    expect(paintShare(0.8, 0.1, 1)).toBeCloseTo(0.7);
    expect(paintShare(0.8, 0.1, 0)).toBeCloseTo(0.8);
    expect(paintShare(0.2, 0.5, 2)).toBe(0);
  });
});

describe('where & how many: the number', () => {
  it('halves every time a size is 2× off, every 3 °C, every hour round the clock', () => {
    expect(geoNumberShare(1000, 1000, 'log')).toBe(1);
    expect(geoNumberShare(2000, 1000, 'log')).toBeCloseTo(0.5);
    expect(geoNumberShare(250, 1000, 'log')).toBeCloseTo(0.25);
    expect(geoNumberShare(17, 14, 'degrees')).toBeCloseTo(0.5);
    // 23:30 against 00:30 is an hour apart, the short way past midnight.
    expect(geoNumberShare(1410, 30, 'clock')).toBeCloseTo(0.5);
    expect(geoNumberShare(Number.NaN, 30, 'clock')).toBe(0);
  });
});

describe('which way?', () => {
  it('gives the direction from A to B in words', () => {
    const amsterdam = { lat: 52.37, lon: 4.9 };
    expect(compassWord(geoBearing(amsterdam, { lat: 41.01, lon: 28.98 }))).toBe('southeast');
    expect(compassWord(geoBearing(amsterdam, { lat: 60, lon: 4.9 }))).toBe('north');
    // The point 900 km away in a direction, also across the date line.
    for (const from of [amsterdam, { lat: -17, lon: 179 }]) for (const bearing of [0, 75, 200, 315]) {
      const at = geoAlong(from, bearing, 900); expect(geoDistanceKm(from, at)).toBeCloseTo(900, 0);
      expect(Math.abs(((geoBearing(from, at) - bearing + 540) % 360) - 180)).toBeLessThan(.01); expect(Math.abs(at.lon)).toBeLessThanOrEqual(180);
    }
    expect(compassWord(359)).toBe('north');
  });
});

describe('whose shape: the outline without where it is', () => {
  it('draws the shape in a 1000 box with no latitudes or longitudes in it', () => {
    const path = shapePath(square(52.37, 4.9, 1));
    expect(path).toMatch(/^M\d+ \d+L/);
    for (const number of path.match(/\d+/g)!.map(Number)) { expect(number).toBeGreaterThanOrEqual(0); expect(number).toBeLessThanOrEqual(1000); }
    expect(path).not.toContain('.');
  });
  it('turns the same way on every screen for one run', () => {
    expect(shapeTurn('run-a')).toBe(shapeTurn('run-a'));
    expect(shapeTurn('run-a')).toBeGreaterThanOrEqual(40);
    expect(shapeTurn('run-a')).toBeLessThanOrEqual(320);
    expect(shapePath(square(10, 10, 1), 90)).not.toBe(shapePath(square(10, 12, 3)));
  });
});
