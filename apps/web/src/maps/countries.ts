import { COUNTRIES, countryAtPoint, countryLines, DASHED_COUNTRIES, decodeCountries, type CountryShape, type CountryShapesFile, type GameLanguage, type GeoPoint } from '@party/contracts';

// Plain GeoJSON, as much as the maps need (the full types come with MapLibre, which loads later).
type Position = [number, number];
type Geometry = { type: 'Polygon'; coordinates: Position[][] } | { type: 'MultiPolygon'; coordinates: Position[][][] } | { type: 'MultiLineString'; coordinates: Position[][] } | { type: 'Point'; coordinates: Position };
export interface Collection<G extends Geometry, P> { type: 'FeatureCollection'; features: { type: 'Feature'; properties: P; geometry: G }[] }
type Area = Extract<Geometry, { type: 'Polygon' | 'MultiPolygon' }>;
type Lines = Extract<Geometry, { type: 'MultiLineString' }>;

/**
 * Our own country shapes, ready for a map (page 48): the land as polygons, the borders and dashed borders as lines,
 * the coastlines (for the Coastlines only map, later), and the country names at their label points. The shapes are
 * the app's own file (packages/contracts/data/countries.topo.json), so the map is there at once and needs no outside
 * service; borders are only ever drawn from these.
 */
export interface MapShapes {
  /** For the country under a pin. */
  shapes: CountryShape[];
  land: Collection<Area, { code: string; answer: boolean; dashed: boolean }>;
  /** Land borders: `dashed` around the areas that are never an answer (Western Sahara, the Palestinian Territories). */
  borders: Collection<Lines, { dashed: boolean }>;
  coasts: Collection<Lines, Record<string, never>>;
}

export function mapShapes(file: CountryShapesFile, set: 'hi' | 'lo' = 'hi'): MapShapes {
  const topology = file[set]; const shapes = decodeCountries(topology); const lines = countryLines(topology, DASHED_COUNTRIES);
  const info = new Map(COUNTRIES.map(country => [country.code, country]));
  return {
    shapes,
    land: { type: 'FeatureCollection', features: shapes.map(shape => ({ type: 'Feature', properties: { code: shape.code, answer: info.get(shape.code)?.answer ?? false, dashed: DASHED_COUNTRIES.has(shape.code) },
      geometry: shape.outline as Area })) },
    borders: { type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { dashed: false }, geometry: { type: 'MultiLineString', coordinates: lines.borders } },
      { type: 'Feature', properties: { dashed: true }, geometry: { type: 'MultiLineString', coordinates: lines.dashed } }] },
    coasts: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines.coasts } }] },
  };
}

/**
 * Country names at their label points, in the game's language. Only real countries and the dashed areas get one.
 * `zoom`: from which zoom the name shows, by the country's size on the map, so the names of small states (Vatican
 * City, Malta) do not crowd the map until it is close enough to hold them.
 */
export function countryLabels(language: GameLanguage, shapes: readonly CountryShape[] = []): Collection<Extract<Geometry, { type: 'Point' }>, { name: string; code: string; rank: number; zoom: number }> {
  const boxes = new Map(shapes.map(shape => [shape.code, shape.box]));
  return { type: 'FeatureCollection', features: COUNTRIES.filter(country => country.kind !== 'none').map(country => ({ type: 'Feature',
    properties: { name: country.names[language] ?? country.names.en, code: country.code, rank: country.kind === 'territory' ? 2 : 1, zoom: labelZoom(boxes.get(country.code), country.label.lat) },
    geometry: { type: 'Point', coordinates: [country.label.lon, country.label.lat] } })) };
}

/** The zoom a country's name needs: its box in square degrees, made fair for its latitude (a degree is narrower up north). */
export function labelZoom(box: CountryShape['box'] | undefined, lat: number): number {
  if (!box) return 3;
  const [west, south, east, north] = box; const width = Math.min(east - west, 360) * Math.cos(lat * Math.PI / 180);
  const size = width * (north - south);
  return size >= 60 ? 3 : size >= 12 ? 4 : size >= 2 ? 5 : 6;
}

/** The country under a point, named in the game's language; null for the sea. */
export function countryNameAt(shapes: readonly CountryShape[], at: GeoPoint, language: GameLanguage): string | null {
  const code = countryAtPoint(shapes, at);
  return code ? COUNTRIES.find(country => country.code === code)?.names[language] ?? code : null;
}

/** Grid lines every 10°, with enough points to curve on the globe. */
export function graticule(): Collection<Lines, Record<string, never>> {
  const lines: [number, number][][] = [];
  for (let lon = -180; lon < 180; lon += 10) lines.push(Array.from({ length: 33 }, (_, index) => [lon, -80 + index * 5] as [number, number]));
  for (let lat = -80; lat <= 80; lat += 10) lines.push(Array.from({ length: 73 }, (_, index) => [-180 + index * 5, lat] as [number, number]));
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } }] };
}
