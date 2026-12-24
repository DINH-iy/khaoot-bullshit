import type { GeoOutline, GeoPoint } from '../minigames/where-in-the-world/geo.js';
import { COUNTRIES } from './countries.js';
import { decodeArcs, type CountryTopology, type TopoCountry } from './topology.js';

/**
 * The border between two neighbours, for Draw the border: the two countries as one shape without it, the border itself,
 * and how far a drawn line is from it. Worked out from the shapes' shared arcs (topology.ts), so the server that scores
 * a line and the screens that draw the answer read the same border.
 */
type Line = [number, number][];
export interface BorderPair {
  /** The two countries as one outline: every edge but the border between them. */
  outline: GeoOutline;
  /** The border, in one piece where it is one. */
  border: Line[];
  /** Its length in km. */
  km: number;
  /** Every other country border (what the map may still show while the border is drawn). */
  others: Line[];
  /** Two corners of the smaller of the two countries' mainlands with the border: what the map shows. */
  frame: [GeoPoint, GeoPoint];
}

const RAD = Math.PI / 180; const EARTH = 6371;
const kmBetween = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot((b[0] - a[0]) * RAD * Math.cos((a[1] + b[1]) / 2 * RAD), (b[1] - a[1]) * RAD) * EARTH;
export const lineKm = (line: Line) => line.reduce((sum, point, index) => index ? sum + kmBetween(line[index - 1]!, point) : 0, 0);
const polygonsOf = (country: TopoCountry): number[][][] => country.type === 'Polygon' ? [country.arcs] : country.arcs;
const keyOf = (point: readonly [number, number]) => `${point[0].toFixed(6)},${point[1].toFixed(6)}`;
const area = (ring: Line) => ring.reduce((sum, [x, y], index) => { const [x2, y2] = ring[(index + 1) % ring.length]!; return sum + x * y2 - x2 * y; }, 0) / 2;
const inside = (ring: Line, [x, y]: [number, number]) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i]!; const [xj, yj] = ring[j]!; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd; } return odd; };

/** Pieces that follow on from each other, joined end to end. */
function join(pieces: Line[]): Line[] {
  const starts = new Map<string, number[]>(); pieces.forEach((piece, index) => { const key = keyOf(piece[0]!); starts.set(key, [...starts.get(key) ?? [], index]); });
  const ends = new Set(pieces.map(piece => keyOf(piece.at(-1)!)));
  const used = new Set<number>(); const lines: Line[] = [];
  const follow = (first: number) => {
    if (used.has(first)) return; used.add(first); const line = [...pieces[first]!];
    for (;;) {
      const next = starts.get(keyOf(line.at(-1)!))?.find(index => !used.has(index)); if (next === undefined || keyOf(line.at(-1)!) === keyOf(line[0]!)) break;
      used.add(next); line.push(...pieces[next]!.slice(1));
    }
    lines.push(line);
  };
  // Open lines from their loose end first; what is left are rings.
  pieces.forEach((piece, index) => { if (!ends.has(keyOf(piece[0]!))) follow(index); });
  pieces.forEach((_, index) => follow(index));
  return lines;
}

/** The border between two countries, or null when they share none (or one lies wholly inside the other: a ring, not a line). */
export function borderPair(topology: CountryTopology, a: string, b: string): BorderPair | null {
  const find = (code: string) => topology.objects.countries.geometries.find(country => country.properties.code === code);
  const one = find(a); const two = find(b); if (!one || !two || a === b) return null;
  const arcs = decodeArcs(topology);
  const directed = (index: number): Line => index >= 0 ? arcs[index]! : [...arcs[~index]!].reverse();
  const arcOf = (index: number) => index >= 0 ? index : ~index;
  const all = (country: TopoCountry) => polygonsOf(country).flat(2);
  const usedByTwo = new Set(all(two).map(arcOf)); const shared = new Set(all(one).map(arcOf).filter(arc => usedByTwo.has(arc)));
  const loose = [one, two].map(country => all(country).filter(index => !shared.has(arcOf(index))));
  if (!shared.size || loose.some(list => !list.length)) return null;
  const border = join(all(one).filter(index => shared.has(arcOf(index))).map(directed));

  // The outline: the edges only one of the two has, as rings; a ring that runs the other way round is a hole.
  const rings = join(loose.flat().map(directed)).filter(ring => ring.length >= 4); if (!rings.length) return null;
  const biggest = rings.reduce((best, ring) => Math.abs(area(ring)) > Math.abs(area(best)) ? ring : best);
  const way = Math.sign(area(biggest));
  const polygons = rings.filter(ring => Math.sign(area(ring)) === way).map(ring => [ring]);
  for (const hole of rings.filter(ring => Math.sign(area(ring)) !== way)) polygons.find(([outer]) => inside(outer!, hole[0]!))?.push(hole);

  const uses = new Map<number, number>();
  for (const country of topology.objects.countries.geometries) for (const arc of new Set(all(country).map(arcOf))) uses.set(arc, (uses.get(arc) ?? 0) + 1);
  const others = [...uses].filter(([arc, count]) => count > 1 && !shared.has(arc)).map(([arc]) => arcs[arc]!);

  const box = (country: TopoCountry) => {
    const points = polygonsOf(country).filter(polygon => polygon.flat().some(index => shared.has(arcOf(index)))).flatMap(polygon => polygon[0]!.flatMap(directed));
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const [lon, lat] of points) { west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat); }
    return { west, south, east, north, size: (east - west) * Math.cos((south + north) / 2 * RAD) * (north - south) };
  };
  const [first, second] = [box(one), box(two)]; const small = first.size <= second.size ? first : second;
  return {
    outline: (polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0] } : { type: 'MultiPolygon', coordinates: polygons }) as GeoOutline,
    border, km: border.reduce((sum, line) => sum + lineKm(line), 0), others,
    frame: [{ lat: small.south, lon: small.west }, { lat: small.north, lon: small.east }],
  };
}

/** A border shorter than this is no fair drawing. */
export const BORDER_MIN_KM = 100;
/** The countries whose border with this one can be drawn, the longest border first. */
export function borderPartners(topology: CountryTopology, code: string): string[] {
  const country = COUNTRIES.find(entry => entry.code === code); if (!country?.answer) return [];
  return country.neighbours.filter(other => COUNTRIES.find(entry => entry.code === other)?.answer)
    .flatMap(other => { const pair = borderPair(topology, code, other); return pair && pair.km >= BORDER_MIN_KM ? [{ other, km: pair.km }] : []; })
    .sort((x, y) => y.km - x.km).map(({ other }) => other);
}

/** Points along lines at even steps, by length. */
function sample(lines: Line[], count: number): Line {
  const step = lines.reduce((sum, line) => sum + lineKm(line), 0) / count; const points: Line = [];
  for (const line of lines) {
    points.push(line[0]!); let left = step;
    for (let index = 1; index < line.length; index++) {
      const from = line[index - 1]!; const to = line[index]!; const length = kmBetween(from, to); let at = left;
      while (step > 0 && at <= length) { const k = at / length; points.push([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]); at += step; }
      left = at - length;
    }
  }
  return points;
}
function kmToLines(point: [number, number], lines: Line[]): number {
  const k = Math.cos(point[1] * RAD); let best = Infinity;
  for (const line of lines) for (let index = 1; index < line.length; index++) {
    const ax = (line[index - 1]![0] - point[0]) * k, ay = line[index - 1]![1] - point[1]; const dx = (line[index]![0] - line[index - 1]![0]) * k, dy = line[index]![1] - line[index - 1]![1];
    const along = dx || dy ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(ax + dx * along, ay + dy * along));
  }
  return best * RAD * EARTH;
}
/**
 * How far off a drawn line ([lat, lon] points) is, in km: the mean distance from the border to the line (a part left out
 * counts) and from the line to the border (a line that wanders counts), averaged. Null: no line.
 */
export function borderOff(pair: BorderPair, drawn: readonly (readonly [number, number])[]): number | null {
  if (drawn.length < 2) return null;
  const line: Line[] = [drawn.map(([lat, lon]) => [lon, lat])]; if (lineKm(line[0]!) <= 0) return null;
  // Specks of border far from the rest (an island shared by two countries) are not asked for.
  const longest = Math.max(...pair.border.map(lineKm)); const border = pair.border.filter(piece => lineKm(piece) >= longest / 10);
  const mean = (from: Line[], to: Line[]) => { const points = sample(from, 160); return points.reduce((sum, point) => sum + kmToLines(point, to), 0) / points.length; };
  return (mean(border, line) + mean(line, border)) / 2;
}
/** Points halve every so many km off: a twelfth of the border's length, so a long border forgives more than a short one. */
export const borderHalveKm = (km: number) => Math.max(10, Math.min(150, km / 12));
export const borderShare = (off: number, km: number) => 0.5 ** (off / borderHalveKm(km));
