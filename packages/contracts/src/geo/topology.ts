import { outlineContains, type GeoOutline, type GeoPoint } from '../minigames/where-in-the-world/geo.js';

/**
 * Our own country shapes (page 48, “Borders: as the Dutch government sees them”) ship as TopoJSON: every border is
 * stored once and shared by the two countries on either side, which keeps the file small (about 110 kB gzipped for
 * the detailed set) and tells us which countries touch. These few functions read it; no map library is needed, so
 * the server, the build script and the phones all read the same shapes the same way.
 */
export interface CountryTopology {
  type: 'Topology';
  /** Quantized: positions are whole numbers, each arc's points stored as steps from the one before. */
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: [number, number][][];
  objects: { countries: { type: 'GeometryCollection'; geometries: TopoCountry[] } };
}
/** One country: its code (countries.ts) and its outline as arcs (a negative index runs an arc backwards). */
export type TopoCountry = { properties: { code: string } } & (
  | { type: 'Polygon'; arcs: number[][] }
  | { type: 'MultiPolygon'; arcs: number[][][] });
/** The file that ships: the detailed shapes, a lighter set for far-out views, and the date the borders were checked. */
export interface CountryShapesFile { checked: string; hi: CountryTopology; lo: CountryTopology }

type Line = [number, number][];
/** A country decoded into a GeoJSON outline (positions [lon, lat]). */
export interface CountryShape { code: string; outline: GeoOutline; box: [west: number, south: number, east: number, north: number] }

/** Every arc as real [lon, lat] positions. */
export function decodeArcs(topology: CountryTopology): Line[] {
  const [sx, sy] = topology.transform.scale; const [tx, ty] = topology.transform.translate;
  return topology.arcs.map(arc => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty] as [number, number]; }); });
}

const arcAt = (arcs: Line[], index: number): Line => index >= 0 ? arcs[index]! : [...arcs[~index]!].reverse();
/** A ring from its arcs: each arc starts where the one before ended, so that point is not repeated. */
function ring(arcs: Line[], indexes: number[]): Line {
  const points: Line = [];
  indexes.forEach((index, position) => { const line = arcAt(arcs, index); points.push(...(position === 0 ? line : line.slice(1))); });
  const first = points[0]; const last = points.at(-1);
  if (first && last && (first[0] !== last[0] || first[1] !== last[1])) points.push([first[0], first[1]]);
  return points;
}
const polygonsOf = (country: TopoCountry): number[][][] => country.type === 'Polygon' ? [country.arcs] : country.arcs;

/** Every country as an outline with its bounding box (for a quick first test before the exact one). */
export function decodeCountries(topology: CountryTopology): CountryShape[] {
  const arcs = decodeArcs(topology);
  return topology.objects.countries.geometries.map(country => {
    const coordinates = polygonsOf(country).map(polygon => polygon.map(indexes => ring(arcs, indexes)));
    let west = 180, south = 90, east = -180, north = -90;
    for (const polygon of coordinates) for (const [lon, lat] of polygon[0] ?? []) { west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat); }
    const outline = (coordinates.length === 1 ? { type: 'Polygon', coordinates: coordinates[0] } : { type: 'MultiPolygon', coordinates }) as GeoOutline;
    return { code: country.properties.code, outline, box: [west, south, east, north] };
  });
}

/** Which arcs each country uses (both directions count as the same arc). */
function arcUse(topology: CountryTopology): Map<number, string[]> {
  const use = new Map<number, string[]>();
  for (const country of topology.objects.countries.geometries) for (const polygon of polygonsOf(country)) for (const indexes of polygon) for (const index of indexes) {
    const arc = index >= 0 ? index : ~index; const users = use.get(arc) ?? [];
    if (!users.includes(country.properties.code)) users.push(country.properties.code);
    use.set(arc, users);
  }
  return use;
}

/**
 * The lines to draw: land borders (an arc two countries share) and coastlines (an arc only one country uses). A
 * border that touches one of `dashed` (areas drawn with a dashed edge, like Western Sahara) comes out separately.
 */
export function countryLines(topology: CountryTopology, dashed: ReadonlySet<string> = new Set()): { borders: Line[]; dashed: Line[]; coasts: Line[] } {
  const arcs = decodeArcs(topology); const result = { borders: [] as Line[], dashed: [] as Line[], coasts: [] as Line[] };
  for (const [arc, users] of arcUse(topology)) {
    if (users.length < 2) result.coasts.push(arcs[arc]!);
    else (users.some(code => dashed.has(code)) ? result.dashed : result.borders).push(arcs[arc]!);
  }
  return result;
}

/** Countries that share a land border, worked out from the shapes themselves (an arc used by both). */
export function countryNeighbours(topology: CountryTopology): Map<string, string[]> {
  const neighbours = new Map<string, Set<string>>();
  for (const users of arcUse(topology).values()) for (const a of users) for (const b of users) if (a !== b) {
    const set = neighbours.get(a) ?? new Set<string>(); set.add(b); neighbours.set(a, set);
  }
  return new Map([...neighbours].map(([code, set]) => [code, [...set].sort()]));
}

/** The country holding a point, or null for the sea (and for places our map leaves out). */
export function countryAtPoint(shapes: readonly CountryShape[], point: GeoPoint): string | null {
  for (const shape of shapes) {
    const [west, south, east, north] = shape.box;
    if (point.lat < south || point.lat > north) continue;
    // A box across the date line (east past 180, or the whole width) cannot rule a longitude out.
    if (east - west < 350 && east <= 180 && west >= -180 && (point.lon < west || point.lon > east)) continue;
    if (outlineContains(shape.outline, point)) return shape.code;
  }
  return null;
}
