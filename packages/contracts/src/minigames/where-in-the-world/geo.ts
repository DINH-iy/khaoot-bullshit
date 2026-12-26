import { z } from 'zod';
import { MAX_GEO_PLACES, PackDrawSchema } from '../../geo/packs.js';
import { GEO_PLAYS, GeoCountSchema, GeoFromSchema, GeoNumberSchema, GeoRulesSchema } from './modes.js';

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
// The answer's name in the game's other languages (a pack place has all four; each screen shows its own).
const AnswerNames = z.partialRecord(z.enum(['en', 'nl', 'de', 'ro']), z.string().trim().min(1).max(120));
export const GeoAnswerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('spot'), at: GeoPointSchema, name: z.string().trim().max(120).optional(), names: AnswerNames.optional() }),
  z.strictObject({ kind: z.enum(GEO_AREA_KINDS), at: GeoPointSchema, name: z.string().trim().min(1).max(120), names: AnswerNames.optional(), outline: GeoOutlineSchema }),
]);
/** The answer's name in a language (its own name when it has none in that language). */
export const geoAnswerName = (answer: GeoAnswer, language: string): string | undefined => answer.names?.[language as 'en'] ?? answer.name;
export type GeoAnswer = z.infer<typeof GeoAnswerSchema>;

/** What players see of the map while guessing (page 46, Configure minigame › Map; page 43, Map tab). */
export const GEO_MAP_KINDS = ['full', 'coast', 'fog', 'blind'] as const;
export type GeoMapKind = typeof GEO_MAP_KINDS[number];
/** Fog of war: how far one tap clears, in km (real distance, the same at every zoom). */
export const GEO_FOG_KM = { min: 100, max: 2000, standard: 700 } as const;
/** Taps cost points: this much for every tap after the free ones (page 43: −20 after the third). */
export const GEO_TAP_COST_MILLI = 20_000n; export const GEO_FREE_TAPS = 3;
/** The fog lifting by itself is gone this long before the time is up. */
export const GEO_FOG_GONE_BEFORE_MS = 5000;
/**
 * `see`: the full map (standard), only coastlines (no borders, no country names), fog of war (dark until a tap clears
 * around it) or blind (only the grid; the equator and 0° brighter, and north). `fogKm`: one tap clears this far.
 * `fogLifts`: the fog thins by itself from the edges in, gone 5 s before the end. `tapCost`: every tap after the third
 * costs 20 points. `fogLines`: false takes away the lines to help over the fog (the equator, 30 and 60 degrees, the poles, a scale). `names`: true shows the place names (standard: none, they give answers away). `canSwitch`: false takes away the globe / flat switch.
 * `screen`: what the shared screen shows while guessing: the clue only (standard) or the same map.
 */
export const GeoMapSchema = z.strictObject({
  see: z.enum(GEO_MAP_KINDS).optional(),
  fogKm: z.number().int().min(GEO_FOG_KM.min).max(GEO_FOG_KM.max).optional(),
  fogLifts: z.boolean().optional(), tapCost: z.boolean().optional(), fogLines: z.boolean().optional(),
  names: z.boolean().optional(), canSwitch: z.boolean().optional(),
  screen: z.enum(['clue', 'map']).optional(),
});
export type GeoMap = z.infer<typeof GeoMapSchema>;
/** Points a pin loses for its fog taps (only with fog of war and Taps cost points). */
export function geoTapCostMilli(map: GeoMap | undefined, taps: number | undefined): bigint {
  if (map?.see !== 'fog' || !map.tapCost || !taps) return 0n;
  return BigInt(Math.max(0, Math.min(999, taps) - GEO_FREE_TAPS)) * GEO_TAP_COST_MILLI;
}

/**
 * A round's settings. `answer`: kept on the server until the reveal (unless `showArea`). `inside`: a pin inside the
 * area is spot on (default on); off, every pin is measured to the area's label point. `view`: what the shared screen
 * shows and phones open with (players may switch on their phone). `showArea`: the area is drawn on the phones
 * while guessing. `showCountry`: the country under the pin shows bottom left (default off).
 */
export const GeoSettingsSchema = z.strictObject({
  answer: GeoAnswerSchema,
  inside: z.boolean().optional(),
  view: z.enum(['globe', 'flat']).optional(),
  showArea: z.boolean().optional(),
  showCountry: z.boolean().optional(),
  // Several places in one scene (page 46: 1 to 20), played one after another; `answer` is then the first one's.
  places: z.array(z.lazy(() => GeoRoundSchema)).min(1).max(MAX_GEO_PLACES).optional(),
  // A pack the places were drawn from; `live`: every room draws its own when the scene starts (`places` are examples).
  draw: PackDrawSchema.optional(),
  // The clue of a drawn place: its name on the screens (the place's own picture or text otherwise).
  clue: z.enum(['name', 'photo', 'text', 'street']).optional(),
  // Street view as the clue (pages 45 and 46): who looks around (everyone on their phone, or only the host on the shared
  // screen) and whether players may walk along the street (off: they look around from one spot).
  street: z.strictObject({ who: z.enum(['everyone', 'host']).optional(), walk: z.boolean().optional() }).optional(),
  // Surprise me (page 43, board 05): pack places with a real photo near each, found in the editor from these sources.
  surprise: z.strictObject({ mapillary: z.boolean().optional(), commons: z.boolean().optional(), google: z.boolean().optional() }).optional(),
  // Spare places found in the editor with their street or photo, for the host's Swap (owner, 23 Dec 2026: lookups only
  // in the editor). Never sent to a phone or screen.
  spares: z.array(z.lazy(() => GeoRoundSchema)).max(10).optional(),
  // Set for each run (never authored): the street or found photo's credit of the place being played, for the screens.
  // A Google street sends only `google` and the way to face first (its panorama is the run's secret, and its pictures
  // come from /api/geo/street/<run>/<0-3>, owner 24 Dec 2026), never its id.
  shown: z.strictObject({ street: z.union([z.strictObject({ id: z.string().regex(/^\d{1,24}$/), pano: z.boolean() }),
    z.strictObject({ google: z.literal(true), heading: z.number().min(0).max(360) })]).optional(), credit: z.lazy(() => GeoCreditSchema).optional() }).optional(),
  // The map's reveal (page 46, Reveal panel): everyone's pins, the lines to the answer, the fly-in to the closest three, its speed.
  // Several places: the scene's points are a total, split evenly over the places (page 46, owner 22 Dec), not points for each place.
  split: z.boolean().optional(),
  // What players see of the map (GeoMapSchema).
  map: GeoMapSchema.optional(),
  // Players add their own photos in the lobby (owner, 22 Dec 2026); they are played after the scene's own places.
  players: z.lazy(() => GeoPlayersPhotosSchema).optional(),
  reveal: z.strictObject({ pins: z.boolean().optional(), lines: z.boolean().optional(), fly: z.boolean().optional(), speed: z.enum(['slow', 'normal', 'fast']).optional() }).optional(),
  // The other map games (page 44, modes.ts): how this scene is played (a pin when absent) and its rules.
  play: z.enum(GEO_PLAYS).optional(),
  rules: GeoRulesSchema.optional(),
  // Which way?: city A for every place (a place may have its own `start`).
  start: GeoFromSchema.optional(),
  // Where & how many: after the pin, a number about the place (page 44, board 31).
  count: GeoCountSchema.optional(),
  // Set for each run (never authored, never sent): the run's country (flag, shape, neighbours) and the real number.
  secret: z.strictObject({ street: z.lazy(() => GoogleStreetSchema.omit({ credit: true })).optional(), code: z.string().regex(/^[A-Z0-9]{3}$/).optional(), with: z.string().regex(/^[A-Z0-9]{3}$/).optional(), number: z.number().finite().optional(), numberSource: z.string().max(120).optional(), question: z.string().max(160).optional(), playMs: z.number().int().min(0).optional() }).optional(),
});
export type GeoSettings = z.infer<typeof GeoSettingsSchema>;

/**
 * One place of a scene. `answer`: where it is (kept on the server until its reveal). `picture`: its photo, shown as the
 * clue (served by id, so neither its address nor its file name says where it is). `text`: a line of text as the clue.
 * `from`: picked by hand, drawn from a pack (`packId`: the pack's place, so a room never gets it twice) or a photo's
 * own location.
 */
export const GeoRoundSchema = z.strictObject({
  answer: GeoAnswerSchema,
  picture: z.strictObject({ id: z.uuid() }).optional(),
  text: z.string().trim().min(1).max(200).optional(),
  from: z.enum(['hand', 'pack', 'photo']).optional(),
  packId: z.string().max(40).optional(),
  // A pack place's country (our code), for the editor's list; never shown before the reveal.
  country: z.string().regex(/^[A-Z0-9]{3}$/).optional(),
  // A locked place stays when the others are drawn again.
  kept: z.boolean().optional(),
  // Street view (page 45): the Mapillary picture near the place, a 360° panorama or not, with its credit; `picture` is
  // then a still of it in the library (the photo a phone falls back on, page 48 board 11, and the reveal's small picture).
  // A Google street (owner, 24 Dec 2026): its panorama and the heading that faces the place, with no still in the
  // library (Google's terms do not allow keeping its pictures); the run's pictures come from our server, live.
  // Surprise me keeps a Google photo here too, as the street its picture comes from.
  street: z.union([z.strictObject({ id: z.string().regex(/^\d{1,24}$/), pano: z.boolean(), credit: z.lazy(() => GeoCreditSchema) }), z.lazy(() => GoogleStreetSchema)]).optional(),
  // A photo found for Surprise me (page 43, board 05): where it is from, and its credit, shown while it shows.
  credit: z.lazy(() => GeoCreditSchema).optional(),
  // Draw the border: the neighbour whose border with this place's country is drawn (left out: the longest border).
  with: z.string().regex(/^[A-Z0-9]{3}$/).optional(),
  // Which way?: this place's own city A (the scene's `start` otherwise).
  start: GeoFromSchema.optional(),
  // Where & how many: the place's own number (the author's question, or a value from the data filled in by the editor).
  number: GeoNumberSchema.optional(),
});
export type GeoRound = z.infer<typeof GeoRoundSchema>;
/** A found photo's credit (its licence asks for it): Mapillary or Wikimedia Commons, the photographer, the licence. */
export const GeoCreditSchema = z.strictObject({ source: z.enum(['mapillary', 'commons', 'google']), by: z.string().trim().max(80), licence: z.string().trim().max(40) });
export type GeoCredit = z.infer<typeof GeoCreditSchema>;
/** “Mapillary · CC BY-SA · @lisboa_walks” (the boards' credit line). */
export const geoCreditLine = (credit: GeoCredit) => [credit.source === 'mapillary' ? 'Mapillary' : credit.source === 'google' ? 'Google Street View' : 'Wikimedia Commons', credit.licence, credit.by].filter(Boolean).join(' · ');
/** A Google Street View panorama (its id, never sent to a phone or screen) and the heading from it to the place. */
export const GoogleStreetSchema = z.strictObject({ google: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/), heading: z.number().min(0).max(360), credit: GeoCreditSchema });
export type GoogleStreet = z.infer<typeof GoogleStreetSchema>;
/** A Google street's four pictures: the way to the place first, then a quarter turn right each. */
export const GOOGLE_STREET_VIEWS = 4;
/** The stand-in id of a Google street's still in a run's scene: views turn it into that run's own picture address. */
export const GOOGLE_STILL_MEDIA_ID = '00000000-0000-4000-8000-00000000600e';
/** Spare places with their street or photo, kept for the host's Swap (the schema above allows this many). */
export const GEO_MAX_SPARES = 10;
/** Street view: a phone whose street has not loaded in this time gets the still photo instead (page 48, board 11). */
export const GEO_STREET_TIMEOUT_MS = 5000;
/** Street view and found photos only search this close to a place (page 43: within 50 m). */
export const GEO_STREET_RADIUS_M = 50;
/** With nothing within the radius, the search widens to this (a spot tapped in a block, a park or a square). */
export const GEO_STREET_WIDER_M = 200;
/**
 * A place in the host's Places list (page 48, board 13; only the host gets it): its name and spot, and whether Swap
 * (another place from the scene's pack) and Remove (a place to come is left out tonight) may be used on it.
 */
export const GeoPlaceViewSchema = z.strictObject({
  index: z.number().int().min(0), name: z.string().max(120), names: z.partialRecord(z.enum(['en', 'nl', 'de', 'ro']), z.string().max(120)).optional(),
  at: GeoPointSchema, kind: z.enum(GEO_ANSWER_KINDS), swap: z.boolean(), remove: z.boolean(),
});
export type GeoPlaceView = z.infer<typeof GeoPlaceViewSchema>;
/**
 * A photo a player added in the lobby (page 42: “Players can add photos from their phone before the game”). The file is
 * kept with the room's files, cleaned of all metadata; its place (read from the photo, or the pin the player dropped)
 * is the answer and stays on the server until the reveal.
 */
export const GEO_PHOTOS_PER_PLAYER = { min: 1, max: 5, standard: 3 } as const;
export const MAX_ROOM_PHOTOS = 120;
export const GeoRoomPhotoSchema = z.strictObject({
  id: z.uuid(), playerId: z.uuid(), at: GeoPointSchema.nullable(), name: z.string().max(120).nullable(), country: z.string().max(3).nullable(), addedAt: z.string().datetime(),
});
export type GeoRoomPhoto = z.infer<typeof GeoRoomPhotoSchema>;
/** What a phone sees of its own photos in the lobby (never the place): whether each has a place yet. */
export const GeoOwnPhotoSchema = z.strictObject({ id: z.uuid(), located: z.boolean(), url: z.string().max(200) });
export const GeoLobbyPhotosSchema = z.strictObject({ max: z.number().int().min(1).max(5), own: z.array(GeoOwnPhotoSchema).max(5), total: z.number().int().min(0).max(MAX_ROOM_PHOTOS) });
/** The players' photos of a scene: how many each may add, and when the screens say whose photo it is. */
export const GeoPlayersPhotosSchema = z.strictObject({ max: z.number().int().min(1).max(5).optional(), owner: z.enum(['after', 'now', 'never']).optional() });
export type GeoPlayersPhotos = z.infer<typeof GeoPlayersPhotosSchema>;
export type GeoLobbyPhotos = z.infer<typeof GeoLobbyPhotosSchema>;
/** Joined while a place was played: with this much time left they still play it (page 48). */
export const GEO_JOIN_PLAY_MS = 10_000;
/** The places a scene plays, in order: its list, or its one answer (a game from before places). */
export const geoRounds = (settings: GeoSettings): GeoRound[] => settings.places?.length ? settings.places : [{ answer: settings.answer }];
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

/** A ring that crosses the date line jumps by almost 360°: as one continuous run of longitudes. */
function unwrapped(ring: [number, number][]): [number, number][] {
  const run: [number, number][] = [];
  for (const [x, y] of ring) {
    const previous = run.at(-1)?.[0]; let next = x;
    if (previous !== undefined) while (next - previous > 180) next -= 360;
    if (previous !== undefined) while (previous - next > 180) next += 360;
    run.push([next, y]);
  }
  return run;
}
const TURNS = [0, 360, -360, 720, -720];
/** Marks the cells of one line of latitude that an unwrapped ring holds. */
function fillLine(cells: Uint8Array, ring: [number, number][], lat: number, column: (lon: number) => number, value: 0 | 1) {
  const crossings: number[] = [];
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const [x1, y1] = ring[previous]!; const [x2, y2] = ring[index]!;
    if ((y1 > lat) !== (y2 > lat)) crossings.push((x2 - x1) * (lat - y1) / (y2 - y1) + x1);
  }
  crossings.sort((one, two) => one - two);
  for (const turn of TURNS) for (let index = 0; index + 1 < crossings.length; index += 2) cells.fill(value, column(crossings[index]! - turn), column(crossings[index + 1]! - turn));
}

/** Whether a ring holds the point (ray casting on longitude and latitude, also across the date line). */
function ringHolds(ring: [number, number][], { lat, lon }: GeoPoint): boolean {
  const run = unwrapped(ring);
  let inside = false;
  for (const shift of TURNS) {
    const x = lon + shift; let crossings = false;
    for (let index = 0, previous = run.length - 1; index < run.length; previous = index++) {
      const [x1, y1] = run[previous]!; const [x2, y2] = run[index]!;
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

/**
 * How much of the real area was painted, and how much was painted outside it, both as a share of the real area. The
 * map is sampled on a grid (about 110 cells across the area and the painting together), each cell weighted by its
 * size on the globe; a brush dot covers the cells within its radius.
 */
export function paintShares(outline: GeoOutline, dots: readonly [number, number, number][]): { share: number; outside: number } {
  const rings = outline.type === 'Polygon' ? [outline.coordinates[0]!] : outline.coordinates.map(polygon => polygon[0]!);
  let west = 180, east = -180, south = 90, north = -90;
  for (const ring of rings) for (const [lon, lat] of ring) { west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat); }
  for (const [lat, lon, km] of dots) {
    const dLat = km / 110.57; const dLon = km / (111.32 * Math.max(0.05, Math.cos(lat * Math.PI / 180)));
    west = Math.min(west, lon - dLon); east = Math.max(east, lon + dLon); south = Math.max(-90, Math.min(south, lat - dLat)); north = Math.min(90, Math.max(north, lat + dLat));
  }
  const width = Math.max(1e-6, east - west); const height = Math.max(1e-6, north - south);
  const cell = Math.max(width, height) / 110; const columns = Math.max(1, Math.ceil(width / cell)); const lines = Math.max(1, Math.ceil(height / cell));
  // A line of the grid at a time: where it crosses the edges, and where the dots reach on it. (Asking for every cell
  // whether the outline holds it took so long that a few people painting kept a small server busy; 25 Dec 2026.)
  const polygons = polygonsOf(outline).map(polygon => polygon.map(unwrapped));
  const inside = new Uint8Array(columns); const hole = new Uint8Array(columns); const painted = new Uint8Array(columns);
  const column = (lon: number) => Math.max(0, Math.min(columns, Math.ceil((lon - west) / cell - 0.5)));
  let area = 0, covered = 0, outside = 0;
  for (let row = 0; row < lines; row++) {
    const lat = south + (row + 0.5) * cell; const weight = Math.cos(lat * Math.PI / 180); const kmPerLon = 111.32 * weight;
    inside.fill(0); painted.fill(0);
    for (const [edge, ...holes] of polygons) {
      if (!holes.length) { fillLine(inside, edge!, lat, column, 1); continue; }
      hole.fill(0); fillLine(hole, edge!, lat, column, 1); for (const ring of holes) fillLine(hole, ring, lat, column, 0);
      for (let index = 0; index < columns; index++) if (hole[index]) inside[index] = 1;
    }
    for (const [dotLat, dotLon, km] of dots) {
      const dy = (lat - dotLat) * 110.57; if (Math.abs(dy) > km || kmPerLon <= 0) continue;
      const reach = Math.sqrt(km * km - dy * dy) / kmPerLon; painted.fill(1, column(dotLon - reach), column(dotLon + reach));
    }
    for (let index = 0; index < columns; index++) if (inside[index]) { area += weight; if (painted[index]) covered += weight; } else if (painted[index]) outside += weight;
  }
  return area > 0 ? { share: covered / area, outside: outside / area } : { share: 0, outside: dots.length ? 1 : 0 };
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
export function flightPath(from: GeoPoint, to: GeoPoint, progress = 1, steps = 64, bowed = true): [number, number][] {
  const a = vector(from); const b = vector(to); const total = angle(a, b);
  if (total < 1e-9 || progress <= 0) return [[from.lon, from.lat]];
  // `bowed` false: straight along the great circle (Which way?'s arrows, page 44).
  const normal = unit(cross(a, b)); const bow = bowed ? Math.min(0.12, total * 0.16) : 0;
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

/** Admin › Street view: the owner's Mapillary token (a client token, "MLY|…"), shown again only by its end. */
export const MapillaryKeyAddSchema = z.object({ token: z.string().trim().min(10).max(300).regex(/^[A-Za-z0-9|_-]+$/) }).strict();
export const MapillaryKeyListedSchema = z.union([z.object({ set: z.literal(false) }).strict(), z.object({ set: z.literal(true), ending: z.string().max(4), addedAt: z.iso.datetime() }).strict()]);
export type MapillaryKeyListed = z.infer<typeof MapillaryKeyListedSchema>;
/** The owner's Google Maps Platform key for Street View (Admin › Street view), listed like the Mapillary token. */
export const GoogleStreetKeyAddSchema = z.object({ token: z.string().trim().min(20).max(120).regex(/^[A-Za-z0-9_-]+$/) }).strict();
/** The editor asks for a street (street view) or a photo (Surprise me, from the sources switched on) near each place. */
export const GeoFindSchema = z.object({ kind: z.enum(['street', 'surprise']), places: z.array(z.object({ at: GeoPointSchema }).strict()).min(1).max(MAX_GEO_PLACES + 10),
  mapillary: z.boolean().optional(), commons: z.boolean().optional(), google: z.boolean().optional() }).strict();
// A Google find has no picture in the library: `street` says which panorama its pictures come from.
const GeoFoundSchema = z.object({ picture: z.object({ id: z.uuid() }).strict().optional(), credit: GeoCreditSchema,
  street: z.union([z.object({ id: z.string().regex(/^\d{1,24}$/), pano: z.boolean() }).strict(), GoogleStreetSchema.omit({ credit: true })]).optional() }).strict();
/** `failed`: the places whose lookup went wrong (a service down or slow), as against nothing found near them. */
export const GeoFindReplySchema = z.object({ mapillary: z.boolean(), google: z.boolean().optional(), found: z.array(GeoFoundSchema.nullable()), failed: z.array(z.number().int().min(0)).optional() }).strict();
export type GeoFound = z.infer<typeof GeoFoundSchema>;
