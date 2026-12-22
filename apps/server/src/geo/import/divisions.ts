import { GeoOutlineSchema, type GeoPlaceKind } from '@party/contracts';
import { placeKey } from '../places.js';
import { outlineArea, simplifyOutline } from './simplify.js';

/**
 * One Overture Maps `division_area` feature (exported as GeoJSON, one per line) as a row of our places table.
 * Overture's subtypes become the editor's tags: a country (or dependency) is a Country, a region or county a Region,
 * a locality a City, a neighbourhood a Spot (its middle point; the editor may still use its outline).
 * Properties read: `id` or `division_id`, `names.primary` (or `name`), `subtype`, `country` (ISO code), `region`
 * (ISO code), `population` (optional, from the matching `division`).
 */
const KINDS: Record<string, GeoPlaceKind> = { country: 'country', dependency: 'country', region: 'region', county: 'region', localadmin: 'city', locality: 'city',
  macrohood: 'spot', neighborhood: 'spot', microhood: 'spot' };

export interface DivisionFeature { type?: string; id?: unknown; properties?: Record<string, unknown> | null; geometry?: unknown }
export interface PlaceRow {
  id: string; kind: GeoPlaceKind; name: string; searchKey: string; country: string; countryCode: string; region: string;
  lat: number; lon: number; south: number; north: number; west: number; east: number; rank: bigint; areaKm2: number | null; outline: unknown;
}
/** Country and region names by their ISO codes, from the countries and regions in the same export. */
export interface Names { countries: Map<string, string>; regions: Map<string, string> }

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
export const featureName = (properties: Record<string, unknown>) =>
  text((properties['names'] as { primary?: unknown } | undefined)?.primary) || text(properties['name']);

/** Collects the names of countries and regions (first pass over the file). */
export function collectNames(feature: DivisionFeature, names: Names) {
  const properties = feature.properties ?? {}; const subtype = text(properties['subtype']); const name = featureName(properties);
  if (!name) return;
  if (subtype === 'country' && text(properties['country'])) names.countries.set(text(properties['country']), name);
  if (subtype === 'region' && text(properties['region'])) names.regions.set(text(properties['region']), name);
}

/** The row for a feature, or null for one we do not keep (another subtype, no name, no usable outline). */
export function placeRow(feature: DivisionFeature, names: Names): PlaceRow | null {
  const properties = feature.properties ?? {};
  const kind = KINDS[text(properties['subtype'])]; const name = featureName(properties);
  const id = text(properties['division_id']) || text(properties['id']) || text(feature.id);
  if (!kind || !name || !id || id.length > 64) return null;
  const parsed = GeoOutlineSchema.safeParse(closeRings(feature.geometry));
  // Very large outlines fail the schema's point limit: simplify first, then check.
  const raw = parsed.success ? parsed.data : rawOutline(feature.geometry);
  if (!raw) return null;
  const outline = simplifyOutline(raw); if (!outline) return null;
  const checked = GeoOutlineSchema.safeParse(outline); if (!checked.success) return null;
  const positions = (checked.data.type === 'Polygon' ? [checked.data.coordinates] : checked.data.coordinates).flat(2) as [number, number][];
  const lats = positions.map(([, lat]) => lat); const lons = positions.map(([lon]) => lon);
  let west = Math.min(...lons); let east = Math.max(...lons);
  // A place across the date line (Fiji, Chukotka): its box runs from the west edge past 180 to the east edge.
  if (east - west > 180) { const shifted = lons.map(lon => lon < 0 ? lon + 360 : lon); west = Math.min(...shifted); east = Math.max(...shifted) - 360; }
  const area = Math.round(outlineArea(checked.data));
  const middle = middleOf(properties, checked.data.type === 'Polygon' ? checked.data.coordinates[0]! : largestShell(checked.data.coordinates));
  const code = text(properties['country']).slice(0, 2).toUpperCase();
  const population = Number(properties['population']);
  return {
    id, kind, name: name.slice(0, 200), searchKey: placeKey(name), countryCode: code, country: kind === 'country' ? '' : names.countries.get(code) ?? code,
    region: kind === 'city' || kind === 'spot' ? names.regions.get(text(properties['region'])) ?? '' : '',
    lat: middle.lat, lon: middle.lon, south: Math.min(...lats), north: Math.max(...lats), west, east,
    // Population where known; otherwise the area (a country before a village of the same name).
    rank: BigInt(Math.round(Number.isFinite(population) && population > 0 ? population : area)), areaKm2: area, outline: checked.data,
  };
}

function closeRings(geometry: unknown): unknown {
  const shape = geometry as { type?: string; coordinates?: unknown } | null;
  const close = (ring: [number, number][]) => ring.length && (ring[0]![0] !== ring.at(-1)![0] || ring[0]![1] !== ring.at(-1)![1]) ? [...ring, ring[0]!] : ring;
  if (shape?.type === 'Polygon' && Array.isArray(shape.coordinates)) return { type: 'Polygon', coordinates: (shape.coordinates as [number, number][][]).map(close) };
  if (shape?.type === 'MultiPolygon' && Array.isArray(shape.coordinates)) return { type: 'MultiPolygon', coordinates: (shape.coordinates as [number, number][][][]).map(polygon => polygon.map(close)) };
  return geometry;
}

/** An outline that only breaks the point limit (any other fault leaves it out). */
function rawOutline(geometry: unknown) {
  const closed = closeRings(geometry) as { type?: string; coordinates?: unknown };
  const finite = (value: unknown): boolean => Array.isArray(value) ? value.every(finite) : typeof value === 'number' && Number.isFinite(value);
  if ((closed.type === 'Polygon' || closed.type === 'MultiPolygon') && finite(closed.coordinates)) return closed as Parameters<typeof simplifyOutline>[0];
  return null;
}

function largestShell(polygons: [number, number][][][]) {
  let best = polygons[0]![0]!; let size = -1;
  for (const polygon of polygons) { const shell = polygon[0]!; const lats = shell.map(([, lat]) => lat); const lons = shell.map(([lon]) => lon);
    const box = (Math.max(...lats) - Math.min(...lats)) * (Math.max(...lons) - Math.min(...lons)); if (box > size) { size = box; best = shell; } }
  return best;
}

/** The place's own point when the export has one (label point), else the middle of its largest part's box. */
function middleOf(properties: Record<string, unknown>, shell: [number, number][]) {
  const lat = Number(properties['label_lat']); const lon = Number(properties['label_lon']);
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  const lats = shell.map(([, y]) => y); const lons = shell.map(([x]) => x);
  return { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lon: (Math.min(...lons) + Math.max(...lons)) / 2 };
}
