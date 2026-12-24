import { describe, expect, it } from 'vitest';
import { borderHalveKm, borderOff, borderPair, borderPartners, borderShare, COUNTRIES, countryAtPoint, decodeCountries, GeoSettingsSchema, lineKm, MINIGAMES, outlineContains, type CountryTopology, type GeoSettings } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import type { MinigameStage } from '../../src/game/definition.js';
import { judgePlay, playPoints } from '../../src/minigames/where-in-the-world/modes.js';
import { openPlace, placeStage, singleStage } from '../../src/minigames/where-in-the-world/places.js';
import { playView } from '../../src/minigames/where-in-the-world/play-view.js';

const hi = (topology as unknown as { hi: CountryTopology }).hi; const shapes = decodeCountries(hi);
const flip = (line: [number, number][]) => line.map(([lon, lat]) => [lat, lon] as [number, number]);
const nlde = borderPair(hi, 'DEU', 'NLD')!;
const settings = (change: Partial<GeoSettings> = {}): GeoSettings => GeoSettingsSchema.parse({ ...MINIGAMES['where-in-the-world'].defaults, play: 'border', ...change });
const main = nlde.border.reduce((best, line) => lineKm(line) > lineKm(best) ? line : best);

describe('Draw the border: the border between two countries', () => {
  it('works for every pair a room can draw: one shape with both countries, a line of a fair length, in view', () => {
    let pairs = 0;
    for (const country of COUNTRIES) for (const other of borderPartners(hi, country.code)) {
      const pair = borderPair(hi, country.code, other)!; const name = `${country.code}-${other}`; pairs++;
      expect(pair.km, name).toBeGreaterThanOrEqual(100);
      // Every polygon closes, and the shape holds both countries.
      for (const polygon of pair.outline.type === 'Polygon' ? [pair.outline.coordinates] : pair.outline.coordinates) for (const ring of polygon) expect(ring[0], name).toEqual(ring.at(-1));
      for (const code of [country.code, other]) { const { label } = COUNTRIES.find(entry => entry.code === code)!; if (countryAtPoint(shapes, label) === code) expect(outlineContains(pair.outline, label), `${name} ${code}`).toBe(true); }
      // The border itself, drawn exactly, is right; it is the same border from the other side.
      const longest = pair.border.reduce((best, line) => lineKm(line) > lineKm(best) ? line : best);
      if (pair.border.length === 1) expect(borderOff(pair, flip(longest)), name).toBeLessThan(0.5);
      expect(borderPair(hi, other, country.code)!.km, name).toBeCloseTo(pair.km, 3);
      expect(pair.frame[1].lon - pair.frame[0].lon, name).toBeLessThan(180);
    }
    expect(pairs).toBeGreaterThan(400);
  });
  it('leaves out islands, countries without a shared border and enclaves', () => {
    expect(borderPartners(hi, 'ISL')).toEqual([]); expect(borderPair(hi, 'NLD', 'FRA')).toBeNull(); expect(borderPair(hi, 'ZAF', 'LSO')).toBeNull();
    expect(borderPartners(hi, 'NLD').sort()).toEqual(['BEL', 'DEU']);
  });
  it('measures how far off a line is: shifted, half drawn, or a scribble over everything', () => {
    const shifted = main.map(([lon, lat]) => [lat, lon + 0.3] as [number, number]);
    const off = borderOff(nlde, shifted)!; expect(off).toBeGreaterThan(5); expect(off).toBeLessThan(25);
    expect(borderOff(nlde, flip(main).slice(0, Math.floor(main.length / 2)))!).toBeGreaterThan(10);
    const scribble = Array.from({ length: 300 }, (_, index) => [50.5 + (index % 30) / 10, index % 2 ? 4 : 12] as [number, number]);
    expect(borderShare(borderOff(nlde, scribble)!, nlde.km)).toBeLessThan(0.3);
    expect(borderOff(nlde, [])).toBeNull(); expect(borderOff(nlde, [[52, 6], [52, 6]])).toBeNull();
    expect(borderShare(borderHalveKm(nlde.km), nlde.km)).toBeCloseTo(0.5);
  });
});

describe('Draw the border: a round', () => {
  const played = settings({ secret: { code: 'DEU', with: 'NLD' } });
  it('the server reads the line and pays by how close it is; no line pays nothing', () => {
    const exact = judgePlay(played, { line: flip(main).filter((_, index) => index % Math.ceil(main.length / 500) === 0) }, 1000, 0);
    const near = judgePlay(played, { line: main.filter((_, index) => index % 8 === 0).map(([lon, lat]) => [lat, lon + 0.4]) }, 1000, 0); const none = judgePlay(played, { line: [] }, 1000, 0);
    const points = [exact, near, none].map(result => Number(playPoints(played, null, result)) / 1000);
    expect(points[0]).toBeGreaterThan(900); expect(points[1]).toBeGreaterThan(200); expect(points[1]).toBeLessThan(points[0]!); expect(points[2]).toBe(0);
    expect(() => judgePlay(settings(), { line: [] }, 1000, 0)).toThrow();
  });
  it('a room draws a country with one of its borders and keeps it; the screens get the two countries', () => {
    const stage = { key: 's', kind: 'minigame', game: 'where-in-the-world', durationMs: 30_000, settings: settings({ draw: { pack: 'countries', count: 3, live: true } }) } as unknown as MinigameStage;
    for (let round = 0; round < 30; round++) {
      const { place } = openPlace(stage, null, {})!; const run = placeStage(stage, place).settings as GeoSettings;
      expect(place.drawn!.with).toBe(run.secret!.with); expect(borderPartners(hi, run.secret!.code!)).toContain(run.secret!.with);
      expect(playView(run, 'run').geoBorder).toEqual([run.secret!.code, run.secret!.with]);
    }
  });
  it('a place by hand asks its longest border, or the one with the neighbour it names', () => {
    const answer = { kind: 'spot' as const, at: { lat: 52.2, lon: 5.6 }, name: 'Netherlands' };
    const stage = (places?: GeoSettings['places']) => ({ key: 's', kind: 'minigame', game: 'where-in-the-world', durationMs: 30_000, settings: settings({ answer, ...(places ? { places } : {}) }) }) as unknown as MinigameStage;
    expect((singleStage(stage()).settings as GeoSettings).secret).toMatchObject({ code: 'NLD', with: 'DEU' });
    expect((placeStage(stage([{ answer, with: 'BEL' }]), { index: 0, count: 1 }).settings as GeoSettings).secret).toMatchObject({ code: 'NLD', with: 'BEL' });
  });
});
