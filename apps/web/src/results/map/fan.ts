import type { GeoPoint } from '@party/contracts';
import { onScreen, type Box, type MapView, type Size, type Spot } from './map-fit.js';

// Several things on one spot of a result's map (page 74): faces beside each other, names off each other. No map and no DOM:
// tested with numbers (test/results/tap-results.test.ts).

/** A face's pin is this much higher than it is wide. */
export const PIN_HIGH = 1.207;
export interface Offset { x: number; y: number }

/**
 * Where the points of faces that stand on one spot go, in pixels from it: beside each other in rows, the first ones on top.
 * `lift`: all of them that far above the spot (a flag stands on it); else around it.
 */
export function fan(widths: readonly number[], lift?: number): Offset[] {
  const across = Math.max(widths[0] ?? 0, Math.sqrt(widths.reduce((sum, width) => sum + width * width, 0) * (lift === undefined ? 2.1 : 4))) + 1;
  const rows: number[][] = []; let used = Infinity;
  widths.forEach((width, index) => { if (used + width > across) { rows.push([]); used = 0; } rows.at(-1)!.push(index); used += width; });
  const heights = rows.map(row => Math.max(...row.map(index => widths[index]!))); const tall = heights.slice(1).reduce((sum, height) => sum + height, 0);
  const places: Offset[] = []; let y = lift === undefined ? -tall / 2 : -lift - tall;
  rows.forEach((row, line) => { if (line) y += heights[line]!; let x = -row.reduce((sum, index) => sum + widths[index]!, 0) / 2; for (const index of row) { places[index] = { x: x + widths[index]! / 2, y }; x += widths[index]!; } });
  return places;
}
/** The room those faces take around their spot. */
export const fanSpot = (at: GeoPoint, widths: readonly number[], places: readonly Offset[]): Spot => ({ at,
  up: Math.max(0, ...places.map(({ y }, index) => widths[index]! * PIN_HIGH + 2 - y)), down: Math.max(5, ...places.map(({ y }) => y + 5)), side: Math.max(0, ...places.map(({ x }, index) => Math.abs(x) + widths[index]! / 2)) });

/** The place on earth that is so many pixels from a spot, in this view. */
export function besideSpot(view: MapView, size: Size, flat: boolean, spot: GeoPoint, { x, y }: Offset): GeoPoint {
  if (!x && !y) return spot; const step = .01; let at = spot; const from = onScreen(view, size, flat, spot); const goal = { x: from.x + x, y: from.y + y };
  for (let round = 0; round < 4; round++) {
    const now = onScreen(view, size, flat, at); const north = onScreen(view, size, flat, { lat: at.lat + step, lon: at.lon }); const east = onScreen(view, size, flat, { lat: at.lat, lon: at.lon + step });
    const a = (east.x - now.x) / step, b = (north.x - now.x) / step, c = (east.y - now.y) / step, d = (north.y - now.y) / step; const whole = a * d - b * c; if (Math.abs(whole) < 1e-9) break;
    const dx = goal.x - now.x, dy = goal.y - now.y; at = { lon: at.lon + (d * dx - b * dy) / whole, lat: Math.max(-85, Math.min(85, at.lat + (a * dy - c * dx) / whole)) };
  }
  return { lat: at.lat, lon: ((at.lon + 540) % 360 + 360) % 360 - 180 };
}

/** Steps away from a spot, the shortest first. */
const STEPS = (() => { const list: Offset[] = []; for (let x = -70; x <= 70; x++) for (let y = -70; y <= 70; y++) list.push({ x, y }); return list.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)); })();
/** Faces off each other: the first ones choose first, each the free place nearest to its own spot, so nobody ends up far from where they tapped. `step`: how fine it looks, in pixels. */
export function settle(faces: readonly NameBox[], free: Box, step: number): NameBox[] {
  const placed: NameBox[] = [];
  for (const face of faces) {
    const fits = ({ x, y }: Offset) => placed.every(other => Math.abs(x - other.x) >= (face.width + other.width) / 2 - 1 || Math.abs(y - other.y) >= (face.height + other.height) / 2 - 1);
    const inside = ({ x, y }: Offset) => x >= free.left + face.width / 2 && x <= free.right - face.width / 2 && y >= free.top + face.height / 2 && y <= free.bottom - face.height / 2;
    if (fits(face)) { placed.push({ ...face }); continue; }
    const way = STEPS.find(({ x, y }) => { const at = { x: face.x + x * step, y: face.y + y * step }; return inside(at) && fits(at); }); placed.push({ ...face, x: face.x + (way?.x ?? 0) * step, y: face.y + (way?.y ?? 0) * step });
  }
  return placed;
}

/** A name on the map: its middle and how large it is. */
export interface NameBox { x: number; y: number; width: number; height: number }
/** The names moved off each other and inside the free part, each as little as it takes; the first one moves least. `still`: faces, which stay where they are and which no name covers when there is room. */
export function apart(names: readonly NameBox[], free: Box, gap = 4, still: readonly NameBox[] = []): NameBox[] {
  const placed = names.map(name => ({ ...name }));
  const keep = (name: NameBox) => { name.x = Math.max(free.left + name.width / 2, Math.min(free.right - name.width / 2, name.x)); name.y = Math.max(free.top + name.height / 2, Math.min(free.bottom - name.height / 2, name.y)); };
  for (let round = 0; round < 80; round++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i]!; const b = placed[j]!; const x = (a.width + b.width) / 2 + gap - Math.abs(a.x - b.x); const y = (a.height + b.height) / 2 + gap - Math.abs(a.y - b.y); if (x <= .5 || y <= .5) continue;
      moved = true; const share = i === 0 ? .1 : .5; if (y <= x) { const way = a.y <= b.y ? 1 : -1; a.y -= way * y * share; b.y += way * y * (1 - share); } else { const way = a.x <= b.x ? 1 : -1; a.x -= way * x * share; b.x += way * x * (1 - share); }
    }
    for (const name of placed) for (const face of still) { const x = (name.width + face.width) / 2 + gap - Math.abs(name.x - face.x); const y = (name.height + face.height) / 2 + gap - Math.abs(name.y - face.y); if (x <= .5 || y <= .5) continue; moved = true; if (y <= x) name.y += (name.y < face.y ? -1 : 1) * y; else name.x += (name.x < face.x ? -1 : 1) * x; }
    placed.forEach(keep); if (!moved) break;
  }
  return placed;
}
