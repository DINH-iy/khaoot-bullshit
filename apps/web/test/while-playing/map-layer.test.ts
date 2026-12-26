import type { GeoOutline } from '@party/contracts';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BeforeResults } from '../../src/before-results/screen.js';
import type { Stage } from '../../src/results/model.js';
import { sample } from '../../src/results/samples/minigames.js';
import { flatAt, flatBox, globeView, GLOBES, lastView, mainland, phoneGlobeZoom, rememberView, secondsTurned, shapeBox, turned, TURN_DEGREES_PER_S } from '../../src/while-playing/map-camera.js';
import { PlayScreen } from '../../src/while-playing/screen.js';

const SIZE = { width: 1440, height: 810 };
/** A map round as a shared screen gets it; `play` left out: a pin. */
function round(settings: Record<string, unknown>, minigame: Record<string, unknown> = {}, more: Record<string, unknown> = {}) {
  const { state } = sample('clock', 4, {}); const stage = { ...state.view.stage!, prompt: '', status: 'ACTIVE', revealed: false, reveal: null, submittedCount: 0, eligibleCount: 4, pausedRemainingMs: null, timerMs: 30_000, ...more,
    minigame: { ...state.view.stage!.minigame!, game: 'where-in-the-world', settings, ...minigame } } as unknown as Stage;
  return { state: { ...state, view: { ...state.view, stage } }, stage };
}
const play = (made: ReturnType<typeof round>) => renderToStaticMarkup(createElement(PlayScreen, { ...made, offset: 0, remaining: 20_000, live: createElement('i', { className: 'the-street' }) }));
const ask = (made: ReturnType<typeof round>) => renderToStaticMarkup(createElement(BeforeResults, { state: made.state, stage: { ...made.stage, status: 'CLOSED', closing: { at: new Date().toISOString(), by: 'all' } } as Stage, phase: 'question', offset: 0, live: createElement('i', { className: 'the-street' }) }));
const CLUE = { geoClue: { name: 'Lisbon' } };
const ROUNDS = { pin: round({}, CLUE), flag: round({ play: 'flag' }, { geoFlag: '/flag' }), shape: round({ play: 'shape' }, { geoShape: 'M100 100L300 100L300 500Z' }), compass: round({ play: 'compass', start: { name: 'Paris', at: { lat: 48.9, lon: 2.4 } } }, CLUE),
  neighbours: round({ play: 'neighbours' }, { geoCountry: 'DEU', geoFlag: '/flag' }), border: round({ play: 'border' }, { geoBorder: ['DEU', 'POL'] }), 'hot-cold': round({ play: 'hot-cold' }), paint: round({ play: 'paint' }, CLUE), count: round({ count: { ask: 'people' } }, { ...CLUE, geoCount: { question: '', scale: 'log' } }) };

describe('a map round on the shared screen', () => {
  it.each(Object.entries(ROUNDS))('%s: fills the screen while people play and while it asks, never in a card or as the drawing of How it works', (_, made) => {
    for (const html of [play(made), ask(made)]) { expect(html.split('play-map-layer').length - 1).toBe(1); expect(html).not.toContain('is-won'); expect(html).not.toContain('class="ht"'); }
  });
  it('shows the street the round brings, also behind the question after it', () => {
    const made = round({ shown: { street: { google: true, heading: 90 } } }); for (const html of [play(made), ask(made)]) expect(html).toContain('the-street'); expect(play(ROUNDS.pin)).not.toContain('the-street');
  });
  it('shows the maker’s photo, unless the maker chose the map', () => {
    const media = { media: { id: 'p', kind: 'image', url: '/photo', alt: 'A square' } }; expect(play(round({}, {}, media))).toContain('src="/photo"'); expect(play(round({ map: { screen: 'map' } }, {}, media))).not.toContain('src="/photo"');
  });
});

describe('where the map looks', () => {
  it('shows the whole globe on every phone, from edge to edge but never higher than the map', () => {
    // The globe's radius as MapLibre draws it at that zoom, seen from one and a half screens away.
    const seen = (size: { width: number; height: number }) => { const real = 512 * 2 ** phoneGlobeZoom(size, 22) / (2 * Math.PI * Math.cos(22 * Math.PI / 180)); const eye = size.height * 1.5; return eye * real / Math.sqrt((eye + real) ** 2 - real ** 2); };
    expect(seen({ width: 390, height: 778 })).toBeCloseTo(390 * .52, 0);
    expect(seen({ width: 740, height: 294 })).toBeCloseTo(294 * .42, 0);
  });
  it('puts the globe where the board has it, on any screen', () => {
    for (const size of [SIZE, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) for (const place of Object.values(GLOBES)) {
      const { padding, camera } = globeView(place, size); const scale = Math.min(size.width / 1440, size.height / 810);
      expect((padding.left + size.width - padding.right) / 2).toBeCloseTo(size.width / 2 + (place.x - 720) * scale, -0.5); expect((padding.top + size.height - padding.bottom) / 2).toBeCloseTo(size.height / 2 + (place.y - 405) * scale, -0.5); expect(camera.zoom).toBeGreaterThan(0);
    }
  });
  it('turns from the same spot for every place, and goes on after the stamp from where it was', () => {
    const start = GLOBES.whole.start; expect(turned(start, 10)).toEqual({ lat: start.lat, lon: start.lon + 10 * TURN_DEGREES_PER_S }); for (const seconds of [0, 40, 130, 200]) expect(secondsTurned(start, turned(start, seconds))).toBeCloseTo(seconds, 6);
  });
  it('says nothing about the place a round asks by its name', () => {
    // The code that places the map never reads the clue; the question over it does.
    const source = readFileSync(new URL('../../src/while-playing/map-layer.tsx', import.meta.url), 'utf8'); for (const word of ['geoClue', 'geoAnswer', 'pair.border', 'realBorder']) expect(source).not.toContain(word);
  });
  it('says which country Neighbours asks for, and nothing about where it is', () => {
    const html = play(ROUNDS.neighbours); expect(html).toContain('play-country'); expect(html).toContain('Germany'); expect(html).toContain('src="/flag"');
    // The map itself never reads the country.
    const source = readFileSync(new URL('../../src/while-playing/map-layer.tsx', import.meta.url), 'utf8'); const map = source.slice(source.indexOf('function LiveMap')); expect(map).not.toContain('geoCountry');
  });
  it('keeps the last view for the result of the same round only', () => {
    rememberView('a', { center: { lat: 1, lon: 2 }, zoom: 3, padding: { top: 0, right: 0, bottom: 0, left: 0 }, flat: true }); expect(lastView('a')?.zoom).toBe(3); expect(lastView('b')).toBeNull();
  });
  it('shows a whole country under the question', () => {
    const box = { west: 6, south: 47, east: 15, north: 55 }; const { center, zoom } = flatBox(box, SIZE, 7); const world = 512 * 2 ** zoom; const y = (lat: number) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * world;
    expect(405 + y(box.north) - y(center.lat)).toBeGreaterThan(200); expect(405 + y(box.south) - y(center.lat)).toBeLessThan(810); expect(720 + (box.west - center.lon) / 360 * world).toBeGreaterThan(0);
    expect(flatAt({ lat: 10, lon: 20 }, 4, SIZE).center.lon).toBeCloseTo(20, 6);
  });
  it('leaves out what lies across an ocean, and keeps the islands close by', () => {
    const square = (west: number, south: number, side: number) => [[[west, south], [west + side, south], [west + side, south + side], [west, south + side], [west, south]]];
    const box = mainland({ type: 'MultiPolygon', coordinates: [square(0, 42, 8), square(9, 41, 2), square(-54, 2, 4)] } as unknown as GeoOutline); expect(box).toEqual({ west: 0, south: 41, east: 11, north: 50 });
  });
  it('measures a drawn shape by its own edges', () => { expect(shapeBox('M100 200L300 200L300 650Z')).toEqual({ west: 100, south: 200, east: 300, north: 650 }); expect(shapeBox('')).toBeNull(); });
});
