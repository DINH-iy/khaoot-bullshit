import { describe, expect, it } from 'vitest';
import { mapStyle, DARK_PALETTE } from '../../src/minigames/where-in-the-world/map/map-style.js';

const style = mapStyle({ tiles: 'https://tiles.example.org/planet', glyphs: 'https://tiles.example.org/fonts/{fontstack}/{range}.pbf' }, DARK_PALETTE);
/** The largest size a text-size value can take (a number, or the stops of a zoom interpolation). */
const largest = (size: unknown): number => typeof size === 'number' ? size : Array.isArray(size) ? Math.max(...size.slice(3).filter((_, index) => index % 2 === 1).map(Number)) : 0;

describe('the map style of Where in the world?', () => {
  it('is a globe on the configured OpenStreetMap tiles, credited', () => {
    expect(style.projection).toEqual({ type: 'globe' });
    expect(style.sources['osm']).toMatchObject({ type: 'vector', url: 'https://tiles.example.org/planet', attribution: '© OpenStreetMap' });
    expect(style.glyphs).toBe('https://tiles.example.org/fonts/{fontstack}/{range}.pbf');
  });

  it('keeps every map label smaller than the game text', () => {
    const labels = style.layers.filter(layer => layer.type === 'symbol');
    expect(labels.length).toBeGreaterThan(0);
    for (const layer of labels) expect(largest((layer.layout as { 'text-size'?: unknown })['text-size']), layer.id).toBeLessThanOrEqual(12);
  });

  it('paints land and sea in the game colours, with detail only up close', () => {
    expect(style.layers[0]).toMatchObject({ type: 'background', paint: { 'background-color': DARK_PALETTE.land } });
    expect(style.layers.find(layer => layer.id === 'sea')).toMatchObject({ paint: { 'fill-color': DARK_PALETTE.sea } });
    for (const id of ['streets', 'park', 'districts']) expect(style.layers.find(layer => layer.id === id)?.minzoom ?? 0, id).toBeGreaterThanOrEqual(8);
  });
});
