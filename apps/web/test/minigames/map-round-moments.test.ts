import { isMapGameName, type GeoOutline, type RoomSnapshot } from '@party/contracts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { numberMoment } from '../../src/minigames/where-in-the-world/number-moment.js';
import { geoQuestion } from '../../src/minigames/where-in-the-world/people.js';
import { pairBox, phoneGlobe } from '../../src/while-playing/map-camera.js';

const texts = JSON.parse(readFileSync(new URL('../../src/i18n/texts.json', import.meta.url), 'utf8')) as { texts: Record<string, Record<string, string>> };
const stage = (more: object) => ({ prompt: '', minigame: { settings: {} }, ...more }) as unknown as NonNullable<RoomSnapshot['view']['stage']>;

describe('the name of a map game is not a question', () => {
  it('knows the names the pin games have in every app language', () => {
    const named = ['editor-catalog.where-in-the-world', ...['Pin', 'Street', 'Count'].map(name => `where-in-the-world.preset${name}`)].map(key => [key, texts.texts[key]!] as const);
    for (const [key, versions] of named) for (const [language, text] of Object.entries(versions)) expect(isMapGameName(text), `${key} ${language}: ${text}`).toBe(true);
  });
  it('leaves the maker’s own text alone', () => {
    for (const own of ['Where did we go bungee jumping?', 'Where in the world is Mila?', 'Street view of my street']) { expect(isMapGameName(own)).toBe(false); expect(geoQuestion(stage({ prompt: own }))).toBe(own); }
    for (const name of ['', null, 'Where in the world?!', '  waar ter wereld? ']) expect(isMapGameName(name)).toBe(true);
  });
});

describe('Where and how many: when the number is asked', () => {
  const startsAt = '2026-12-27T10:00:00.000Z';
  it('halfway through the time, for everybody', () => {
    expect(numberMoment({ deadlineAt: '2026-12-27T10:00:40.000Z', minigame: { startsAt } })).toBe(Date.parse('2026-12-27T10:00:20.000Z'));
  });
  it('has no moment in a round without a clock', () => {
    expect(numberMoment({ deadlineAt: null, minigame: { startsAt } })).toBeNull();
  });
});

describe('the phone’s map', () => {
  const box = (west: number, south: number, east: number, north: number) => [[[west, south], [east, south], [east, north], [west, north], [west, south]]];
  it('keeps the globe free of the question and the flag above it', () => {
    for (const size of [{ width: 390, height: 700 }, { width: 320, height: 470 }]) {
      const above = size.height * .4; const { top, zoom } = phoneGlobe(size, 22, above); const plain = phoneGlobe(size, 22, 0);
      expect(plain.top).toBe(0); expect(zoom).toBeLessThanOrEqual(plain.zoom);
      // The globe's own radius follows from its place: its middle is halfway the room under `top`.
      const middle = (size.height + top) / 2; expect(middle).toBeGreaterThan(above);
    }
  });
  it('shows both countries of a border whole, and of a giant only the part around the border', () => {
    const two = { type: 'MultiPolygon', coordinates: [box(5, 47, 15, 55), box(14, 49, 24, 55)] } as unknown as GeoOutline;
    expect(pairBox(two, [{ lat: 50, lon: 14 }, { lat: 54, lon: 15 }])).toMatchObject({ west: 5, east: 24, south: 47, north: 55 });
    const giant = { type: 'MultiPolygon', coordinates: [box(20, 60, 31, 70), box(28, 45, 170, 75)] } as unknown as GeoOutline;
    const seen = pairBox(giant, [{ lat: 60, lon: 28 }, { lat: 70, lon: 31 }]); expect(seen.east).toBeLessThan(60); expect(seen.west).toBeLessThan(28); expect(seen.east).toBeGreaterThan(31);
  });
});
