import type { GeoAnswer, GeoPlay, GeoPlayValue } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { borderPair, COUNTRIES, type CountryShapesFile } from '@party/contracts';
import shapesFile from '@party/contracts/data/countries.topo.json';
import { mapShapes } from '../../src/maps/countries.js';
import { countryInSentence } from '../../src/minigames/where-in-the-world/country-words.js';
import { borderBox, neighboursOf, paintEdge, tapScene, type Answered, type SceneInput } from '../../src/minigames/where-in-the-world/tap-scene.js';
import { counts, heatOf, howClose, phoneWords, tapTitle } from '../../src/minigames/where-in-the-world/tap-words.js';
import { apart, besideSpot, fan, fanSpot, PIN_HIGH } from '../../src/results/map/fan.js';
import { fitView, onScreen, type Box, type MapView, type Size } from '../../src/results/map/map-fit.js';

const size: Size = { width: 1440, height: 810 }; const free: Box = { left: 64, top: 190, right: 1376, bottom: 640 }; const file = shapesFile as unknown as CountryShapesFile; const { shapes } = mapShapes(file, 'hi');
const outlineOf = (code: string) => shapes.find(shape => shape.code === code)?.outline; const nameOf = (code: string) => COUNTRIES.find(country => country.code === code)?.names.en ?? 'The Sahara';
const people = (geos: GeoPlayValue[], value = 0): Answered[] => geos.map((geo, index) => ({ id: `p${index}`, did: { geo, value }, big: geos.length <= 6 || index < 5 }));
const scene = (play: GeoPlay, more: Partial<SceneInput>) => tapScene({ play, size, flat: play !== 'hot-cold', scale: 1, free, corner: null, people: [], target: undefined, code: null, pair: null, codes: undefined, outlineOf, nameOf, foundText: () => '3 of 4', ...more })!;
/** Every face whole between the title and the row. */
const seen = (view: MapView, flat: boolean, faces: readonly { at: { lat: number; lon: number }; width: number }[]) => faces.every(({ at, width }) => { const { x, y, visible } = onScreen(view, size, flat, at); return visible && x - width / 2 > free.left - 6 && x + width / 2 < free.right + 6 && y - width * PIN_HIGH > free.top - 8 && y < free.bottom + 8; });

describe('faces on one spot', () => {
  it.each([1, 2, 3, 6, 30])('stand beside each other, not on each other (%i)', count => {
    const widths = Array.from({ length: count }, (_, index) => index < 5 ? 74 : 44); const places = fan(widths);
    for (let a = 0; a < count; a++) for (let b = 0; b < a; b++) expect(Math.abs(places[a]!.x - places[b]!.x) >= Math.min(widths[a]!, widths[b]!) - .01 || Math.abs(places[a]!.y - places[b]!.y) >= Math.min(widths[a]!, widths[b]!) - .01).toBe(true);
  });
  it('leaves room for a flag under them', () => { for (const { y } of fan([88, 88, 88, 57, 57], 42)) expect(y).toBeLessThanOrEqual(-42); });
  it('finds the place on earth beside a spot, on the globe and flat', () => {
    for (const flat of [true, false]) { const view: MapView = { camera: { center: { lat: 10, lon: 175 }, zoom: 3 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } }; const from = onScreen(view, size, flat, { lat: 20, lon: -178 }); const at = onScreen(view, size, flat, besideSpot(view, size, flat, { lat: 20, lon: -178 }, { x: -120, y: 60 })); expect(at.x - from.x).toBeCloseTo(-120, 0); expect(at.y - from.y).toBeCloseTo(60, 0); }
  });
  it('takes the room of the whole group', () => { const spot = fanSpot({ lat: 0, lon: 0 }, [50, 50], fan([50, 50])); expect(spot.side).toBe(50); expect(spot.up).toBeGreaterThan(50 * PIN_HIGH); });
  it('moves names off each other and off the faces', () => {
    const boxes = apart(Array.from({ length: 6 }, (_, index) => ({ x: 500 + index * 8, y: 400, width: 110, height: 40 })), free, 4, [{ x: 500, y: 330, width: 80, height: 96 }]);
    for (let a = 0; a < 6; a++) for (let b = 0; b < a; b++) expect(Math.abs(boxes[a]!.x - boxes[b]!.x) >= 110 || Math.abs(boxes[a]!.y - boxes[b]!.y) >= 40).toBe(true);
  });
});

describe('where everything stands on a tap game’s result', () => {
  it('shows the country and every face, however many tapped the same one', () => {
    for (const list of [['COL', 'COL', 'ECU', 'BOL'], Array(30).fill('COL') as string[], ['COL', 'PER', 'JPN'], ['COL']]) { const { view, faces } = scene('flag', { code: 'COL', people: people(list.map(country => ({ country, steps: 0 }))) }); expect(faces).toHaveLength(list.length); expect(seen(view, true, faces)).toBe(true); }
  });
  it('keeps the corner with the flag free', () => {
    const corner = { right: 350, bottom: 410 }; const { view, faces } = scene('flag', { code: 'COL', corner, people: people([{ country: 'COL' }, { country: 'MEX' }, { country: 'BRA' }]) });
    for (const { at, width } of faces) { const { x, y } = onScreen(view, size, true, at); expect(x - width / 2 < corner.right && y - width * PIN_HIGH < corner.bottom).toBe(false); }
  });
  it('gives every neighbour its number on the screen, without covering another', () => {
    for (const code of ['DEU', 'CHN', 'LUX', 'PRT', 'RUS', 'ZAF']) { const { view, names } = scene('neighbours', { code }); expect(names.length).toBeGreaterThan(neighboursOf(code).length * .7); expect(names[0]!.text).toBe(nameOf(code));
      const spots = names.map(name => onScreen(view, size, true, name.at)); spots.forEach((spot, a) => { expect(spot.x > free.left && spot.x < free.right && spot.y > free.top && spot.y < free.bottom).toBe(true); for (let b = 1; b < a; b++) expect(Math.abs(spot.x - spots[b]!.x) > 100 || Math.abs(spot.y - spots[b]!.y) > 38).toBe(true); }); }
  });
  it('comes close to the border and puts faces at both ends of it', () => {
    const pair = borderPair(file.hi, 'FRA', 'ESP')!; const line = [[43.4, -1.8], [42.4, 3.2]] as [number, number][]; const { view, faces, names } = scene('border', { pair, codes: ['FRA', 'ESP'], people: people([{ line }, { line: [...line].reverse() }]) });
    const box = borderBox(pair); const wide = onScreen(view, size, true, { lat: 43, lon: box.east }).x - onScreen(view, size, true, { lat: 43, lon: box.west }).x; expect(wide).toBeGreaterThan(400); expect(faces[0]!.at.lon).not.toBeCloseTo(faces[1]!.at.lon, 0); expect(names.map(name => name.text)).toEqual(['France', 'Spain']); expect(seen(view, true, faces)).toBe(true);
  });
  it('puts whoever found the city over its flag, and leaves the others where they tapped last', () => {
    const target = { kind: 'spot', at: { lat: -1.29, lon: 36.82 }, name: 'Nairobi' } as GeoAnswer; const last = { lat: 10, lon: 10 }; const { view, faces } = scene('hot-cold', { target, people: people([{ probes: [{ lat: 14, lon: -17 }, { lat: -1, lon: 36 }], found: true, taps: 2 }, { probes: [{ lat: -1, lon: 37 }], found: true, taps: 1 }, { probes: [last], found: false }]) });
    const city = onScreen(view, size, false, target.at); expect(faces.slice(0, 2).every(face => onScreen(view, size, false, face.at).y < city.y - 35)).toBe(true); expect(faces[2]!.at).toEqual(last); expect(seen(view, false, faces)).toBe(true);
  });
  it('finds a place at the edge of a painting that is on the screen, or none', () => {
    const view: MapView = { camera: { center: { lat: 0, lon: 0 }, zoom: 3 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } }; expect(paintEdge([[0, 0, 100], [0, -10, 100], [-3, -10, 100]], view, size, true, free)).toEqual({ lat: -3, lon: -10 }); expect(paintEdge([[80, 170, 100]], view, size, true, free)).toBeNull();
  });
});

describe('what a tap game’s result says', () => {
  const found = (taps: number) => ({ value: taps, geo: { probes: [{ lat: 0, lon: 0 }], found: true, taps } }); const picks = (right: number) => ({ value: 9 - right, geo: { picks: [{ code: 'FRA', ms: 1 }], right, total: 9 } });
  it('names one, several or nobody', () => {
    expect(tapTitle('flag', ['Mila'], null, 'Colombia', true, 0)).toBe('It’s Colombia!'); expect(tapTitle('flag', [], null, 'Colombia', false, 0)).toBe('Nobody tapped a country');
    expect(tapTitle('neighbours', ['Mila'], picks(9), 'Germany', true, 9)).toBe('Mila found all 9'); expect(tapTitle('neighbours', ['Mila', 'Sam'], picks(7), 'Germany', true, 9)).toBe('Two found 7 of 9'); expect(tapTitle('neighbours', ['Mila'], { value: 0, geo: { right: 1, total: 1 } }, 'Portugal', true, 1)).toBe('Mila found it'); expect(tapTitle('neighbours', [], null, 'Germany', true, 9)).toBe('Nobody found a neighbour');
    expect(tapTitle('hot-cold', ['Mila'], found(4), 'Nairobi', true, 0)).toBe('Mila found Nairobi in 4'); expect(tapTitle('hot-cold', ['Mila', 'Sam', 'Joris'], found(2), 'Nairobi', true, 0)).toBe('Three found Nairobi in 2'); expect(tapTitle('hot-cold', [], null, 'Nairobi', true, 0)).toBe('Nobody found Nairobi');
    expect(tapTitle('border', ['Mila', 'Sam'], null, '', true, 0)).toBe('Nobody drew a line'); expect(tapTitle('paint', ['Mila'], { value: 140, geo: { paint: [[0, 0, 100]] } }, 'The Sahara', true, 0)).toBe('Mila painted it best');
  });
  it('says how close, and gives no crown for nothing', () => {
    const tap = (steps: number) => ({ value: steps, geo: { country: 'FRA', steps } }); expect([0, 1, 2, 99].map(steps => howClose('flag', tap(steps), 0))).toEqual(['Right', 'Next door', '2 away', 'Far off']); expect(howClose('flag', { value: null, geo: null }, 0)).toBe('No tap'); expect(counts('flag', tap(99))).toBe(false); expect(counts('flag', tap(2))).toBe(true);
    // A line that is only a dot; a painting that is as much outside as inside.
    expect(howClose('border', { value: 200_160, geo: { line: [[1, 1], [1, 1]] } }, 0)).toBe('No line'); expect(counts('paint', { value: 1000, geo: { paint: [[0, 0, 100]], share: 500, outside: 500 } })).toBe(false); expect(howClose('paint', { value: 140, geo: { paint: [[0, 0, 100]], share: 900, outside: 40 } }, 0)).toBe('86% right');
  });
  it('tells a phone what it did', () => {
    const place = { name: 'Netherlands', asked: 'the Netherlands' }; expect(phoneWords('flag', { value: 0, geo: { country: 'NLD', steps: 0 } }, place, 0, 0)).toEqual({ title: 'It’s the Netherlands!', fact: 'You knew it' }); expect(phoneWords('neighbours', picks(9), place, 9, 0).title).toBe('You found them all!');
    expect(phoneWords('hot-cold', found(1), { name: 'Nairobi', asked: 'Nairobi' }, 0, 0)).toEqual({ title: 'You found Nairobi!', fact: 'In one tap' }); expect(phoneWords('border', { value: 380, geo: { line: [[1, 1], [2, 2]] } }, place, 0, 400).title).toBe('So close!'); expect(phoneWords('border', { value: null, geo: null }, place, 0, 400)).toEqual({ title: 'This is the border', fact: 'No line this time' }); expect(phoneWords('paint', { value: null, geo: null }, { name: 'the Sahara', asked: 'the Sahara' }, 0, 0)).toEqual({ title: 'The Sahara', fact: 'No painting this time' });
  });
  it('gives a country the article it needs', () => { expect([countryInSentence('NLD', 'en'), countryInSentence('GBR', 'nl'), countryInSentence('USA', 'de'), countryInSentence('BHS', 'en'), countryInSentence('COL', 'de'), countryInSentence('TUR', 'de')]).toEqual(['the Netherlands', 'het Verenigd Koninkrijk', 'die Vereinigten Staaten', 'the Bahamas', 'Kolumbien', 'die Türkei']); });
  it('colours the taps from cold to hot', () => { expect(heatOf([6000, 4000, 2800, 20])).toEqual(['#4c9be8', '#f2c230', '#f2a030', '#f2a030']); });
});

it('lets no face cover another, also with taps in countries next to each other', () => {
  const { view, faces } = scene('flag', { code: 'COL', people: people(['COL', 'COL', 'ECU', 'PER', 'BRA', 'VEN', 'BOL', 'MEX', 'PAN'].map(country => ({ country }))) });
  const spots = faces.map(face => ({ ...onScreen(view, size, true, face.at), width: face.width })); spots.forEach((a, index) => spots.slice(0, index).forEach(b => expect(Math.abs(a.x - b.x) + 2 >= (a.width + b.width) / 2 || Math.abs((a.y - a.width * PIN_HIGH / 2) - (b.y - b.width * PIN_HIGH / 2)) + 2 >= (a.width + b.width) / 2 * PIN_HIGH).toBe(true)));
});

it('finds a view on a small phone, where a flat map cannot be moved up or down', () => {
  const phone = { width: 320, height: 568 }; const room: Box = { left: 20, top: 118, right: 300, bottom: 250 }; const corner = (lat: number, lon: number) => ({ at: { lat, lon }, up: 12, down: 12, side: 12 }); const spots = [corner(15, -16), corner(33, 36)];
  const view = fitView(spots, room, phone, true, 2)!; expect(view).not.toBeNull(); for (const { at } of spots) { const { x, y } = onScreen(view, phone, true, at); expect(x > room.left && x < room.right && y > room.top && y < room.bottom).toBe(true); }
});

it('keeps thirty faces off each other and each one near the country it tapped', () => {
  const tapped = Array.from({ length: 30 }, (_, index) => ['COL', 'COL', 'ECU', 'BOL', 'PER', 'BRA', 'ARG', 'VEN', 'MEX'][index % 9]!).sort((a, b) => Number(b === 'COL') - Number(a === 'COL'));
  const { view, faces } = scene('flag', { code: 'COL', people: people(tapped.map(country => ({ country }))) }); const label = (code: string) => onScreen(view, size, true, scene('flag', { code }).names[0]!.at);
  const spots = faces.map(face => ({ ...onScreen(view, size, true, face.at), width: face.width })); expect(seen(view, true, faces)).toBe(true);
  spots.forEach((a, index) => spots.slice(0, index).forEach(b => expect(Math.abs(a.x - b.x) + 2 >= (a.width + b.width) / 2 || Math.abs((a.y - a.width * PIN_HIGH / 2) - (b.y - b.width * PIN_HIGH / 2)) + 2 >= (a.width + b.width) / 2 * PIN_HIGH).toBe(true)));
  spots.slice(0, 5).forEach(spot => { const country = label('COL'); expect(Math.hypot(spot.x - country.x, spot.y - country.y)).toBeLessThan(150); });
});
