import type { GeoPoint } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { closestTitle, nearNumber, numberTitle } from '../../src/minigames/where-in-the-world/reveal-words.js';
import { countPlaces, NAMED, NAMED_MANY, numberSpots, TRACK } from '../../src/results/map/count-scale.js';
import { fitMost, fitView, onScreen, type Box, type MapView, type Size, type Spot } from '../../src/results/map/map-fit.js';
import { rowPlaces } from '../../src/results/map/map-row.js';

const size: Size = { width: 1440, height: 810 }; const free: Box = { left: 60, top: 180, right: 1380, bottom: 640 };
const pin = (lat: number, lon: number): Spot => ({ at: { lat, lon }, up: 112, down: 6, side: 46 }); const flag = (at: GeoPoint): Spot => ({ at, up: 48, down: 48, side: 48 });
const lisbon = flag({ lat: 38.72, lon: -9.14 }); const queenstown = flag({ lat: -45.03, lon: 168.66 });
const inside = (view: MapView, flat: boolean, spots: Spot[]) => spots.every(spot => { const { x, y, visible } = onScreen(view, size, flat, spot.at); return visible && x - spot.side >= free.left - 4 && x + spot.side <= free.right + 4 && y - spot.up >= free.top - 4 && y + spot.down <= free.bottom + 4; });

describe('where the map of a result looks', () => {
  it.each([[true], [false]])('keeps every face and the flag between the title and the row (flat: %s)', flat => {
    for (const spots of [[lisbon], [lisbon, pin(42.9, -5), pin(31.5, -7.5), pin(48.9, 2.3), pin(43.8, 11.3)], [lisbon, pin(60, 10), pin(30, 31), pin(53, -8)]]) {
      const view = fitView(spots, free, size, flat, 1.5)!; expect(view).not.toBeNull(); expect(inside(view, flat, spots)).toBe(true);
    }
  });
  it.each([[true], [false]])('goes the short way over the date line (flat: %s)', flat => {
    const spots = [queenstown, pin(-14, -171), pin(-18, 178)]; const view = fitView(spots, free, size, flat, 1.5)!;
    expect(inside(view, flat, spots)).toBe(true); expect(Math.abs(view.camera.center.lon)).toBeGreaterThan(150);
  });
  it('comes closer for faces that are nearer, but never closer than it may', () => {
    const zoom = (spots: Spot[], closest: number) => fitView(spots, free, size, false, closest)!.camera.zoom;
    expect(zoom([lisbon, pin(39.5, -8.5)], 1.5)).toBeGreaterThan(zoom([lisbon, pin(52, 5)], 1.5));
    expect(zoom([lisbon, pin(38.73, -9.13)], 1.5)).toBeCloseTo(zoom([lisbon], 1.5), 0);
    expect(zoom([lisbon], 1.5)).toBeGreaterThan(zoom([lisbon], 3));
  });
  it('always shows the answer, and of faces all round the world the best ones that fit', () => {
    const far = [pin(35, 139), pin(-33, 151), pin(40, -74), pin(-34, -58)]; expect(fitView([lisbon, ...far], free, size, false, 1.5)).toBeNull();
    const view = fitMost([lisbon], [pin(48.9, 2.3), ...far], free, size, false, 1.5)!; expect(inside(view, false, [lisbon, pin(48.9, 2.3)])).toBe(true);
  });
});

describe('the row under the map', () => {
  it('gives everybody a card up to six, and with more the best five and the rest as a number', () => {
    for (let count = 1; count <= 64; count++) { const { shown, more, width, lefts } = rowPlaces(count);
      expect(shown + more).toBe(count); expect(shown).toBe(count > 6 ? 5 : count); expect(lefts[0]).toBeGreaterThanOrEqual(64); expect(lefts.at(-1)! + width).toBeLessThanOrEqual(more ? 1376 - 150 : 1376.01);
      lefts.slice(1).forEach((left, index) => expect(left - lefts[index]!).toBeGreaterThan(width)); }
  });
});

describe('the line of Where and how many', () => {
  it('puts every number on the line in its order, also a village next to a country', () => {
    for (const [numbers, real] of [[[410000, 300000, 90000, 640000], 390000], [[5, 17_000_000, 900], 120_000], [[7, 7, 7], 7]] as const) {
      const line = numberSpots(numbers, real, 'log'); const all = [...numbers.map((value, index) => [value, line.spots[index]!] as const), [real, line.real] as const].sort((a, b) => a[0] - b[0]);
      for (const [index, [, x]] of all.entries()) { expect(x).toBeGreaterThanOrEqual(TRACK.from); expect(x).toBeLessThanOrEqual(TRACK.to); if (index) expect(x).toBeGreaterThanOrEqual(all[index - 1]![1]); }
    }
  });
  it('names six and with more the best five; nobody stands on another, and the rest is counted', () => {
    for (const count of [1, 6, 7, 30, 64]) { const { named, small, more } = countPlaces(Array.from({ length: count }, () => 700));
      expect(named).toHaveLength(count > NAMED ? NAMED_MANY : count); expect(named.length + small.length + more).toBe(count);
      for (const [list, gap] of [[named, 207], [small, 45]] as const) { const order = [...list].sort((a, b) => a - b); order.slice(1).forEach((x, index) => expect(x - order[index]!).toBeGreaterThanOrEqual(gap)); if (order.length) { expect(order[0]).toBeGreaterThan(64); expect(order.at(-1)).toBeLessThan(1376); } } }
  });
});

describe('the title of a map result', () => {
  const rows = (...offs: (number | null)[]) => offs.map((off, index) => ({ name: ['Mila', 'Joris', 'Sam'][index]!, off }));
  it('says who was closest, how many when they are equally close, and nothing when nobody played', () => {
    expect(closestTitle(rows(502, 795, null), false)).toBe('Mila was closest'); expect(closestTitle(rows(502, 502, 900), false)).toBe('Two were closest');
    expect(closestTitle(rows(225, 400), true)).toBe('Mila had the best aim'); expect(closestTitle(rows(null, null), false)).toBeNull(); expect(closestTitle([], false)).toBeNull();
    expect(closestTitle(rows(0, 10), false)).not.toBe('Mila was closest'); // exactly right is said as such
  });
  it('says the real number as a sentence, and one only as a number', () => {
    expect(numberTitle({ ask: 'people' }, 390000, 'log', 'en')).toBe('390,000 people live there'); expect(numberTitle({ ask: 'people' }, 1, 'log', 'en')).not.toContain('people');
  });
  it('calls a guess close by the kind of number', () => {
    expect([nearNumber(410000, 390000, 'log'), nearNumber(300000, 390000, 'log'), nearNumber(-3, -1, 'degrees'), nearNumber(5, -1, 'degrees'), nearNumber(1430, 10, 'clock'), nearNumber(90, 10, 'clock')]).toEqual([true, false, true, false, true, false]);
  });
});
