import { z } from 'zod';
import { COUNTRIES } from '../../geo/countries.js';
import type { GeoOutline, GeoPoint } from './geo.js';

/**
 * The other map games (page 44): each is Where in the world? played another way, on the same map, places, phones and
 * reveal. `play` says which: a pin (the standard), Whose flag? and Whose shape? (tap the country; a neighbour still
 * scores), Which way? (an arrow from city A whose tip is the guess), Neighbours (tap every country next door, in time),
 * Hot & cold (find a hidden city in as few taps as you can), Paint it (colour in an area) and Draw the border (two
 * neighbours as one shape: draw the border between them, geo/border.ts). Where & how many is the pin
 * with a number about the place after it (`count`). The scoring of each lives here so the server, the screens and the
 * tests read one rule.
 *
 * (Only types come from geo.ts: geo.ts reads these schemas when it is built, so this file must not need it at load.
 * Paint it's measuring, which needs geo.ts's inside test, is paintShares in geo.ts.)
 */
export const GEO_PLAYS = ['pin', 'flag', 'shape', 'compass', 'neighbours', 'hot-cold', 'paint', 'border'] as const;
export type GeoPlay = typeof GEO_PLAYS[number];
/** Games whose answer is a country of our map (the place is a country; the pack is Countries). */
export const COUNTRY_PLAYS: readonly GeoPlay[] = ['flag', 'shape', 'neighbours', 'border'];
export const isCountryPlay = (play: GeoPlay | undefined) => play !== undefined && COUNTRY_PLAYS.includes(play);
/** Games played on the map itself instead of with a pin (tapping countries or areas, painting, drawing): their only map choice is the borders on or off (`"map": { "see": "coast" }` or `"full"`). */
export const TAP_PLAYS: readonly GeoPlay[] = ['flag', 'shape', 'neighbours', 'hot-cold', 'paint', 'border'];
/** A tap game's map when the scene chose none: Neighbours has no borders (with them you simply see what borders it), the others do. */
export const geoTapStandard = (play: GeoPlay | undefined): 'full' | 'coast' => play === 'neighbours' ? 'coast' : 'full';
/** Whether a tap game hides the borders (and names) while playing; the reveal shows them. */
export const geoNoBorders = (play: GeoPlay | undefined, map: { see?: string | undefined } | undefined) => play !== undefined && TAP_PLAYS.includes(play) && (map?.see === 'coast' || map?.see === 'full' ? map.see : geoTapStandard(play)) === 'coast';

const Code = z.string().regex(/^[A-Z0-9]{3}$/);
const Point = z.strictObject({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });

/** The rules of each game (page 46, board 14), with their standards. */
export const GEO_RULES = {
  /** Whose flag / shape: what a neighbouring country scores (of 1,000). */
  near: { min: 0, max: 1000, standard: 700 },
  /** Neighbours: points for each country found (of 1,000 for the round). */
  each: { min: 10, max: 1000, standard: 100 },
  /** Neighbours: the seconds a wrong tap costs (ms). */
  wrongMs: { min: 0, max: 10_000, standard: 2000 },
  /** Hot & cold: found within this many km. */
  within: { min: 50, max: 2000, standard: 300 },
  /** Paint it: how much painting outside the lines costs (× the share of the area painted outside). */
  outside: { min: 0, max: 3, standard: 1 },
} as const;
const Rule = (rule: { min: number; max: number }) => z.number().int().min(rule.min).max(rule.max).optional();
export const GeoRulesSchema = z.strictObject({
  near: Rule(GEO_RULES.near),
  // Whose shape: the outline turned (not north-up any more).
  turn: z.boolean().optional(),
  // Which way: no map, only the rings and a compass (hard mode); `pair`: draw both cities by chance (a new pair each time).
  compassOnly: z.boolean().optional(), pair: z.boolean().optional(),
  each: Rule(GEO_RULES.each), wrongMs: Rule(GEO_RULES.wrongMs),
  within: Rule(GEO_RULES.within),
  // Hot & cold: the kilometres shown with each tap (off: only warmer or colder).
  showKm: z.boolean().optional(),
  // Paint it: two brush sizes and a rubber (off: one brush).
  brushes: z.boolean().optional(),
  outside: z.number().min(GEO_RULES.outside.min).max(GEO_RULES.outside.max).multipleOf(0.5).optional(),
});
export type GeoRules = z.infer<typeof GeoRulesSchema>;
export const geoRule = <K extends keyof typeof GEO_RULES>(rules: GeoRules | undefined, key: K): number => (rules?.[key] as number | undefined) ?? GEO_RULES[key].standard;

/** Which way?: city A, where the arrow starts (shown on the map, so not a secret). */
export const GeoFromSchema = z.strictObject({ at: Point, name: z.string().trim().min(1).max(120), names: z.partialRecord(z.enum(['en', 'nl', 'de', 'ro']), z.string().trim().min(1).max(120)).optional() });
export type GeoFrom = z.infer<typeof GeoFromSchema>;

// ---------- Where & how many: a number about the place (page 44, “What real data can be asked”) ----------
/**
 * What the number is. From the packs (made with the packs, page 44): people (Wikidata / GeoNames), height in metres,
 * seats, area in km². OpenStreetMap counts (made by scripts/geo/build-counts.ts; “on the map”). Live, fetched when the
 * place starts and kept for the round: the temperature and the local time (Open-Meteo), free share bikes (the city's
 * GBFS feed). Or the author's own question with their own number.
 */
export const GEO_ASKS = ['people', 'metres', 'seats', 'km2', 'osm', 'temperature', 'time', 'bikes', 'own'] as const;
export type GeoAsk = typeof GEO_ASKS[number];
export const GEO_LIVE_ASKS: readonly GeoAsk[] = ['temperature', 'time', 'bikes'];
/** The OpenStreetMap things a city's count can be about (the tags in scripts/geo/build-counts.ts). */
export const OSM_THINGS = ['bridges', 'cafes', 'playgrounds', 'traffic-signals', 'bike-parking', 'drinking-water'] as const;
export type OsmThing = typeof OSM_THINGS[number];
/** How much of the round the number is worth, next to the map: half (as much as the map), a third, a tenth. */
export const GEO_SHARES = { half: 1, third: 0.5, tenth: 1 / 9 } as const;
export const GeoCountSchema = z.strictObject({
  ask: z.enum(GEO_ASKS), osm: z.enum(OSM_THINGS).optional(),
  // The slider jumps ×10 (standard) or ×2 per step: you only need the right size.
  step: z.union([z.literal(2), z.literal(10)]).optional(),
  share: z.enum(['half', 'third', 'tenth']).optional(),
});
export type GeoCount = z.infer<typeof GeoCountSchema>;
/** A place's own number (the author's question, or a value the editor filled in), with where it comes from. */
export const GeoNumberSchema = z.strictObject({ value: z.number().finite().min(-1e12).max(1e12), question: z.string().trim().min(1).max(160).optional(), source: z.string().trim().max(120).optional() });
export type GeoNumber = z.infer<typeof GeoNumberSchema>;
/** How a number is guessed and scored: sizes (×10 slider, points halve each time you are 2× off), degrees, a clock. */
export type GeoScale = 'log' | 'degrees' | 'clock';
export const geoScaleOf = (ask: GeoAsk): GeoScale => ask === 'temperature' ? 'degrees' : ask === 'time' ? 'clock' : 'log';
/** The slider's ends: 1 to 100 million for sizes, −40 to 50 °C, the clock in minutes. */
export const GEO_SCALE_RANGE: Record<GeoScale, { min: number; max: number }> = { log: { min: 1, max: 1e9 }, degrees: { min: -40, max: 50 }, clock: { min: 0, max: 1439 } };

/**
 * The number's share of the points (0–1): halves every time the guess is 2× off (sizes), every 3 °C (degrees) or every
 * hour round the clock (the shorter way past midnight).
 */
export function geoNumberShare(guess: number, real: number, scale: GeoScale): number {
  if (!Number.isFinite(guess) || !Number.isFinite(real)) return 0;
  if (scale === 'log') return guess <= 0 || real <= 0 ? (guess === real ? 1 : 0) : 0.5 ** Math.abs(Math.log2(guess / real));
  if (scale === 'degrees') return 0.5 ** (Math.abs(guess - real) / 3);
  const off = Math.abs(guess - real) % 1440; return 0.5 ** (Math.min(off, 1440 - off) / 60);
}

// ---------- what a phone sends, and what the server reads in it ----------
/**
 * A map game's answer beside the pin. The phone sends: the country tapped (flag, shape), the countries tapped in order
 * with the moment of each (neighbours), every tap so far (hot & cold), the painted dots (paint it: [lat, lon, brush
 * radius in km]), the number (Where & how many). The server adds what it reads from it (steps away, right and wrong,
 * taps to find it, the share of the area painted and outside), so every screen shows the same.
 */
/** Draw the border: at most this many points in a line. */
export const GEO_LINE_MAX = 600;
/** Hot & cold: at most this many taps a round. */
export const GEO_PROBES_MAX = 40;
export const GeoPlayValueSchema = z.strictObject({
  country: Code.nullable().optional(),
  picks: z.array(z.strictObject({ code: Code, ms: z.number().int().min(0).max(600_000) })).max(60).optional(),
  done: z.literal(true).optional(),
  probes: z.array(Point).max(GEO_PROBES_MAX).optional(),
  paint: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180), z.number().int().min(5).max(2000)])).max(1500).optional(),
  // Draw the border: the line, as [lat, lon] points.
  line: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).max(GEO_LINE_MAX).optional(),
  number: z.number().finite().min(-1e12).max(1e12).optional(),
  // Written by the server.
  steps: z.number().int().min(0).max(99).optional(), right: z.number().int().min(0).max(60).optional(), wrong: z.number().int().min(0).max(60).optional(),
  total: z.number().int().min(0).max(60).optional(), taps: z.number().int().min(0).max(99).optional(), found: z.boolean().optional(),
  share: z.number().int().min(0).max(1000).optional(), outside: z.number().int().min(0).max(1000).optional(),
});
export type GeoPlayValue = z.infer<typeof GeoPlayValueSchema>;

// ---------- Whose flag? / Whose shape?: steps through the border graph ----------
const NEIGHBOURS = new Map(COUNTRIES.map(country => [country.code, country.neighbours]));
/** How many borders lie between two countries (0 the same, 1 next door…), through land borders on our map; null if none. */
export function countrySteps(from: string, to: string, most = 6): number | null {
  if (from === to) return 0;
  let edge = [from]; const seen = new Set(edge);
  for (let steps = 1; steps <= most && edge.length; steps++) {
    const next: string[] = [];
    for (const code of edge) for (const neighbour of NEIGHBOURS.get(code) ?? []) {
      if (neighbour === to) return steps;
      if (!seen.has(neighbour)) { seen.add(neighbour); next.push(neighbour); }
    }
    edge = next;
  }
  return null;
}
/**
 * The share of the points for a tap so many countries away: right 1, a neighbour `near` (700 of 1,000 standard), two
 * away 5/7 of that (500), three 3/7 (300), four 1.5/7 (150), further nothing (page 44: “further less”).
 */
export function countryShare(steps: number | null, near: number): number {
  if (steps === null) return 0;
  const r = near / 1000;
  return [1, r, r * 5 / 7, r * 3 / 7, r * 1.5 / 7][steps] ?? 0;
}

// ---------- Hot & cold ----------
export type HotWord = 'cold' | 'warm' | 'warmer' | 'colder' | 'hot';
/** What a tap says: Hot! within the distance; the first tap Warm or Cold; after that Warmer or Colder than the last. */
export function hotWord(km: number, previousKm: number | null, within: number): HotWord {
  if (km <= within) return 'hot';
  if (previousKm === null) return km < 2500 ? 'warm' : 'cold';
  return km < previousKm ? 'warmer' : 'colder';
}
/** The taps it took to get within the distance (1 the first tap), or null when no tap did. */
export function tapsToFind(probes: readonly GeoPoint[], target: GeoPoint, within: number, distance: (a: GeoPoint, b: GeoPoint) => number): number | null {
  const index = probes.findIndex(probe => distance(probe, target) <= within);
  return index < 0 ? null : index + 1;
}
/** The share of the points for finding it in so many taps: all of it in one, a tenth less each tap after, at least a tenth. */
export const hotShare = (taps: number | null) => taps === null ? 0 : Math.max(0.1, 1 - (taps - 1) * 0.1);

// ---------- Paint it ----------
/** Paint it's share of the points: the area covered less what was painted outside it (times its cost), never below 0. */
export const paintShare = (share: number, outside: number, cost: number) => Math.max(0, Math.min(1, share - outside * cost));

// ---------- Which way? ----------
const radians = (degrees: number) => degrees * Math.PI / 180;
/** The direction from A to B at the start (degrees clockwise from north). */
export function geoBearing(a: GeoPoint, b: GeoPoint): number {
  const y = Math.sin(radians(b.lon - a.lon)) * Math.cos(radians(b.lat));
  const x = Math.cos(radians(a.lat)) * Math.sin(radians(b.lat)) - Math.sin(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.cos(radians(b.lon - a.lon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
export const COMPASS_WORDS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'] as const;
export type CompassWord = typeof COMPASS_WORDS[number];
/** A direction in words: the nearest of the eight compass points. */
export const compassWord = (bearing: number): CompassWord => COMPASS_WORDS[Math.round(((bearing % 360) + 360) % 360 / 45) % 8]!;
/** The point so many km from A in a direction (degrees clockwise from north). */
export function geoAlong(a: GeoPoint, bearing: number, km: number): GeoPoint {
  const d = km / 6371; const lat = radians(a.lat); const turn = radians(bearing);
  const to = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(turn));
  const lon = radians(a.lon) + Math.atan2(Math.sin(turn) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(to));
  return { lat: to * 180 / Math.PI, lon: ((lon * 180 / Math.PI + 540) % 360 + 360) % 360 - 180 };
}
/** How far the arrow's first direction stays from the right one. */
export const COMPASS_ARROW_AWAY = 60;
/** The standard “halve every” for Which way? (page 44: points halve every 500 km from the real city). */
export const COMPASS_HALVE_KM = 500;

// ---------- Whose shape?: the outline as a picture, without where it is ----------
/**
 * A country's outline as an SVG path in a 1000 × 1000 box, centred, north up or turned by `turn` degrees. Only the
 * shape goes to the phones: no latitudes or longitudes, so the outline cannot be looked up. Rings smaller than a
 * thousandth of the box are left out (specks of islands).
 */
export function shapePath(outline: GeoOutline, turn = 0): string {
  const polygons = outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
  const rings = polygons.flatMap(polygon => polygon) as [number, number][][];
  // Longitudes kept continuous with the first ring (a country across the date line stays one shape).
  const first = rings[0]?.[0]?.[0] ?? 0;
  const unwrap = (lon: number) => lon - 360 * Math.round((lon - first) / 360);
  let south = 90, north = -90;
  for (const ring of rings) for (const [, lat] of ring) { south = Math.min(south, lat); north = Math.max(north, lat); }
  const k = Math.cos(radians((south + north) / 2));
  const angle = radians(turn); const cos = Math.cos(angle); const sin = Math.sin(angle);
  const projected = rings.map(ring => ring.map(([lon, lat]) => { const x = unwrap(lon) * k; const y = -lat; return [x * cos - y * sin, x * sin + y * cos] as [number, number]; }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const ring of projected) for (const [x, y] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const scale = 960 / Math.max(1e-9, maxX - minX, maxY - minY);
  const offsetX = (1000 - (maxX - minX) * scale) / 2; const offsetY = (1000 - (maxY - minY) * scale) / 2;
  const ringArea = (ring: [number, number][]) => Math.abs(ring.reduce((sum, [x, y], index) => { const [x2, y2] = ring[(index + 1) % ring.length]!; return sum + x * y2 - x2 * y; }, 0) / 2);
  return projected.map(ring => ring.map(([x, y]) => [(x - minX) * scale + offsetX, (y - minY) * scale + offsetY] as [number, number]))
    .filter(ring => ring.length >= 4 && ringArea(ring) >= 1000)
    .map(ring => ring.map(([x, y], index) => `${index ? 'L' : 'M'}${Math.round(x)} ${Math.round(y)}`).join('') + 'Z').join('');
}
/** A run's own turn for Whose shape? (from its id, the same on every screen and after a reload): 40–320°. */
export const shapeTurn = (seed: string) => 40 + [...seed].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 281, 7);
