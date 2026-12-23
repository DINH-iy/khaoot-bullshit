import { describe, expect, it } from 'vitest';
import { compassWord, countryInfo, countryShare, countrySteps, geoBearing, geoNumberShare, hotShare, hotWord, paintShare, paintShares, shapePath, shapeTurn, tapsToFind, type GeoOutline } from '../../src/index.js';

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
