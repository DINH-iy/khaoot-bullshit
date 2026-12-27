import type { GeoPoint } from '@party/contracts';
import type { MapCamera, Padding } from '../../maps/types.js';

// Where the map of a result looks (page 74): everything that matters between the title and the row under it, never behind them.
// No map and no DOM: tested with numbers (test/results/map-fit.test.ts).

export interface Size { width: number; height: number }
export interface Box { left: number; top: number; right: number; bottom: number }
/** A spot and how far what stands on it reaches from there, in screen pixels: a face stands above its spot, the flag around it. */
export interface Spot { at: GeoPoint; up: number; down: number; side: number }
export interface MapView { camera: MapCamera; padding: Padding }
export const NO_PADDING: Padding = { top: 0, right: 0, bottom: 0, left: 0 };

const TILE = 512; const MAX_LAT = 85; const EARTH_KM = 6371;
const rad = (degrees: number) => degrees * Math.PI / 180; const deg = (radians: number) => radians * 180 / Math.PI;
const toY = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + rad(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat))) / 2)) / Math.PI) / 2;
const toLat = (y: number) => deg(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))));
const wrap = (lon: number) => ((lon + 540) % 360 + 360) % 360 - 180;
/** The globe's real radius in pixels at a zoom, and back. */
const radiusOf = (zoom: number, lat: number) => TILE * 2 ** zoom / (2 * Math.PI * Math.cos(rad(lat)));
const zoomOf = (radius: number, lat: number) => Math.log2(radius * 2 * Math.PI * Math.cos(rad(lat)) / TILE);

/** Where a spot is on the screen: on the ball seen from one and a half screens above it (MapLibre's camera), or on the flat map. */
export function onScreen({ camera, padding }: MapView, size: Size, flat: boolean, at: GeoPoint): { x: number; y: number; visible: boolean } {
  if (flat) {
    const world = TILE * 2 ** camera.zoom; const half = Math.min(.5, size.height / 2 / world); let across = (at.lon - camera.center.lon) / 360; across -= Math.round(across);
    // Neither map goes past the poles: its middle stays where the screen is still filled.
    const middle = Math.max(half, Math.min(1 - half, toY(camera.center.lat)));
    return { x: size.width / 2 + across * world, y: size.height / 2 + (toY(at.lat) - middle) * world, visible: true };
  }
  const { center } = camera; const radius = radiusOf(camera.zoom, center.lat); const eye = size.height * 1.5; const turn = rad(at.lon - center.lon); const lat = rad(at.lat); const mid = rad(center.lat);
  const east = Math.cos(lat) * Math.sin(turn); const north = Math.sin(lat) * Math.cos(mid) - Math.cos(lat) * Math.sin(mid) * Math.cos(turn); const near = Math.sin(lat) * Math.sin(mid) + Math.cos(lat) * Math.cos(mid) * Math.cos(turn);
  const seen = radius * eye / (eye + radius - near * radius);
  return { x: (size.width + padding.left - padding.right) / 2 + east * seen, y: (size.height + padding.top - padding.bottom) / 2 - north * seen, visible: near > radius / (radius + eye) + .01 };
}

/** The middle of spots on the ball. */
function middleOf(spots: readonly GeoPoint[]): GeoPoint {
  let x = 0, y = 0, z = 0; for (const { lat, lon } of spots) { x += Math.cos(rad(lat)) * Math.cos(rad(lon)); y += Math.cos(rad(lat)) * Math.sin(rad(lon)); z += Math.sin(rad(lat)); }
  return Math.hypot(x, y, z) < 1e-6 ? spots[0]! : { lat: Math.max(-80, Math.min(80, deg(Math.atan2(z, Math.hypot(x, y))))), lon: deg(Math.atan2(y, x)) };
}
const paddingFor = (free: Box, size: Size): Padding => { const x = free.left + free.right - size.width; const y = free.top + free.bottom - size.height;
  return { left: Math.max(0, Math.round(x)), right: Math.max(0, Math.round(-x)), top: Math.max(0, Math.round(y)), bottom: Math.max(0, Math.round(-y)) }; };

/** The view that shows every spot whole inside the free part, as close as `closest` (km per pixel) lets it; null when they cannot all be seen at once. */
export function fitView(spots: readonly Spot[], free: Box, size: Size, flat: boolean, closest: number): MapView | null {
  if (!spots.length || !size.width || !size.height) return null;
  const padding = flat ? NO_PADDING : paddingFor(free, size); const goal = { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 };
  const least = flat ? size.width / TILE : Math.min(size.height * .4, (free.bottom - free.top) * .42); const most = Math.max(least, flat ? EARTH_KM * 2 * Math.PI / closest / TILE : EARTH_KM / closest);
  const first = middleOf(spots.map(spot => spot.at));
  const at = (scale: number): MapView | null => {
    let center = first; let view: MapView = { camera: { center, zoom: 0 }, padding };
    for (let round = 0; round < 14; round++) {
      view = { camera: { center, zoom: flat ? Math.log2(scale) : zoomOf(scale, center.lat) }, padding };
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const spot of spots) { const { x, y, visible } = onScreen(view, size, flat, spot.at); if (!visible) return null; left = Math.min(left, x - spot.side); right = Math.max(right, x + spot.side); top = Math.min(top, y - spot.up); bottom = Math.max(bottom, y + spot.down); }
      const x = (left + right) / 2 - goal.x; const y = (top + bottom) / 2 - goal.y;
      if (Math.abs(x) < .5 && Math.abs(y) < .5 || round === 13) return right - left <= free.right - free.left + 1 && bottom - top <= free.bottom - free.top + 1 && left >= free.left - 3 && right <= free.right + 3 && top >= free.top - 3 && bottom <= free.bottom + 3 ? view : null;
      center = flat ? { lat: toLat(Math.max(0, Math.min(1, toY(center.lat) + y / (TILE * scale)))), lon: wrap(center.lon + x / (TILE * scale) * 360) }
        : { lat: Math.max(-80, Math.min(80, center.lat - deg(y / scale) * .9)), lon: wrap(center.lon + deg(x / (scale * Math.max(.2, Math.cos(rad(center.lat))))) * .9) };
    }
    return null;
  };
  let best = at(most); if (best) return best;
  let low = least; let high = most; best = at(low);
  // A flat map smaller than the screen is high stays in its middle: a little larger, the spots may come to their place.
  while (!best && flat && low * 1.15 < Math.min(most, least * 6)) { low *= 1.15; best = at(low); }
  if (!best) return null;
  for (let step = 0; step < 18; step++) { const middle = Math.sqrt(low * high); const view = at(middle); if (view) { best = view; low = middle; } else high = middle; }
  return best;
}

/** The same with as many of the spots as can be seen at once, the first ones first; `keep` spots are always in it. Null when not even those fit. */
export function fitMost(keep: readonly Spot[], others: readonly Spot[], free: Box, size: Size, flat: boolean, closest: number): MapView | null {
  for (let count = others.length; count >= 0; count--) { const view = fitView([...keep, ...others.slice(0, count)], free, size, flat, closest); if (view) return view; }
  return null;
}

/** The same, with a picture in the top left corner: with something under it the map moves to the right of it. */
export function fitClear(keep: readonly Spot[], others: readonly Spot[], free: Box, corner: { right: number; bottom: number } | null, size: Size, flat: boolean, closest: number): MapView | null {
  const view = fitMost(keep, others, free, size, flat, closest); if (!view || !corner) return view;
  const covered = [...keep, ...others].some(spot => { const { x, y } = onScreen(view, size, flat, spot.at); return x - spot.side < corner.right && y - spot.up < corner.bottom && y > 0 && x > 0; });
  return covered ? fitMost(keep, others, { ...free, left: corner.right + 14 }, size, flat, closest) ?? view : view;
}

/** A view part of the way (0 to 1) between two, the short way round. */
export function viewBetween(from: MapView, to: MapView, share: number, between: (a: MapCamera, b: MapCamera, k: number) => MapCamera): MapView {
  if (share <= 0) return from; if (share >= 1) return to; const side = (name: keyof Padding) => from.padding[name] + (to.padding[name] - from.padding[name]) * share;
  return { camera: between(from.camera, to.camera, share), padding: { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') } };
}
