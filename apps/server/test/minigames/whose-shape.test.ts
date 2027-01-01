import { describe, expect, it } from 'vitest';
import { decodeCountries, shapePath, type CountryTopology, type GeoOutline } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { shapeOutline } from '../../src/minigames/where-in-the-world/play-view.js';

const lo = decodeCountries((topology as unknown as { lo: CountryTopology }).lo);
const points = (path: string) => path.split(/[ML]/).length;
const latitudes = (outline: GeoOutline) => (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates).flat(2).map(point => (point as number[])[1]!);

describe("Whose shape?'s outline", () => {
  it('is the detailed outline, only where the country itself is', () => {
    for (const code of ['CMR', 'NLD', 'USA', 'NZL']) {
      const simple = lo.find(country => country.code === code)!.outline!;
      expect(points(shapePath(shapeOutline(code)!))).toBeGreaterThan(points(shapePath(simple)) * 2);
    }
    // The Netherlands without its Caribbean islands: all of it north of 50°.
    expect(Math.min(...latitudes(shapeOutline('NLD')!))).toBeGreaterThan(50);
  });
  it('stays within what a screen is sent for every country', () => {
    for (const { code } of lo) { const outline = shapeOutline(code); if (outline) expect(shapePath(outline).length).toBeLessThanOrEqual(60_000); }
  });
});
