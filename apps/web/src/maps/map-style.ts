import type { StyleSpecification } from 'maplibre-gl';
import type { GameLanguage, GeoMapKind, MapConfig } from '@party/contracts';
import { mixHex, type MapColours } from '../presentation/map-colours.js';
import { countryLabels, graticule, type MapShapes } from './countries.js';

/**
 * The map's style (pages 42, 47, 48). Two layers of map:
 * - Ours, always: the sea, a faint grid, the land and the borders from our own country shapes (the Dutch government's
 *   view), and the country names in the game's language. It needs nothing from outside, so the round always plays.
 * - The detail, when it loads: OpenStreetMap vector tiles (OpenFreeMap to start) fade in as you zoom: the exact
 *   coastline, water, parks, roads, street grid and place names. Its own country borders and disputed lines are never
 *   drawn; ours stay on top. “© OpenStreetMap” shows while it does on the editor's maps (game-map.tsx).
 * All colours come from the style (map-colours.ts) and change without loading the map again (paintFor).
 */

const FONT = ['Noto Sans Regular']; const BOLD = ['Noto Sans Bold'];
const fadeIn = (from: number, to: number, most = 1) => ['interpolate', ['linear'], ['zoom'], from, 0, to, most] as unknown as number;
const fadeOut = (from: number, to: number, most = 1) => ['interpolate', ['linear'], ['zoom'], from, most, to, 0] as unknown as number;
const sizeBy = (stops: [number, number][]) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as unknown as number;
const alpha = (colour: string, share: number) => { const [r, g, b] = [1, 3, 5].map(index => parseInt(colour.slice(index, index + 2), 16)); return `rgba(${r}, ${g}, ${b}, ${share})`; };
/** The detail's land and sea take over from ours from this zoom (our coastline is generalised; theirs is exact). */
export const DETAIL_ZOOM = 5.5;
/** The editor's map: the app's own light colours, whatever the game's style. */
export const EDITOR_COLOURS: MapColours = { light: true, sea1: '#cfe0f1', sea2: '#c3d6eb', land: '#fbfbfc', line: '#18181b', glow: '#b8430f', hit: '#e58a00', hitInk: '#1a1206', fog: '#e4e4e7', glowOn: false, stars: false };

const name = (language: GameLanguage) => ['coalesce', ['get', `name:${language}`], ['get', 'name:latin'], ['get', 'name']];

/** Every colour of the style, per layer: used to build it and to recolour it in place. */
export function paintFor(colours: MapColours): Record<string, Record<string, unknown>> {
  const water = mixHex(colours.sea1, colours.land, .18); const park = mixHex(colours.land, '#22c55e', colours.light ? .16 : .2);
  const text = { 'text-color': alpha(colours.line, .62), 'text-halo-color': alpha(colours.sea2, .75) };
  return {
    // The sea: see-through on the globe, where a soft gradient behind the canvas shows (game-map.tsx), solid on the flat map.
    sea: { 'background-color': colours.sea1 },
    grid: { 'line-color': alpha(colours.line, .07) },
    // Blind (page 44, board 29): only the grid, the equator and 0° brighter.
    'blind-grid': { 'line-color': alpha(colours.line, .13) },
    'blind-axes': { 'line-color': alpha(colours.line, .42) },
    land: { 'fill-color': colours.land },
    'detail-land': { 'fill-color': colours.land },
    'detail-sea': { 'fill-color': colours.sea1 },
    'detail-water': { 'fill-color': water },
    waterway: { 'line-color': water },
    landuse: { 'fill-color': mixHex(colours.land, colours.line, .06) },
    park: { 'fill-color': park }, green: { 'fill-color': park },
    streets: { 'line-color': alpha(colours.line, .18) }, roads: { 'line-color': alpha(colours.line, .18) },
    regions: { 'line-color': alpha(colours.line, .12) },
    borders: { 'line-color': alpha(colours.line, .18) },
    'borders-dashed': { 'line-color': alpha(colours.line, .4) },
    'water-names': text, districts: text, towns: text, 'country-names': text, 'country-names-4': text, 'country-names-5': text, 'country-names-6': text,
  };
}

export interface StyleInput { config: MapConfig | null; colours: MapColours; language: GameLanguage; shapes: MapShapes; globe: boolean }

export function mapStyle({ config, colours, language, shapes, globe }: StyleInput): StyleSpecification {
  const paint = paintFor(colours);
  const detail = Boolean(config);
  // OpenStreetMap's layers draw nothing until their tiles come (they are only asked for from DETAIL_ZOOM, game-map).
  const osm = (layer: Record<string, unknown>) => detail ? [{ ...layer, source: 'osm' }] : [];
  return {
    // A style's colours are there at once: MapLibre would fade every change in from the last map's.
    version: 8, transition: { duration: 0, delay: 0 },
    projection: { type: globe ? 'globe' : 'mercator' },
    // Fonts for the names; without them (offline) the map simply shows no names.
    glyphs: config?.glyphs ?? 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sky: { 'atmosphere-blend': 0 },
    sources: {
      land: { type: 'geojson', data: shapes.land as never, tolerance: 0.3 },
      borders: { type: 'geojson', data: shapes.borders as never, tolerance: 0.3 },
      grid: { type: 'geojson', data: graticule() as never },
      axes: { type: 'geojson', data: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: [
        Array.from({ length: 73 }, (_, index) => [-180 + index * 5, 0]), Array.from({ length: 35 }, (_, index) => [0, -85 + index * 5])] } }] } as never },
      'country-names': { type: 'geojson', data: countryLabels(language, shapes.shapes) as never },
      'detail-land': { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]] } } as never },
      ...(config ? { osm: { type: 'vector' as const, url: config.tiles, attribution: '© OpenStreetMap' } } : {}),
    },
    layers: [
      { id: 'sea', type: 'background', paint: { ...paint['sea'], 'background-opacity': globe ? 0 : 1 } },
      { id: 'grid', type: 'line', source: 'grid', maxzoom: 6, paint: { ...paint['grid'], 'line-width': 1, 'line-opacity': fadeOut(3, 5) } },
      { id: 'blind-grid', type: 'line', source: 'grid', layout: { visibility: 'none' }, paint: { ...paint['blind-grid'], 'line-width': 1 } },
      { id: 'blind-axes', type: 'line', source: 'axes', layout: { visibility: 'none' }, paint: { ...paint['blind-axes'], 'line-width': 1.4 } },
      { id: 'land', type: 'fill', source: 'land', paint: { ...paint['land'], 'fill-antialias': true } },
      // The detail: OpenStreetMap's own land and sea up close. This land covers the world, so it shows only once the
      // detail's sea has come (gl-map.tsx): without it, our own coastline stays.
      { id: 'detail-land', type: 'fill', source: 'detail-land', minzoom: DETAIL_ZOOM, layout: { visibility: 'none' }, paint: { ...paint['detail-land'], 'fill-opacity': fadeIn(DETAIL_ZOOM, DETAIL_ZOOM + 1) } },
      ...osm({ id: 'detail-sea', type: 'fill', 'source-layer': 'water', minzoom: DETAIL_ZOOM, filter: ['==', ['get', 'class'], 'ocean'], paint: { ...paint['detail-sea'], 'fill-opacity': fadeIn(DETAIL_ZOOM, DETAIL_ZOOM + 1) } }),
      ...osm({ id: 'landuse', type: 'fill', 'source-layer': 'landuse', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail']]],
        paint: { ...paint['landuse'], 'fill-opacity': fadeIn(9, 11, 0.8) } }),
      ...osm({ id: 'park', type: 'fill', 'source-layer': 'park', minzoom: 8, paint: { ...paint['park'], 'fill-opacity': fadeIn(8, 10, 0.9) } }),
      ...osm({ id: 'green', type: 'fill', 'source-layer': 'landcover', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]], paint: { ...paint['green'], 'fill-opacity': fadeIn(9, 11, 0.5) } }),
      ...osm({ id: 'detail-water', type: 'fill', 'source-layer': 'water', minzoom: 6, filter: ['!=', ['get', 'class'], 'ocean'], paint: { ...paint['detail-water'], 'fill-opacity': fadeIn(6, 8) } }),
      ...osm({ id: 'waterway', type: 'line', 'source-layer': 'waterway', minzoom: 9, paint: { ...paint['waterway'], 'line-width': sizeBy([[9, 0.6], [14, 2.5], [17, 6]]), 'line-opacity': fadeIn(9, 11) } }),
      ...osm({ id: 'streets', type: 'line', 'source-layer': 'transportation', minzoom: 12, filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]],
        paint: { ...paint['streets'], 'line-width': sizeBy([[12, 0.3], [16, 2]]), 'line-opacity': fadeIn(12, 14, 0.5) } }),
      ...osm({ id: 'roads', type: 'line', 'source-layer': 'transportation', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
        paint: { ...paint['roads'], 'line-width': sizeBy([[7, 0.4], [12, 1.4], [16, 4]]), 'line-opacity': fadeIn(7, 9) } }),
      // Provinces and states (not country borders: those are only ever ours, below).
      ...osm({ id: 'regions', type: 'line', 'source-layer': 'boundary', minzoom: 5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]],
        paint: { ...paint['regions'], 'line-width': 0.6, 'line-dasharray': [3, 2], 'line-opacity': fadeIn(5, 6.5) } }),
      { id: 'borders', type: 'line', source: 'borders', filter: ['!', ['get', 'dashed']], layout: { 'line-join': 'round' }, paint: { ...paint['borders'], 'line-width': sizeBy([[0, 0.6], [6, 1], [12, 1.6]]) } },
      { id: 'borders-dashed', type: 'line', source: 'borders', filter: ['get', 'dashed'], layout: { 'line-join': 'round' }, paint: { ...paint['borders-dashed'], 'line-width': sizeBy([[0, 1], [6, 1.4], [12, 2]]), 'line-dasharray': [3, 2.4] } },
      // Names stay small (at most 12 px): never bigger than the game's own text.
      ...osm({ id: 'water-names', type: 'symbol', 'source-layer': 'water_name', minzoom: 10,
        layout: { 'text-field': name(language), 'text-font': FONT, 'text-size': 10, 'text-max-width': 8 }, paint: { ...paint['water-names'], 'text-halo-width': 1.2, 'text-opacity': fadeIn(10, 11) } }),
      ...osm({ id: 'districts', type: 'symbol', 'source-layer': 'place', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
        layout: { 'text-field': name(language), 'text-font': BOLD, 'text-size': 10, 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, 'text-max-width': 8 }, paint: { ...paint['districts'], 'text-halo-width': 1.2, 'text-opacity': fadeIn(11, 12) } }),
      ...osm({ id: 'towns', type: 'symbol', 'source-layer': 'place', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: { 'text-field': name(language), 'text-font': FONT, 'text-size': sizeBy([[6, 10], [12, 12]]), 'text-max-width': 8 }, paint: { ...paint['towns'], 'text-halo-width': 1.2, 'text-opacity': fadeIn(6, 7) } }),
      // Country names: ours, in the game's language (OpenStreetMap's would name places its own way).
      // One layer per size band (the name's `zoom`, countries.ts), so small states' names wait for room.
      ...[3, 4, 5, 6].map(from => ({ id: from === 3 ? 'country-names' : `country-names-${from}`, type: 'symbol', source: 'country-names', minzoom: from, maxzoom: 8,
        filter: ['all', ['==', ['get', 'rank'], 1], ['==', ['get', 'zoom'], from]],
        layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.06, 'text-max-width': 7 },
        paint: { ...paint['country-names'], 'text-halo-width': 1.2, 'text-opacity': fadeIn(from, from + 1) } })),
    ],
  } as unknown as StyleSpecification;
}

/** The names on the map: hidden with *Country names* off, with coastlines only and when blind. */
const NAME_LAYERS = ['water-names', 'districts', 'towns', 'country-names', 'country-names-4', 'country-names-5', 'country-names-6'];
/** Our own layers that what players see switches (the outside detail is switched by gl-map.tsx). */
export const SEE_LAYERS = ['land', 'grid', 'borders', 'borders-dashed', 'regions', 'blind-grid', 'blind-axes', ...NAME_LAYERS];
/** Whether one of SEE_LAYERS shows for what players see (page 44, boards 26–29). `names`: all, only the countries', or none. */
export function seeShows(layer: string, see: GeoMapKind = 'full', names: boolean | 'countries' = true): boolean {
  if (layer === 'blind-grid' || layer === 'blind-axes') return see === 'blind';
  if (see === 'blind') return false;
  if (NAME_LAYERS.includes(layer)) return see !== 'coast' && (names === 'countries' ? layer.startsWith('country-names') : names);
  if (see === 'coast') return layer !== 'borders' && layer !== 'borders-dashed' && layer !== 'regions';
  return true;
}

/** The layers that come from outside: shown once their tiles arrive, hidden again if they stop coming. */
export const DETAIL_LAYERS = ['detail-land', 'detail-sea', 'landuse', 'park', 'green', 'detail-water', 'waterway', 'streets', 'roads', 'regions', 'water-names', 'districts', 'towns'] as const;
