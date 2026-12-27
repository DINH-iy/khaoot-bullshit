import type { GeoOutline, GeoPoint } from '@party/contracts';
import type { MapCamera, Padding } from '../maps/types.js';

// Where the live map of a map round looks while it fills the shared screen (canvas page 64). No DOM: tested with numbers.
// The camera never comes from the answer: a place asked by its name shows the same globe for every place.

export interface Size { width: number; height: number }
/** The board every place on the shared screen is measured on. */
const BOARD = { width: 1440, height: 810 };
/** One world at zoom 0 is this many pixels wide (MapLibre's own number, the simple map's too). */
const TILE = 512;
const MAX_LAT = 85;
const toY = (lat: number) => { const phi = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI / 180; return (1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2; };
const toLat = (y: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
const wrap = (lon: number) => ((lon + 540) % 360 + 360) % 360 - 180;

/** How many screen pixels a board pixel is: the board always fits in the screen whole. */
export const boardScale = ({ width, height }: Size) => Math.min(width / BOARD.width, height / BOARD.height);

export interface GlobePlace { /** Its middle and radius on the board. */ x: number; y: number; radius: number; start: GeoPoint }
/** The globe on its own; to the right of a flag; larger where the question is about a number. The starts are fixed: they say nothing. */
export const GLOBES = {
  whole: { x: 720, y: 560, radius: 420, start: { lat: 22, lon: 10 } },
  beside: { x: 1010, y: 520, radius: 400, start: { lat: 10, lon: -55 } },
  large: { x: 720, y: 640, radius: 560, start: { lat: 22, lon: 10 } },
} as const satisfies Record<string, GlobePlace>;
/** The camera and the room kept free that put the globe there; the map's centre is the middle of what is not kept free. */
export function globeView(place: GlobePlace, size: Size): { camera: MapCamera; padding: Padding } {
  const scale = boardScale(size); const x = size.width / 2 + (place.x - BOARD.width / 2) * scale; const y = size.height / 2 + (place.y - BOARD.height / 2) * scale;
  const side = (at: number, whole: number) => at * 2 >= whole ? [Math.round(at * 2 - whole), 0] as const : [0, Math.round(whole - at * 2)] as const;
  const [left, right] = side(x, size.width); const [top, bottom] = side(y, size.height);
  // Seen from one and a half screens above it (MapLibre's camera) a ball looks smaller than it is, so it is made larger.
  return { camera: { center: { ...place.start }, zoom: globeZoom(place.radius * scale, size.height, place.start.lat) }, padding: { top, right, bottom, left } };
}
/** The zoom at which the globe is seen with this radius on a map this high. */
export function globeZoom(seen: number, height: number, lat: number): number {
  const eye = height * 1.5; const real = seen * (seen / eye + Math.hypot(seen / eye, 1));
  // The globe is as large as the flat world at its middle's latitude would be, so further north it grows.
  return Math.log2(real * 2 * Math.PI * Math.cos(lat * Math.PI / 180) / TILE);
}
/** The whole globe on a phone (canvas page 68): from edge to edge. The same for every place, so it says nothing. */
export const phoneGlobeZoom = ({ width, height }: Size, lat: number) => globeZoom(Math.min(width * .52, height * .42), height, lat);

/** The same globe under a question with a picture that ends at `above`: as large as fits between it and the button at the bottom, which it may slip behind a little. */
export function phoneGlobe(size: Size, lat: number, above: number): { zoom: number; /** Room kept free above it. */ top: number } {
  if (!above) return { zoom: phoneGlobeZoom(size, lat), top: 0 };
  const gap = 12; const radius = Math.max(size.width * .3, Math.min(size.width * .52, (size.height - above - gap - 40) / 2));
  return { zoom: globeZoom(radius, size.height, lat), top: Math.max(0, Math.round(2 * (above + gap + radius) - size.height)) };
}

/** The slow turn of the globe: about four minutes for once around, eastward. */
export const TURN_DEGREES_PER_S = 1.5;
export const turned = (start: GeoPoint, seconds: number): GeoPoint => ({ lat: start.lat, lon: wrap(start.lon + seconds * TURN_DEGREES_PER_S) });

/** How long the globe has turned when its middle is there. */
export const secondsTurned = (start: GeoPoint, at: GeoPoint) => ((at.lon - start.lon) % 360 + 360) % 360 / TURN_DEGREES_PER_S;

/** A flat map with `at` on a spot of the screen (shares of it). */
export function flatAt(at: GeoPoint, zoom: number, size: Size, spot: { x: number; y: number } = { x: .5, y: .5 }): MapCamera {
  const world = TILE * 2 ** zoom;
  return { center: { lon: wrap(at.lon - (spot.x - .5) * size.width / world * 360), lat: toLat(toY(at.lat) - (spot.y - .5) * size.height / world) }, zoom };
}
/** The whole world across the screen, a little higher than its middle: nobody lives at the South Pole. */
export const wholeWorld = (size: Size): MapCamera => ({ center: { lat: 25, lon: 10 }, zoom: Math.log2(Math.max(size.width, size.height) / TILE) });

/** What a phone shows of two neighbours (Draw the border): both whole; beside one as large as Russia the smaller one with a good part of the other all around it, so where the picture ends says nothing about the border. */
export function pairBox(outline: GeoOutline, [low, high]: readonly [GeoPoint, GeoPoint]): GeoBox {
  const both = mainland(outline); if (both.east - both.west <= 60) return both;
  const wide = (high.lon - low.lon) * .35; const tall = (high.lat - low.lat) * .35;
  return { west: Math.max(both.west, low.lon - wide), east: Math.min(both.east, high.lon + wide), south: Math.max(both.south, low.lat - tall), north: Math.min(both.north, high.lat + tall) };
}
export interface GeoBox { west: number; south: number; east: number; north: number }
/** A flat map with the whole box under the question. */
export function flatBox(box: GeoBox, size: Size, most: number): MapCamera {
  const free = { top: size.height * .29, bottom: size.height * .08, side: size.width * .08 };
  const wide = Math.max(1e-6, (box.east - box.west) / 360); const tall = Math.max(1e-6, toY(box.south) - toY(box.north));
  const zoom = Math.min(most + Math.log2(Math.max(.2, boardScale(size))), Math.log2(Math.min((size.width - free.side * 2) / wide, (size.height - free.top - free.bottom) / tall) / TILE));
  const middle = { lon: (box.west + box.east) / 2, lat: toLat((toY(box.south) + toY(box.north)) / 2) };
  return flatAt(middle, zoom, size, { x: .5, y: (free.top + (size.height - free.top - free.bottom) / 2) / size.height });
}

const ringArea = (ring: readonly (readonly number[])[]) => { let sum = 0; for (let index = 1; index < ring.length; index++) sum += ring[index - 1]![0]! * ring[index]![1]! - ring[index]![0]! * ring[index - 1]![1]!; return Math.abs(sum / 2); };
/** The country without what lies far from it: France without Guiana, the United States without Hawaii. */
export function mainland(outline: GeoOutline): GeoBox {
  const rings = (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates).map(polygon => polygon[0]!).filter(ring => ring.length > 2);
  const boxes = rings.map(ring => { let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity; for (const [lon, lat] of ring) { west = Math.min(west, lon!); east = Math.max(east, lon!); south = Math.min(south, lat!); north = Math.max(north, lat!); } return { west, south, east, north, area: ringArea(ring) }; }).sort((a, b) => b.area - a.area);
  const [main, ...rest] = boxes; if (!main) return { west: -30, south: -30, east: 50, north: 60 };
  const box: GeoBox = { west: main.west, south: main.south, east: main.east, north: main.north }; const reach = Math.max(4, (main.east - main.west + main.north - main.south) / 4);
  // Islands of some size close by belong in the picture; a speck or a piece across an ocean does not.
  for (const piece of rest) if (piece.area > main.area * .02 && piece.west < main.east + reach && piece.east > main.west - reach && piece.south < main.north + reach && piece.north > main.south - reach) { box.west = Math.min(box.west, piece.west); box.east = Math.max(box.east, piece.east); box.south = Math.min(box.south, piece.south); box.north = Math.max(box.north, piece.north); }
  return box;
}

/** The part of a drawn shape's 1000 × 1000 box it really fills, so it can be as large as the screen allows. Null: no numbers in it. */
export function shapeBox(path: string): GeoBox | null {
  const numbers = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []; if (numbers.length < 6) return null;
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  for (let index = 0; index + 1 < numbers.length; index += 2) { box.west = Math.min(box.west, numbers[index]!); box.east = Math.max(box.east, numbers[index]!); box.south = Math.min(box.south, numbers[index + 1]!); box.north = Math.max(box.north, numbers[index + 1]!); }
  return box;
}

// Where the map of a round looked last, for the screen that comes after it (page 60): the result starts from there, so nothing jumps.
export interface LastView extends MapCamera { padding: Padding; flat: boolean }
let last: { stageId: string; view: LastView } | null = null;
export const rememberView = (stageId: string, view: LastView) => { last = { stageId, view }; };
export const lastView = (stageId: string): LastView | null => last?.stageId === stageId ? last.view : null;
