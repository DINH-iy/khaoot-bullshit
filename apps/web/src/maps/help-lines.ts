import type { GeoPoint } from '@party/contracts';

// Lines to help in the fog of war (canvas page 69): which lines there are, where their names go and how long the scale is.
// No DOM: tested with numbers. Everything comes from the camera alone, never from the place that is asked.

type Spot = { x: number; y: number; visible: boolean };
type Project = (at: GeoPoint) => Spot;
export interface Box { x: number; y: number; width: number; height: number }

/** From the most to the least important: when two names do not fit beside each other, the first one stays. */
export const HELP_LATITUDES = [0, 30, 60, -30, -60] as const;
/** Every so many degrees a point, so a line curves with the globe. */
const STEP = 4;

const rad = (degrees: number) => degrees * Math.PI / 180;
/** How far two spots are apart on the ball, in degrees. */
export const turnBetween = (a: GeoPoint, b: GeoPoint) => Math.acos(Math.max(-1, Math.min(1, Math.sin(rad(a.lat)) * Math.sin(rad(b.lat)) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(a.lon - b.lon))))) * 180 / Math.PI;
/** How many degrees from its middle the globe ends on screen: a little less than 90, because you look at it from nearby. */
export function horizon(center: GeoPoint, project: Project): number {
  const middle = project(center); const down = center.lat > 0 ? -1 : 1; let far = 0; let edge = 90;
  for (let turn = 50; turn <= 90; turn += 1) { const spot = project({ lat: center.lat + down * turn, lon: center.lon }); const away = Math.hypot(spot.x - middle.x, spot.y - middle.y); if (!spot.visible || !(away > far)) break; far = away; edge = turn; }
  return edge;
}

/** One line around the world as the pieces that are on this side of the globe, from left to right on an upright map. */
export function helpLine(lat: number, center: GeoPoint, edge: number, project: Project): Spot[][] {
  const pieces: Spot[][] = []; let piece: Spot[] | null = null;
  // Not quite half a turn each way: on the flat map the spot opposite the middle is on both sides.
  for (let turn = -180; turn <= 180; turn += STEP) {
    const at = { lat, lon: center.lon + Math.max(-179.9, Math.min(179.9, turn)) };
    // What is behind the globe is not even asked of the map: that is most of the work on a slow phone.
    if (turnBetween(at, center) > edge) { piece = null; continue; }
    const spot = project(at); if (!spot.visible || !Number.isFinite(spot.x) || !Number.isFinite(spot.y)) { piece = null; continue; }
    if (!piece) pieces.push(piece = []);
    piece.push(spot);
  }
  return pieces;
}

/** On the flat map every line is straight and goes on past the date line: from edge to edge, also when the map is turned. */
export function flatLine(lat: number, middle: number, project: Project, width: number): Spot[][] {
  const a = project({ lat, lon: middle - 1 }); const b = project({ lat, lon: middle + 1 }); const across = b.x - a.x; const down = b.y - a.y;
  const length = Math.hypot(across, down); if (!(length > 0)) return [];
  const reach = (width + Math.hypot(a.x, a.y)) * 2 + 2000; const x = across / length; const y = down / length;
  return [[{ x: a.x - x * reach, y: a.y - y * reach, visible: true }, { x: a.x + x * reach, y: a.y + y * reach, visible: true }]];
}

const overlap = (a: Box, b: Box, gap: number) => a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

/** Where a line first passes `from` on its way right, the lowest one: that is the side of the globe that faces you. */
function atLeft(pieces: readonly Spot[][], from: number, height: number): Spot | null {
  let found: Spot | null = null;
  const take = (x: number, y: number) => { if (y >= 0 && y <= height && (!found || x < found.x - .5 || (Math.abs(x - found.x) <= .5 && y > found.y))) found = { x, y, visible: true }; };
  for (const piece of pieces) for (let index = 0; index < piece.length; index++) {
    const a = piece[index]!; if (a.x >= from) take(a.x, a.y);
    const b = piece[index + 1]; if (b && (a.x < from) !== (b.x < from)) take(from, a.y + (b.y - a.y) * (from - a.x) / (b.x - a.x));
  }
  return found;
}

/**
 * The place of every name that fits: on its line at the left edge of what is visible, off the parts of the screen in `taken` and
 * off each other. `from`: where the free part of the map starts (a phone on its side has the question at the left). `lines` in order of importance; a name without room is left out.
 */
export function placeNames<Key>(lines: readonly { key: Key; pieces: readonly Spot[][]; width: number; height: number }[], size: { width: number; height: number }, taken: readonly Box[], from = 0, margin = 8): { key: Key; x: number; y: number }[] {
  const used: Box[] = [...taken]; const names: { key: Key; x: number; y: number }[] = [];
  for (const { key, pieces, width, height } of lines) {
    const spot = atLeft(pieces, from + margin + width / 2, size.height); if (!spot) continue;
    // Never in the right half: there it would no longer be at the left edge, and + and - are there.
    const box = { x: spot.x - width / 2, y: spot.y - height / 2, width, height }; if (spot.x > (from + size.width) / 2 || box.y < margin || box.y + height > size.height - margin) continue;
    if (used.some(other => overlap(box, other, 4))) continue;
    used.push(box); names.push({ key, x: spot.x, y: spot.y });
  }
  return names;
}

/** The longest round distance (1, 2 or 5 and zeros) that is at most `most` pixels wide. */
export function scaleBar(kmPerPixel: number, most: number): { km: number; width: number } | null {
  const room = kmPerPixel * most; if (!(room > 0) || !Number.isFinite(room)) return null;
  const ten = 10 ** Math.floor(Math.log10(room) + 1e-9); const km = [5, 2, 1].map(part => part * ten).find(value => value <= room * (1 + 1e-9)) ?? ten;
  return { km, width: km / kmPerPixel };
}
/** “2,000 km”, close to the ground “500 m”. */
export const scaleText = (km: number) => km >= 1 ? `${km.toLocaleString('en')} km` : `${Math.round(km * 1000)} m`;

/** How many km one pixel is in the middle of the map. */
export function kmPerPixel(center: GeoPoint, project: Project): number {
  const step = .5; const south = center.lat > 0 ? -step : step;
  const a = project(center); const b = project({ lat: center.lat + south, lon: center.lon });
  return step * 111.195 / Math.hypot(b.x - a.x, b.y - a.y);
}
