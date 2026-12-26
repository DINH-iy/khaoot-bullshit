import { describe, expect, it } from 'vitest';
import type { GeoPoint } from '@party/contracts';
import { flatLine, HELP_LATITUDES, helpLine, horizon, kmPerPixel, placeNames, scaleBar, scaleText, type Box } from '../../src/maps/help-lines.js';
import { geoMapView, mapHelp } from '../../src/minigames/where-in-the-world/map-view.js';

const rad = (degrees: number) => degrees * Math.PI / 180;
/** A globe as you see it from far away, its middle at (195, 440). */
const globe = (center: GeoPoint, r = 180) => (at: GeoPoint) => {
  const turn = rad(at.lon - center.lon); const front = Math.sin(rad(at.lat)) * Math.sin(rad(center.lat)) + Math.cos(rad(at.lat)) * Math.cos(rad(center.lat)) * Math.cos(turn);
  return { x: 195 + r * Math.cos(rad(at.lat)) * Math.sin(turn), y: 440 - r * (Math.sin(rad(at.lat)) * Math.cos(rad(center.lat)) - Math.cos(rad(at.lat)) * Math.sin(rad(center.lat)) * Math.cos(turn)), visible: front > .02 };
};
const flat = (center: GeoPoint, world = 700) => { const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2)) / Math.PI / 2;
  return (at: GeoPoint) => ({ x: 195 + (at.lon - center.lon) / 360 * world, y: 440 - (y(at.lat) - y(center.lat)) * world, visible: true }); };
const size = { width: 390, height: 844 }; const pill = { width: 70, height: 34 };
const names = (center: GeoPoint, taken: Box[] = [], r = 180) => placeNames(HELP_LATITUDES.map(lat => ({ key: lat, pieces: helpLine(lat, center, 90, globe(center, r)), ...pill })), size, taken);
const touches = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < pill.width && Math.abs(a.y - b.y) < pill.height;

describe('lines to help in the fog of war', () => {
  it('puts the names at the left edge of the globe, inside the screen and never over each other', () => {
    for (let lat = -80; lat <= 80; lat += 10) for (const r of [90, 180, 260, 900]) {
      const placed = names({ lat, lon: 10 }, [], r);
      for (const [index, name] of placed.entries()) {
        expect(name.x - pill.width / 2).toBeGreaterThanOrEqual(7.9); expect(name.x).toBeLessThanOrEqual(size.width / 2); expect(name.y).toBeGreaterThan(0); expect(name.y).toBeLessThan(size.height);
        for (const other of placed.slice(index + 1)) expect(touches(name, other), `${lat} ${r} ${name.key} ${other.key}`).toBe(false);
      }
    }
    expect(names({ lat: 22, lon: 10 }).map(name => name.key)).toEqual([0, 30, 60, -30, -60]);
  });

  it('lies on its own line: north above the equator, on the side that faces you', () => {
    const at = new Map(names({ lat: 22, lon: 10 }).map(name => [name.key, name]));
    expect(at.get(60)!.y).toBeLessThan(at.get(30)!.y); expect(at.get(30)!.y).toBeLessThan(at.get(0)!.y); expect(at.get(0)!.y).toBeLessThan(at.get(-30)!.y);
    expect(at.get(0)!.y).toBeGreaterThan(440);
  });

  it('leaves out a name without room: under a control, and the less important one of two', () => {
    const equator = names({ lat: 22, lon: 10 }).find(name => name.key === 0)!;
    expect(names({ lat: 22, lon: 10 }, [{ x: 0, y: equator.y - 20, width: 120, height: 40 }]).map(name => name.key)).not.toContain(0);
    expect(names({ lat: 22, lon: 10 }, [], 60).map(name => name.key)).toContain(0);
  });

  it('is the same wherever the globe is turned to: a longitude, the only thing that turns by itself, moves no name', () => {
    const placed = (lon: number) => names({ lat: 22, lon }).map(name => [name.key, Math.round(name.x), Math.round(name.y)]);
    for (const lon of [-170, -60, 95, 179]) expect(placed(lon)).toEqual(placed(10));
  });

  it('stops at the edge of the globe instead of curling back, seen from nearby', () => {
    // A camera three radii from the middle: everything beyond acos(1/3) degrees is behind the edge.
    const center = { lat: 22, lon: 10 }; const near = (at: GeoPoint) => { const far = globe(center, 1)(at); const front = Math.sqrt(Math.max(0, 1 - (far.x - 195) ** 2 - (far.y - 440) ** 2)) * (far.visible ? 1 : -1); return { x: 195 + (far.x - 195) * 500 / (3 - front), y: 440 + (far.y - 440) * 500 / (3 - front), visible: far.visible }; };
    const edge = horizon(center, near); expect(Math.abs(edge - Math.acos(1 / 3) * 180 / Math.PI)).toBeLessThan(1.5); expect(horizon(center, globe(center))).toBeGreaterThan(87);
    const [equator] = helpLine(0, center, edge, near) as [{ x: number }[]]; for (const [index, spot] of equator.entries()) if (index) expect(spot.x).toBeGreaterThan(equator[index - 1]!.x);
  });

  it('is straight from edge to edge on the flat map, also at the date line', () => {
    for (const lon of [0, 179]) for (const lat of HELP_LATITUDES) {
      const [[from, to]] = flatLine(lat, lon, flat({ lat: 20, lon }), size.width) as [[{ x: number; y: number }, { x: number; y: number }]];
      expect(from.x).toBeLessThan(0); expect(to.x).toBeGreaterThan(size.width); expect(from.y).toBeCloseTo(to.y);
    }
  });

  it('shows a round distance that fits, at every zoom', () => {
    expect(scaleBar(6371 / 180, 70)).toMatchObject({ km: 2000 });
    for (let perPixel = 60; perPixel > .001; perPixel /= 1.3) {
      const { km, width } = scaleBar(perPixel, 70)!;
      expect(width).toBeLessThanOrEqual(70.01); expect(width).toBeGreaterThan(27); expect(width * perPixel).toBeCloseTo(km); expect([1, 2, 5]).toContain(Number(km.toExponential()[0]));
    }
    expect([scaleText(2000), scaleText(1), scaleText(.5)]).toEqual(['2,000 km', '1 km', '500 m']); expect(scaleBar(0, 70)).toBeNull();
    expect(kmPerPixel({ lat: 22, lon: 10 }, globe({ lat: 22, lon: 10 }))).toBeCloseTo(6371 / 180, 0);
  });
});

describe('the setting “Lines to help”', () => {
  it('is on in every fog game that exists, off when the maker says so, and never on the full map or coastlines', () => {
    const help = (map: Parameters<typeof geoMapView>[0], compassOnly?: boolean) => mapHelp(geoMapView(map), { scale: true, compassOnly });
    expect(help({ see: 'fog', fogKm: 900 })).toEqual({ over: 'fog', scale: true }); expect(help({ see: 'fog', fogLines: false })).toBeNull();
    expect(help(undefined)).toBeNull(); expect(help({ see: 'coast' })).toBeNull();
    expect(help({ see: 'blind' })).toEqual({ over: 'blind', scale: true }); expect(help({ see: 'blind' }, true)).toBeNull();
  });
});
