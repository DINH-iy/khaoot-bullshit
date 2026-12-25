import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CountryShapesFile } from '@party/contracts';
import { countryLabels, countryNameAt, mapShapes } from '../../src/maps/countries.js';
import { DETAIL_LAYERS, EDITOR_COLOURS, mapStyle } from '../../src/maps/map-style.js';
import { groupPins, groupSize } from '../../src/maps/clusters.js';

const file = JSON.parse(readFileSync(new URL('../../../../packages/contracts/data/countries.topo.json', import.meta.url), 'utf8')) as CountryShapesFile;
const shapes = mapShapes(file, 'hi');
const config = { tiles: 'https://tiles.example.test/planet', glyphs: 'https://tiles.example.test/fonts/{fontstack}/{range}.pbf' };
type Layer = { id: string; type: string; source?: string; 'source-layer'?: string; filter?: unknown; layout?: Record<string, unknown> };
const layersOf = (withConfig: boolean, globe = true) => (mapStyle({ config: withConfig ? config : null, colours: EDITOR_COLOURS, language: 'nl', shapes, globe }).layers as unknown as Layer[]);

describe('the map style (page 48: borders only from our own data)', () => {
  it('never draws country borders from OpenStreetMap: its only boundary layer is provinces, without disputed lines', () => {
    const outside = layersOf(true).filter(layer => layer.source === 'osm');
    const boundaries = outside.filter(layer => layer['source-layer'] === 'boundary');
    expect(boundaries.map(layer => layer.id)).toEqual(['regions']);
    expect(JSON.stringify(boundaries[0]!.filter)).toContain('["==",["get","admin_level"],4]');
    expect(JSON.stringify(boundaries[0]!.filter)).toContain('"disputed"');
  });

  it('draws our borders above every outside layer, and the dashed ones apart', () => {
    const ids = layersOf(true).map(layer => layer.id);
    const lastOutsideFill = Math.max(...['detail-sea', 'landuse', 'roads', 'regions'].map(id => ids.indexOf(id)));
    expect(ids.indexOf('borders')).toBeGreaterThan(lastOutsideFill);
    expect(ids.indexOf('borders-dashed')).toBeGreaterThan(lastOutsideFill);
    expect(shapes.borders.features.find(feature => feature.properties.dashed)!.geometry.coordinates.length).toBeGreaterThan(0);
  });

  it('keeps every name at 12 px or less', () => {
    for (const layer of layersOf(true).filter(entry => entry.type === 'symbol')) {
      const size = layer.layout!['text-size'];
      // A number, or a zoom curve ['interpolate', ['linear'], ['zoom'], zoom, size, zoom, size…]: the sizes are every second stop.
      const sizes = typeof size === 'number' ? [size] : (size as unknown[]).slice(3).filter((_, index) => index % 2 === 1) as number[];
      expect(sizes.length, layer.id).toBeGreaterThan(0);
      expect(Math.max(...sizes), layer.id).toBeLessThanOrEqual(12);
    }
  });

  it('works without the outside map: our land, borders and names only, and nothing asks for its tiles', () => {
    const style = mapStyle({ config: null, colours: EDITOR_COLOURS, language: 'nl', shapes, globe: false });
    expect(Object.keys(style.sources)).not.toContain('osm');
    const ids = (style.layers as unknown as Layer[]).map(layer => layer.id);
    expect(ids).toEqual(expect.arrayContaining(['sea', 'land', 'borders', 'borders-dashed', 'country-names']));
    // Only the world-covering detail land is left of the detail, and it stays hidden until the outside tiles come.
    expect(ids.filter(id => (DETAIL_LAYERS as readonly string[]).includes(id))).toEqual(['detail-land']);
    expect((style.layers as unknown as Layer[]).find(layer => layer.id === 'detail-land')!.layout).toEqual({ visibility: 'none' });
  });

  it('hides the sea on the globe, where the page draws it behind the map', () => {
    const sea = (globe: boolean) => (mapStyle({ config: null, colours: EDITOR_COLOURS, language: 'en', shapes, globe }).layers[0] as { paint: Record<string, unknown> }).paint['background-opacity'];
    expect(sea(true)).toBe(0); expect(sea(false)).toBe(1);
  });
});

describe('country names and the country under a pin', () => {
  it('names countries in the game language, and never labels areas that are not one', () => {
    const labels = countryLabels('de').features;
    expect(labels.find(label => label.properties.code === 'DEU')!.properties.name).toBe('Deutschland');
    expect(labels.some(label => label.properties.code === 'ATA')).toBe(false);
    expect(labels.every(label => label.properties.name.length > 0)).toBe(true);
  });

  it('finds the country under a point in each language, and nothing at sea', () => {
    expect(countryNameAt(shapes.shapes, { lat: 52.37, lon: 4.9 }, 'nl')).toBe('Nederland');
    expect(countryNameAt(shapes.shapes, { lat: -45.0312, lon: 168.6626 }, 'en')).toBe('New Zealand');
    expect(countryNameAt(shapes.shapes, { lat: 30, lon: -40 }, 'en')).toBeNull();
  });
});

describe('big groups (page 48)', () => {
  const near = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 110, y: 104 }, { id: 'c', x: 96, y: 112 }, { id: 'far', x: 400, y: 300 }];

  it('puts pins that would touch into one circle, and leaves the rest alone', () => {
    const groups = groupPins(near, 30);
    expect(groups.map(group => group.ids)).toEqual([['a', 'b', 'c'], ['far']]);
    expect(groups[0]!.x).toBeCloseTo((100 + 110 + 96) / 3);
  });

  it('splits again when the map zooms in (the pins move apart on screen)', () => {
    expect(groupPins(near.map(pin => ({ ...pin, x: pin.x * 4, y: pin.y * 4 })), 30)).toHaveLength(4);
  });

  it('never closes the group holding the pin nearest the answer', () => {
    expect(groupPins(near, 30, 'b').map(group => group.ids)).toEqual([['a'], ['b'], ['c'], ['far']]);
  });

  it('grows with the number of pins, as on the boards', () => {
    expect(groupSize(4, true)).toBe(62); expect(groupSize(4, false)).toBe(42);
    expect(groupSize(9, true)).toBeGreaterThan(groupSize(4, true));
  });
});

describe('what players see (page 44, boards 26–29)', () => {
  it('drops the borders and every name with coastlines only, and all but the grid when blind', async () => {
    const { seeShows } = await import('../../src/maps/map-style.js');
    // A place asked by name is not to be read off the map: only the countries' names, and none when a country is asked.
    expect(['borders', 'country-names', 'country-names-5', 'towns', 'districts', 'water-names'].map(layer => seeShows(layer, 'full', 'countries'))).toEqual([true, true, true, false, false, false]);
    const { mapNames } = await import('../../src/minigames/where-in-the-world/map-view.js');
    const asked = (answerKind: string, geoClue?: object) => mapNames({ names: true }, { settings: { answerKind }, ...(geoClue ? { geoClue } : {}) });
    expect([asked('spot'), asked('spot', { name: 'Lisbon' }), asked('country', { name: 'Portugal' }), mapNames({ names: false }, null), mapNames(undefined, null)]).toEqual([true, 'countries', false, false, false]);
    expect(['land', 'borders', 'country-names', 'towns', 'blind-grid'].map(layer => seeShows(layer, 'full'))).toEqual([true, true, true, true, false]);
    expect(['land', 'borders', 'borders-dashed', 'regions', 'country-names', 'towns'].map(layer => seeShows(layer, 'coast'))).toEqual([true, false, false, false, false, false]);
    expect(['land', 'grid', 'borders', 'country-names', 'blind-grid', 'blind-axes'].map(layer => seeShows(layer, 'blind'))).toEqual([false, false, false, false, true, true]);
    // Country names off: the map keeps its borders; fog keeps the full map under it.
    expect([seeShows('country-names', 'full', false), seeShows('borders', 'full', false), seeShows('borders', 'fog')]).toEqual([false, true, true]);
  });

  it('lifts the fog by itself from the start, gone five seconds before the end', async () => {
    const { fogLift } = await import('../../src/minigames/where-in-the-world/map-view.js');
    const start = '2026-12-22T10:00:00.000Z'; const end = '2026-12-22T10:00:35.000Z'; // 35 s: 30 s of lifting
    expect([35_000, 20_000, 5000, 0].map(left => fogLift(start, end, left))).toEqual([0, 0.5, 1, 1]);
    expect(fogLift(start, null, 10_000)).toBe(0);
  });
});
