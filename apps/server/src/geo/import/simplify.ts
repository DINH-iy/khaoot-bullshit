import { MAX_OUTLINE_POINTS, type GeoOutline } from '@party/contracts';

type Position = [number, number];
type Ring = Position[];
type Polygon = Ring[];

/**
 * An outline small enough to save inside a game (at most 4,000 points, MAX_OUTLINE_POINTS): each ring simplified
 * (Douglas–Peucker, in degrees) with a tolerance that doubles until it fits; when a country of many islands still
 * does not fit, its smallest islands go first. Rings keep at least four points and stay closed; holes too small to
 * keep are dropped. Returns null when nothing is left (a sliver).
 */
export function simplifyOutline(outline: GeoOutline, limit = MAX_OUTLINE_POINTS): GeoOutline | null {
  let polygons: Polygon[] = outline.type === 'Polygon' ? [outline.coordinates as Polygon] : outline.coordinates as Polygon[];
  polygons = polygons.map(polygon => polygon.map(ring => ring.map(([lon, lat]) => [lon!, lat!] as Position)));
  let tolerance = 0.0005; let result = squeeze(polygons, tolerance);
  for (let tries = 0; count(result) > limit && tries < 16; tries++) { tolerance *= 2; result = squeeze(polygons, tolerance); }
  // Still too many: keep the biggest islands that fit.
  if (count(result) > limit) {
    const kept: Polygon[] = []; let used = 0;
    for (const polygon of [...result].sort((a, b) => ringArea(b[0]!) - ringArea(a[0]!))) {
      const size = polygon.reduce((sum, ring) => sum + ring.length, 0);
      if (used + size <= limit) { kept.push(polygon); used += size; }
    }
    result = kept;
  }
  if (!result.length) return null;
  return result.length === 1 ? { type: 'Polygon', coordinates: result[0]! } : { type: 'MultiPolygon', coordinates: result };
}

const count = (polygons: Polygon[]) => polygons.reduce((sum, polygon) => sum + polygon.reduce((inner, ring) => inner + ring.length, 0), 0);

function squeeze(polygons: Polygon[], tolerance: number): Polygon[] {
  const out: Polygon[] = [];
  for (const polygon of polygons) {
    const [shell, ...holes] = polygon.map(ring => closedRing(simplifyLine(ring, tolerance)));
    if (!shell || shell.length < 4) continue;
    out.push([shell, ...holes.filter(hole => hole.length >= 4)]);
  }
  return out;
}

function closedRing(ring: Ring): Ring {
  if (ring.length < 3) return [];
  const first = ring[0]!; const last = ring.at(-1)!;
  const closed = first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
  return closed.length >= 4 ? closed : [];
}

/** Douglas–Peucker on one line (a ring's first and last point stay). */
export function simplifyLine(points: Ring, tolerance: number): Ring {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length); keep[0] = 1; keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  // A ring starts and ends on the same point: split it at its farthest point first so it is not one degenerate segment.
  const first = points[0]!; const last = points.at(-1)!;
  if (first[0] === last[0] && first[1] === last[1]) {
    let far = 1; let best = -1;
    for (let index = 1; index < points.length - 1; index++) { const d = Math.hypot(points[index]![0] - first[0], points[index]![1] - first[1]); if (d > best) { best = d; far = index; } }
    keep[far] = 1; stack.length = 0; stack.push([0, far], [far, points.length - 1]);
  }
  while (stack.length) {
    const [start, end] = stack.pop()!; let far = -1; let best = tolerance;
    for (let index = start + 1; index < end; index++) {
      const d = segmentDistance(points[index]!, points[start]!, points[end]!);
      if (d > best) { best = d; far = index; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([start, far], [far, end]); }
  }
  return points.filter((_, index) => keep[index]);
}

function segmentDistance(point: Position, a: Position, b: Position): number {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const length = dx * dx + dy * dy;
  const k = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length));
  return Math.hypot(point[0] - (a[0] + k * dx), point[1] - (a[1] + k * dy));
}

/** A ring's area in km² (flat, scaled by latitude: close enough to order places and islands). */
export function ringArea(ring: Ring): number {
  let sum = 0;
  for (let index = 0; index < ring.length - 1; index++) {
    const [x1, y1] = ring[index]!; const [x2, y2] = ring[index + 1]!;
    sum += (x2 - x1) * 111.32 * Math.cos(((y1 + y2) / 2) * Math.PI / 180) * ((y1 + y2) / 2) * 110.57;
  }
  return Math.abs(sum);
}

/** An outline's area in km² (its shells less their holes). */
export function outlineArea(outline: GeoOutline): number {
  const polygons = outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
  return polygons.reduce((sum, polygon) => sum + polygon.reduce((inner, ring, index) => inner + (index === 0 ? 1 : -1) * ringArea(ring as Ring), 0), 0);
}
