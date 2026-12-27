import { COUNTRIES, geoDistanceKm, type BorderPair, type GeoAnswer, type GeoOutline, type GeoPlay, type GeoPoint } from '@party/contracts';
import { apart, besideSpot, fan, fanSpot, PIN_HIGH, settle, type NameBox } from '../../results/map/fan.js';
import { fitClear, onScreen, type Box, type MapView, type Size, type Spot } from '../../results/map/map-fit.js';
import { seenPart } from '../../results/map/seen-part.js';
import { mainland, type GeoBox } from '../../while-playing/map-camera.js';
import { isCountryPlay, type Did } from './tap-words.js';

// Where everything of a tap or drawing game's result is on the shared screen (page 74): the camera, the faces and the names. No map
// and no DOM: tested with numbers.

/** Somebody with an answer on the map, best first. `big`: their face stands out. */
export interface Answered { id: string; did: Did; big: boolean }
export interface ScenePlace { id: string; at: GeoPoint; width: number }
/** A name on the map, or how many found a neighbour. */
export interface SceneName { id: string; at: GeoPoint; text: string; size: number; count?: boolean }
export interface SceneInput { play: GeoPlay; size: Size; flat: boolean; /** Pixels per board unit. */ scale: number; free: Box; /** A picture in the corner, which nothing may stand under: its right and bottom edge. */ corner: { right: number; bottom: number } | null;
  people: readonly Answered[]; target: GeoAnswer | undefined; code: string | null; pair: BorderPair | null; codes: readonly [string, string] | undefined; outlineOf: (code: string) => GeoOutline | undefined; nameOf: (code: string) => string; /** The words on a neighbour. */ foundText: (code: string) => string | null }
export interface Scene { view: MapView; faces: ScenePlace[]; names: SceneName[]; /** Too small to see from here: the flag stands on it. */ tiny: boolean }

/** A face's pin on the board, a small one, and one in a crowd on one country. */
const PIN: Partial<Record<GeoPlay, number>> = { flag: 74, shape: 74, border: 80, 'hot-cold': 88 }; const SMALL = 57; const TINY = 44; const CROWD = 12;
export const labelOf = (code: string): GeoPoint | null => COUNTRIES.find(country => country.code === code)?.label ?? null;
export const neighboursOf = (code: string | null): string[] => code ? COUNTRIES.find(country => country.code === code)?.neighbours ?? [] : [];
const corners = ({ west, south, east, north }: GeoBox, room: number): Spot[] => [[south, west], [north, west], [south, east], [north, east]].map(([lat, lon]) => ({ at: { lat: lat!, lon: lon! }, up: room, down: room, side: room }));
const toY = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * Math.PI / 360)) / Math.PI) / 2;
/** Km per pixel at which a box is at most so large on the screen, and never closer than `least`. */
const closest = (box: GeoBox, wide: number, high: number, least: number) => Math.max(least, 40_030 / Math.min(wide / Math.max(1e-6, (box.east - box.west) / 360), high / Math.max(1e-6, toY(box.south) - toY(box.north))));
/** The part of a neighbour that lies around the country itself: of a very large one not all of it. */
function around(box: GeoBox, home: GeoBox): GeoBox | null {
  const x = Math.max(1.5, (home.east - home.west) * .5); const y = Math.max(1.2, (home.north - home.south) * .35); const part = { west: Math.max(box.west, home.west - x), east: Math.min(box.east, home.east + x), south: Math.max(box.south, home.south - y), north: Math.min(box.north, home.north + y) };
  return part.west < part.east && part.south < part.north ? part : null;
}

/** The border with land of both countries around it: the whole of Spain would leave the lines too small to compare. */
export function borderBox({ border }: BorderPair): GeoBox {
  const longest = Math.max(...border.map(line => line.length)); const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  // Specks far from the rest (an island two countries share) are not what was drawn.
  for (const line of border) if (line.length >= longest / 10) for (const [lon, lat] of line) { box.west = Math.min(box.west, lon); box.east = Math.max(box.east, lon); box.south = Math.min(box.south, lat); box.north = Math.max(box.north, lat); }
  const flat = Math.cos((box.south + box.north) / 2 * Math.PI / 180); const reach = Math.max((box.east - box.west) * flat, box.north - box.south) * .28; return { west: box.west - reach / flat, east: box.east + reach / flat, south: box.south - reach, north: box.north + reach };
}

export function tapScene(input: SceneInput): Scene | null {
  const { play, size, flat, scale: s, free, people, target, code, pair, codes, outlineOf, nameOf } = input; const pin = PIN[play] ?? 0; const widthOf = ({ big }: Answered) => (big ? pin : SMALL) * s; const faceSpot = (at: GeoPoint, width: number): Spot => ({ at, up: width * PIN_HIGH + 2, down: 5 * s, side: width / 2 });
  const outline = code ? outlineOf(code) : target && target.kind !== 'spot' ? target.outline : undefined; const box = outline ? mainland(outline) : null;
  const look = (keep: readonly Spot[], others: readonly Spot[], km: number) => fitClear(keep, others, free, input.corner, size, flat, km / s);
  const pill = (text: string, letters: number) => ({ width: ([...text].length * letters * .56 + 48) * s, height: (letters + 18) * s });

  if (isCountryPlay(play)) {
    if (!box || !code) return null; const label = labelOf(code) ?? { lat: (box.south + box.north) / 2, lon: (box.west + box.east) / 2 };
    const tapped = new Map<string, Answered[]>(); for (const person of people) { const country = person.did.geo?.country; if (country && labelOf(country)) tapped.set(country, [...tapped.get(country) ?? [], person]); }
    const groups = [...tapped].map(([country, list]) => {
      const widths = list.map(person => list.length > CROWD && !person.big ? TINY * s : widthOf(person)); const places = fan(widths); const at = labelOf(country)!; return { country, list, widths, places, at, spot: fanSpot(at, widths, places) }; });
    const own = groups.find(group => group.country === code); const view = look([...corners(box, 8 * s), ...(own ? [own.spot] : [])], groups.filter(group => group !== own).map(group => group.spot), closest(box, 420, 300, .5)); if (!view) return null;
    const [low, high] = [onScreen(view, size, flat, { lat: box.south, lon: box.west }), onScreen(view, size, flat, { lat: box.north, lon: box.east })];
    const order = new Map(people.map((person, index) => [person.id, index]));
    return { view, faces: clear(groups.flatMap(({ list, widths, places, at }) => list.map((person, index) => ({ id: person.id, at: besideSpot(view, size, flat, at, places[index]!), width: widths[index]! }))).sort((a, b) => order.get(a.id)! - order.get(b.id)!), input, view),
      names: people.length ? [] : [{ id: code, at: label, text: nameOf(code), size: 36 }], tiny: Math.max(Math.abs(low.x - high.x), Math.abs(low.y - high.y)) < 26 * s };
  }
  if (play === 'neighbours') {
    if (!box || !outline || !code) return null; const near = neighboursOf(code); const parts = near.flatMap(neighbour => { const shape = outlineOf(neighbour); const part = shape && around(mainland(shape), box); return part ? [part] : []; });
    const all = parts.reduce((sum, part) => ({ west: Math.min(sum.west, part.west), east: Math.max(sum.east, part.east), south: Math.min(sum.south, part.south), north: Math.max(sum.north, part.north) }), box); const view = look(corners(all, 4 * s), [], closest(box, 560, 330, .25)) ?? look(corners(box, 4 * s), [], 1); if (!view) return null;
    const mark = (id: string, shape: GeoOutline | undefined, text: string | null, letters: number, count: boolean) => { const spot = shape && text !== null ? seenPart(shape, labelOf(id), view, size, flat, free) : null; return spot && text !== null ? [{ id, text, size: letters, count, ...spot, ...(count ? { width: ([...text].length * 13 + 32) * s, height: 40 * s } : pill(text, letters)) }] : []; };
    const marks = [...mark(code, outline, nameOf(code), 36, false), ...near.flatMap(neighbour => mark(neighbour, outlineOf(neighbour), input.foundText(neighbour), 26, true))];
    return { view, faces: [], names: placed(marks, input, view), tiny: false };
  }
  if (play === 'border') {
    if (!pair || !codes) return null; const box = borderBox(pair);
    // One face at this end, the next at the other: then fewer stand on each other.
    const line = pair.border.flat(); const wide = (line.reduce((most, [lon]) => Math.max(most, lon), -Infinity) - line.reduce((least, [lon]) => Math.min(least, lon), Infinity)) * Math.cos((box.south + box.north) / 2 * Math.PI / 180) >= line.reduce((most, [, lat]) => Math.max(most, lat), -Infinity) - line.reduce((least, [, lat]) => Math.min(least, lat), Infinity);
    const loose = people.map((person, index) => { const drawn = person.did.geo!.line!; const [a, b] = [drawn[0]!, drawn.at(-1)!].sort((one, two) => wide ? two[1] - one[1] : two[0] - one[0]); const [lat, lon] = index % 2 ? b! : a!; return { id: person.id, at: { lat, lon }, width: widthOf(person) }; });
    const view = look(corners(box, 6 * s), loose.map(end => faceSpot(end.at, end.width)), .8); if (!view) return null; const ends = clear(loose, input, view);
    const names = codes.flatMap(country => { const shape = outlineOf(country); const text = nameOf(country); const spot = shape ? seenPart(shape, null, view, size, flat, free) : null; return spot ? [{ id: country, text, size: 34, count: false, ...spot, ...pill(text, 34) }] : []; });
    return { view, faces: ends, names: placed(names, input, view, ends.map(({ at, width }) => { const { x, y } = onScreen(view, size, flat, at); return { x, y: y - width * PIN_HIGH / 2, width, height: width * PIN_HIGH }; })), tiny: false };
  }
  if (play === 'hot-cold') {
    if (!target) return null; const found = people.filter(person => person.did.geo?.found); const best = found[0]; const widths = found.map(person => found.length > CROWD && !person.big ? TINY * s : widthOf(person)); const places = fan(widths, 42 * s); const spot = fanSpot(target.at, widths, places);
    const rest = people.flatMap(person => { const at = person.did.geo?.found ? null : person.did.geo?.probes?.at(-1); return at ? [{ id: person.id, at, width: widthOf(person) }] : []; }); const dots = (best?.did.geo?.probes ?? []).slice(0, -1).map(at => ({ at, up: 20 * s, down: 20 * s, side: 20 * s }));
    const ring = [0, 90, 180, 270].map(turn => ({ at: { lat: target.at.lat + 9 * Math.cos(turn * Math.PI / 180), lon: target.at.lon + 9 * Math.sin(turn * Math.PI / 180) }, up: 0, down: 0, side: 0 }));
    const view = look([{ ...spot, down: 42 * s, side: Math.max(spot.side, 60 * s) }, ...ring], [...dots, ...rest.map(face => faceSpot(face.at, face.width))], 4); if (!view) return null;
    return { view, faces: clear([...found.map((person, index) => ({ id: person.id, at: besideSpot(view, size, flat, target.at, places[index]!), width: widths[index]! })), ...rest], input, view), names: [], tiny: true };
  }
  if (!box || !outline) return null; const view = look(corners(box, 20 * s), [], closest(box, 960, 420, .5)); if (!view) return null; const spot = seenPart(outline, target!.at, view, size, flat, free); const text = nameOf('');
  return { view, faces: [], names: spot && text ? [{ id: 'area', at: placeOf(input, view, spot), text, size: 36 }] : [], tiny: false };
}
const placeOf = ({ size, flat }: SceneInput, view: MapView, spot: { x: number; y: number }) => { const middle = onScreen(view, size, flat, view.camera.center); return besideSpot(view, size, flat, view.camera.center, { x: spot.x - middle.x, y: spot.y - middle.y }); };
/** Faces that would cover each other moved off each other, the best ones first. */
function clear(faces: readonly ScenePlace[], { size, flat, free, scale }: SceneInput, view: MapView): ScenePlace[] {
  const spots = faces.map(({ at }) => onScreen(view, size, flat, at)); const boxes = settle(faces.map(({ width }, index) => ({ x: spots[index]!.x, y: spots[index]!.y - width * PIN_HIGH / 2, width, height: width * PIN_HIGH })), free, 6 * scale);
  return faces.map((face, index) => { const x = boxes[index]!.x - spots[index]!.x; const y = boxes[index]!.y + face.width * PIN_HIGH / 2 - spots[index]!.y; return Math.hypot(x, y) < 1 ? face : { ...face, at: besideSpot(view, size, flat, face.at, { x, y }) }; });
}
/** Names off each other, as spots of the map. */
const placed = (names: readonly (NameBox & { id: string; text: string; size: number; count: boolean })[], input: SceneInput, view: MapView, faces: readonly NameBox[] = []): SceneName[] => { const spots = apart(names, input.free, 4, faces); return names.map(({ id, text, size, count }, index) => ({ id, text, size, count, at: placeOf(input, view, spots[index]!) })); };

/** Where the painter's face stands: at the bottom left edge of the painting, on the part of it that is on the screen. */
export function paintEdge(dots: readonly (readonly [number, number, number])[], view: MapView, size: Size, flat: boolean, free: Box): GeoPoint | null {
  let best: GeoPoint | null = null; let most = -Infinity;
  for (const [lat, lon] of dots) { const { x, y, visible } = onScreen(view, size, flat, { lat, lon }); if (!visible || x < free.left + 40 || x > free.right - 40 || y < free.top + 110 || y > free.bottom - 6) continue; const far = y * .45 - x; if (far > most) { most = far; best = { lat, lon }; } }
  return best;
}
/** How far every tap was from the place, in km. */
export const tapKms = (probes: readonly GeoPoint[], target: GeoPoint) => probes.map(at => geoDistanceKm(at, target));
