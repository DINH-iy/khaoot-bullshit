import type { GeoOutline, GeoPoint } from '@party/contracts';
import { onScreen, type Box, type MapView, type Size } from './map-fit.js';

/** How far a spot of the screen is inside a shape: from its edge in pixels, below nothing outside it. */
function depth(rings: readonly (readonly { x: number; y: number }[])[], x: number, y: number): number {
  let inside = false; let near = Infinity;
  for (const ring of rings) for (let index = 0, last = ring.length - 1; index < ring.length; last = index++) {
    const a = ring[index]!; const b = ring[last]!; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    const dx = b.x - a.x; const dy = b.y - a.y; const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); near = Math.min(near, Math.hypot(a.x + along * dx - x, a.y + along * dy - y));
  }
  return inside ? near : -near;
}
/** Where a country's name goes on the part of it that is on the screen: on its own spot when that is free, else in the middle of what is seen. Null: nothing of it is seen. */
export function seenPart(outline: GeoOutline, label: GeoPoint | null, view: MapView, size: Size, flat: boolean, free: Box): { x: number; y: number } | null {
  const own = label && onScreen(view, size, flat, label); const margin = 30; if (own?.visible && own.x > free.left + margin && own.x < free.right - margin && own.y > free.top + margin && own.y < free.bottom - margin) return { x: own.x, y: own.y };
  const rings = (outline.type === 'Polygon' ? outline.coordinates : outline.coordinates.flat()).map(ring => ring.map(([lon, lat]) => onScreen(view, size, flat, { lat: lat!, lon: lon! })))
    .filter(ring => { const xs = ring.map(point => point.x); const ys = ring.map(point => point.y); const wide = Math.max(...xs) - Math.min(...xs); return wide < size.width * 40 && wide > 6 && Math.max(...xs) > free.left && Math.min(...xs) < free.right && Math.max(...ys) > free.top && Math.min(...ys) < free.bottom; });
  if (!rings.length) return null; let best: { x: number; y: number } | null = null; let most = 0; const step = Math.max(8, (free.right - free.left) / 40);
  for (let x = free.left + step / 2; x < free.right; x += step) for (let y = free.top + step / 2; y < free.bottom; y += step) {
    const edge = Math.min(x - free.left, free.right - x, y - free.top, free.bottom - y) + step; if (edge <= most) continue; const deep = Math.min(depth(rings, x, y), edge); if (deep > most) { most = deep; best = { x, y }; }
  }
  return best;
}
