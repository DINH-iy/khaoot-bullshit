import { z } from 'zod';

/**
 * Where in the world? (page 42): every player drops one pin on a map; the closer to the answer, the more points.
 * The answer is a spot, or an area (a city, a region or a country) whose outline is saved inside the game, so a
 * round never needs the internet to score. The distance and the inside test run on the server (judge.ts), with
 * the helpers below; screens use the same helpers to draw the paths to the nearest edge.
 */

/** The Earth's mean radius in km: the distance is in a straight line over the globe (great circle). */
export const EARTH_RADIUS_KM = 6371.0088;
/** The longest distance over the globe, half its circumference (rounded up). */
export const MAX_GEO_KM = 20_016;
/** At most this many points in one outline, so a saved game stays small (the import simplifies to fit). */
export const MAX_OUTLINE_POINTS = 4000;

const Lat = z.number().min(-90).max(90);
const Lon = z.number().min(-180).max(180);
/** A pin or a spot: latitude and longitude in degrees. */
export const GeoPointSchema = z.strictObject({ lat: Lat, lon: Lon });
export type GeoPoint = z.infer<typeof GeoPointSchema>;
// GeoJSON positions are [longitude, latitude]. A ring is closed (its last position repeats its first).
const Position = z.tuple([Lon, Lat]);
const Ring = z.array(Position).min(4).refine(ring => ring[0]![0] === ring.at(-1)![0] && ring[0]![1] === ring.at(-1)![1], 'A ring must end where it starts');
const countPoints = (polygons: [number, number][][][]) => polygons.reduce((sum, polygon) => sum + polygon.reduce((inner, ring) => inner + ring.length, 0), 0);
/** An area's outline: a GeoJSON Polygon or MultiPolygon (the first ring of each polygon is its edge, the others its holes). */
export const GeoOutlineSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Polygon'), coordinates: z.array(Ring).min(1).max(200) }),
  z.strictObject({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(Ring).min(1).max(200)).min(1).max(500) }),
]).refine(outline => countPoints(outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates) <= MAX_OUTLINE_POINTS, `An outline has at most ${MAX_OUTLINE_POINTS} points`);
export type GeoOutline = z.infer<typeof GeoOutlineSchema>;

export const GEO_AREA_KINDS = ['city', 'region', 'country'] as const;
export type GeoAreaKind = typeof GEO_AREA_KINDS[number];
export const GEO_ANSWER_KINDS = ['spot', ...GEO_AREA_KINDS] as const;
export type GeoAnswerKind = typeof GEO_ANSWER_KINDS[number];
/**
 * The round's answer. `at`: the spot, or an area's label point (where the flag and the name go). `name`: what
 * the reveal calls it (“Queenstown, New Zealand”). An area keeps its outline.
 */
export const GeoAnswerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('spot'), at: GeoPointSchema, name: z.string().trim().max(120).optional() }),
  z.strictObject({ kind: z.enum(GEO_AREA_KINDS), at: GeoPointSchema, name: z.string().trim().min(1).max(120), outline: GeoOutlineSchema }),
]);
export type GeoAnswer = z.infer<typeof GeoAnswerSchema>;

/**
 * A round's settings. `answer`: kept on the server until the reveal (unless `showArea`). `inside`: a pin inside the
 * area is spot on (default on); off, every pin is measured to the area's label point. `view`: what the shared screen
 * shows and phones open with (players may switch on their phone). `showArea`: the area is drawn on the phones
 * while guessing. `showCountry`: the country under the pin shows bottom left (default on).
 */
export const GeoSettingsSchema = z.strictObject({
  answer: GeoAnswerSchema,
  inside: z.boolean().optional(),
  view: z.enum(['globe', 'flat']).optional(),
  showArea: z.boolean().optional(),
  showCountry: z.boolean().optional(),
});
export type GeoSettings = z.infer<typeof GeoSettingsSchema>;
export const GEO_DEFAULT_SETTINGS: GeoSettings = { answer: { kind: 'spot', at: { lat: -45.0312, lon: 168.6626 }, name: 'Queenstown, New Zealand' } };

/** Quick choices for “Points halve every”, in km: the scale of the map the round plays on. */
export const GEO_HALVE_PRESETS = [{ key: 'world', km: 1500 }, { key: 'europe', km: 300 }, { key: 'country', km: 50 }, { key: 'city', km: 10 }] as const;
/** The standard “halve every” for an answer kind (the editor fills it in when the kind changes). */
export const GEO_HALVE_DEFAULT: Record<GeoAnswerKind, number> = { spot: 1500, city: 10, region: 50, country: 300 };
/** Spot on earns this many points (in thousandths) by default: 1,000 points, as on the boards. */
export const GEO_FULL_POINTS_MILLI = '1000000';

// ---------- distances on the globe ----------
type Vector = [number, number, number];
const radians = (degrees: number) => degrees * Math.PI / 180;
const vector = ({ lat, lon }: GeoPoint): Vector => [Math.cos(radians(lat)) * Math.cos(radians(lon)), Math.cos(radians(lat)) * Math.sin(radians(lon)), Math.sin(radians(lat))];
const pointOf = ([x, y, z]: Vector): GeoPoint => ({ lat: Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI, lon: Math.atan2(y, x) * 180 / Math.PI });
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vector): Vector => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };
/** The angle between two unit vectors (radians), stable for tiny and for nearly opposite angles. */
const angle = (a: Vector, b: Vector) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));

/** The great-circle distance between two points, in km. */
export function geoDistanceKm(a: GeoPoint, b: GeoPoint): number {
  return angle(vector(a), vector(b)) * EARTH_RADIUS_KM;
}

/** A point part of the way (0–1) along the great circle from `a` to `b` (for the flight paths). */
export function geoInterpolate(a: GeoPoint, b: GeoPoint, fraction: number): GeoPoint {
  const va = vector(a); const vb = vector(b); const total = angle(va, vb);
  if (total < 1e-12) return a;
  const sinTotal = Math.sin(total); const k1 = Math.sin((1 - fraction) * total) / sinTotal; const k2 = Math.sin(fraction * total) / sinTotal;
  return pointOf([va[0] * k1 + vb[0] * k2, va[1] * k1 + vb[1] * k2, va[2] * k1 + vb[2] * k2]);
}

/** The point of the great-circle segment a–b nearest to `p`, and its distance in km. */
function nearestOnSegment(p: GeoPoint, a: GeoPoint, b: GeoPoint): { at: GeoPoint; km: number } {
  const vp = vector(p); const va = vector(a); const vb = vector(b);
  const normal = cross(va, vb);
  if (Math.hypot(...normal) > 1e-12) {
    const n = unit(normal);
    // The pin's foot on the segment's great circle; it counts only when it falls between the two ends.
    const foot = unit([vp[0] - n[0] * dot(vp, n), vp[1] - n[1] * dot(vp, n), vp[2] - n[2] * dot(vp, n)]);
    if (dot(cross(va, foot), n) >= 0 && dot(cross(foot, vb), n) >= 0) return { at: pointOf(foot), km: angle(vp, foot) * EARTH_RADIUS_KM };
  }
  const toA = angle(vp, va); const toB = angle(vp, vb);
  return toA <= toB ? { at: a, km: toA * EARTH_RADIUS_KM } : { at: b, km: toB * EARTH_RADIUS_KM };
}

const polygonsOf = (outline: GeoOutline) => outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
const at = ([lon, lat]: [number, number]): GeoPoint => ({ lat, lon });

/** Whether a ring holds the point (ray casting on longitude and latitude, also across the date line). */
function ringHolds(ring: [number, number][], { lat, lon }: GeoPoint): boolean {
  // A ring that crosses the date line jumps by almost 360°: unwrap it into one continuous run of longitudes first.
  const unwrapped: [number, number][] = [];
  for (const [x, y] of ring) {
    const previous = unwrapped.at(-1)?.[0]; let next = x;
    if (previous !== undefined) while (next - previous > 180) next -= 360;
    if (previous !== undefined) while (previous - next > 180) next += 360;
    unwrapped.push([next, y]);
  }
  let inside = false;
  for (const shift of [0, 360, -360, 720, -720]) {
    const x = lon + shift; let crossings = false;
    for (let index = 0, previous = unwrapped.length - 1; index < unwrapped.length; previous = index++) {
      const [x1, y1] = unwrapped[previous]!; const [x2, y2] = unwrapped[index]!;
      if ((y1 > lat) !== (y2 > lat) && x < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) crossings = !crossings;
    }
    inside ||= crossings;
  }
  return inside;
}

/** Whether an outline holds the point: inside one polygon's edge and in none of its holes. */
export function outlineContains(outline: GeoOutline, point: GeoPoint): boolean {
  return polygonsOf(outline).some(([edge, ...holes]) => ringHolds(edge!, point) && !holes.some(hole => ringHolds(hole, point)));
}

/** The nearest point on an outline's edges (holes included) and its distance in km. */
export function nearestEdge(outline: GeoOutline, point: GeoPoint): { at: GeoPoint; km: number } {
  let best = { at: point, km: Infinity };
  for (const polygon of polygonsOf(outline)) for (const ring of polygon) for (let index = 1; index < ring.length; index++) {
    const near = nearestOnSegment(point, at(ring[index - 1]!), at(ring[index]!));
    if (near.km < best.km) best = near;
  }
  return best;
}

/**
 * How far a pin is from the answer, and where its flight path ends: the spot itself, or for an area the pin
 * itself when it is inside (spot on) and otherwise the nearest point of the edge. With `inside` off, an area
 * is measured to its label point like a spot.
 */
export function measurePin(answer: GeoAnswer, pin: GeoPoint, inside = true): { km: number; to: GeoPoint; inside: boolean } {
  if (answer.kind === 'spot' || !inside) return { km: geoDistanceKm(pin, answer.at), to: answer.at, inside: false };
  if (outlineContains(answer.outline, pin)) return { km: 0, to: pin, inside: true };
  const edge = nearestEdge(answer.outline, pin);
  return { km: edge.km, to: edge.at, inside: false };
}

/** The halving scale: `full` for spot on, half of it every `halfKm`, in whole points. */
export const halvedPoints = (full: number, km: number, halfKm: number) => Math.round(full * 0.5 ** (Math.max(0, km) / halfKm));

// ---------- the reveal on the shared screen ----------
/**
 * The reveal plays in three steps the host moves through (timings from GeoGlobe.dc.html): 1 the globe turns past
 * everyone's pins, 2 the flag (or the gold area) lands and the flight paths grow, 3 the camera flies to the closest
 * three, with tags, the 300 and 1,000 km rings and the ranked list. Each step plays from its start and holds at
 * its end. `since`: when the step started (server time), so every screen shows the same moment.
 */
export const GEO_REVEAL_STEPS = [1, 2, 3] as const;
export const GeoRevealSchema = z.strictObject({ step: z.union([z.literal(1), z.literal(2), z.literal(3)]), since: z.string().datetime(), through: z.literal(true).optional() });
export type GeoReveal = z.infer<typeof GeoRevealSchema>;
/** The host's step: one of the three, or Replay (step 1 again, playing on through 2 and 3). */
export const GeoRevealActionSchema = z.enum(['1', '2', '3', 'replay']);
export type GeoRevealAction = z.infer<typeof GeoRevealActionSchema>;
/** Where each step starts on the reveal's timeline, and where the whole reveal ends (seconds). */
export const GEO_STEP_START_S = { 1: 0, 2: 4.2, 3: 7.4 } as const;
export const GEO_REVEAL_END_S = 11.5;
/**
 * The reveal's time (seconds) at a moment: a step plays to the start of the next one and holds there; the last
 * step plays to the end. Replay plays straight through all three (`through`).
 */
export function geoRevealTime(reveal: GeoReveal, now: number): number {
  const start = GEO_STEP_START_S[reveal.step];
  const end = reveal.through || reveal.step === 3 ? GEO_REVEAL_END_S : GEO_STEP_START_S[(reveal.step + 1) as 2 | 3];
  return Math.min(end, start + Math.max(0, now - Date.parse(reveal.since)) / 1000);
}
/** The step a reveal time falls in (Replay moves through all three). */
export const geoStepAt = (time: number): 1 | 2 | 3 => time < GEO_STEP_START_S[2] ? 1 : time < GEO_STEP_START_S[3] ? 2 : 3;

/** Where the map's tiles (a TileJSON address) and label fonts come from: the server's configuration. */
export const MapConfigSchema = z.strictObject({ tiles: z.url(), glyphs: z.string().min(1) });
export type MapConfig = z.infer<typeof MapConfigSchema>;

// ---------- shapes the screens draw ----------
/**
 * A circle of `km` around a point on the globe, as a closed ring of [lon, lat] (the 300 and 1,000 km rings). The
 * longitudes stay continuous around the centre (past ±180 near the date line), so a map draws the ring, not a polygon
 * across the whole globe.
 */
export function geoCircle(center: GeoPoint, km: number, steps = 96): [number, number][] {
  const distance = km / EARTH_RADIUS_KM; const lat = radians(center.lat); const lon = radians(center.lon);
  return Array.from({ length: steps + 1 }, (_, index) => {
    const bearing = 2 * Math.PI * (index % steps) / steps;
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(distance) + Math.cos(lat) * Math.sin(distance) * Math.cos(bearing));
    const lon2 = lon + Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(lat), Math.cos(distance) - Math.sin(lat) * Math.sin(lat2));
    return [lon2 * 180 / Math.PI, lat2 * 180 / Math.PI] as [number, number];
  });
}

/**
 * A flight path from `from` to `to` along the great circle, bowed a little to one side so it reads as a flight and
 * not a ruler (page 42), cut at `progress` (0–1) while it grows. [lon, lat] positions with continuous longitudes
 * (no jump at the date line), ready for a map line.
 */
export function flightPath(from: GeoPoint, to: GeoPoint, progress = 1, steps = 64): [number, number][] {
  const a = vector(from); const b = vector(to); const total = angle(a, b);
  if (total < 1e-9 || progress <= 0) return [[from.lon, from.lat]];
  const normal = unit(cross(a, b)); const bow = Math.min(0.12, total * 0.16);
  const count = Math.max(1, Math.round(steps * Math.min(1, progress)));
  const points: [number, number][] = [];
  for (let index = 0; index <= count; index++) {
    const fraction = index / steps; const on = vector(geoInterpolate(from, to, Math.min(1, fraction)));
    const lift = Math.sin(Math.PI * Math.min(1, fraction)) * bow;
    const point = pointOf(unit([on[0] + normal[0] * lift, on[1] + normal[1] * lift, on[2] + normal[2] * lift]));
    const previous = points.at(-1); let lon = point.lon;
    if (previous) { while (lon - previous[0] > 180) lon -= 360; while (previous[0] - lon > 180) lon += 360; }
    points.push([lon, point.lat]);
  }
  return points;
}

// ---------- places the editor searches (our own database, imported from Overture Maps divisions) ----------
export const GEO_PLACE_KINDS = ['country', 'region', 'city', 'spot'] as const;
export type GeoPlaceKind = (typeof GEO_PLACE_KINDS)[number];
/** A search result: what the editor lists (tagged City, Spot, Region or Country) before one is picked. */
export const GeoPlaceHitSchema = z.strictObject({
  id: z.string().min(1).max(64), kind: z.enum(GEO_PLACE_KINDS), name: z.string().min(1).max(200),
  country: z.string().max(200), region: z.string().max(200), at: GeoPointSchema, areaKm2: z.number().int().nonnegative().nullable(),
});
export type GeoPlaceHit = z.infer<typeof GeoPlaceHitSchema>;
/** A picked place: its outline too (simplified to fit a game), when it has one. */
export const GeoPlaceSchema = GeoPlaceHitSchema.extend({ outline: GeoOutlineSchema.nullable() });
export type GeoPlace = z.infer<typeof GeoPlaceSchema>;
/** The search box's question: at least two letters. */
export const GeoPlaceQuerySchema = z.strictObject({ q: z.string().trim().min(2).max(80) });
