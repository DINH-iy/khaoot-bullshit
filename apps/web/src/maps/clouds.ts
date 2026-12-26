import type { GeoPoint } from '@party/contracts';
import { turnBetween } from './help-lines.js';
import type { MapApi } from './types.js';

// The clouds in the fog of war (canvas page 69). They lie on fixed spots of the world, so they turn along with the globe. One soft
// picture is made once and stamped on those spots: a few dozen small drawings a frame, light enough for a slow phone.

/** The same clouds on every device and in every round. */
function random(seed: number) { let state = seed; return () => { state = (state * 16807) % 2147483647; return state / 2147483647; }; }

interface Cloud { at: GeoPoint; /** Half its width and height, in degrees. */ wide: number; high: number; strength: number; flip: boolean }
const CLOUDS: Cloud[] = (() => {
  const next = random(20261); const clouds: Cloud[] = [];
  // Spread evenly over the ball (a spiral), each a little off its place.
  const count = 84;
  for (let index = 0; index < count; index++) {
    const lat = Math.asin(1 - 2 * (index + .5) / count) * 180 / Math.PI + (next() - .5) * 10;
    clouds.push({ at: { lat: Math.max(-82, Math.min(82, lat)), lon: (index * 137.508 + (next() - .5) * 14) % 360 - 180 }, wide: 26 + next() * 16, high: 12 + next() * 8, strength: .55 + next() * .45, flip: next() > .5 });
  }
  return clouds;
})();

let picture: HTMLCanvasElement | null = null;
/** One wisp: noise in four sizes, fading out to its edges. */
function wisp(): HTMLCanvasElement {
  if (picture) return picture;
  const size = 128; const next = random(77); const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const context = canvas.getContext('2d')!; const image = context.createImageData(size, size);
  const layers = [3, 6, 12, 24].map(cells => ({ cells, values: Array.from({ length: (cells + 1) ** 2 }, next) })); const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let value = 0; let weight = .5;
    for (const { cells, values } of layers) {
      const u = x / size * cells; const v = y / size * cells; const i = Math.floor(u); const j = Math.floor(v); const s = smooth(u - i); const t = smooth(v - j); const row = cells + 1;
      value += weight * ((values[j * row + i]! * (1 - s) + values[j * row + i + 1]! * s) * (1 - t) + (values[(j + 1) * row + i]! * (1 - s) + values[(j + 1) * row + i + 1]! * s) * t); weight /= 2;
    }
    const edge = Math.max(0, 1 - Math.hypot(x / size * 2 - 1, y / size * 2 - 1));
    image.data.set([255, 255, 255, Math.round(255 * Math.max(0, Math.min(1, (value - .34) * 3.2)) * smooth(Math.min(1, edge * 1.8)))], (y * size + x) * 4);
  }
  context.putImageData(image, 0, 0); return picture = canvas;
}

/** Draws them where the map now shows their spots, flatter towards the edge of the globe. `ratio`: the canvas's own pixels per CSS pixel. */
export function drawClouds(context: CanvasRenderingContext2D, api: MapApi, size: { width: number; height: number }, ratio: number, strength: number, onGlobe: boolean) {
  const image = wisp(); const { center } = api.camera(); context.save();
  for (const { at, wide, high, strength: own, flip } of CLOUDS) {
    // Thinner towards the edge of the globe, where one would be a streak.
    const near = onGlobe ? Math.max(0, Math.min(1, (80 - turnBetween(at, center)) / 30)) : 1; const middle = api.project(at); if (!middle.visible || !near) continue;
    // How the ground lies there: a small step east and one north, on screen.
    const east = api.project({ lat: at.lat, lon: at.lon + 2 }); const north = api.project({ lat: at.lat + 2, lon: at.lon });
    const spread = 1 / Math.max(.2, Math.cos(at.lat * Math.PI / 180)); const a = (east.x - middle.x) / 2 * wide * spread; const b = (east.y - middle.y) / 2 * wide * spread; const c = (middle.x - north.x) / 2 * high; const d = (middle.y - north.y) / 2 * high;
    const reach = Math.hypot(a, b) + Math.hypot(c, d);
    // A step over the date line of the flat map jumps to its other side; a cloud off the screen needs no drawing.
    if (!Number.isFinite(reach) || Math.abs(east.x - middle.x) > size.width * 4 || middle.x + reach < 0 || middle.x - reach > size.width || middle.y + reach < 0 || middle.y - reach > size.height) continue;
    context.setTransform((flip ? -a : a) * ratio, (flip ? -b : b) * ratio, c * ratio, d * ratio, middle.x * ratio, middle.y * ratio);
    context.globalAlpha = strength * own * near; context.drawImage(image, -1, -1, 2, 2);
  }
  context.restore();
}
