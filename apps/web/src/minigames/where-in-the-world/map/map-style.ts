import type { StyleSpecification } from 'maplibre-gl';
import type { MapConfig } from '@party/contracts';

/**
 * The map in the game's look (page 42): OpenStreetMap vector tiles (OpenMapTiles layers) recoloured to the room's
 * colours, dark purple land and sea on the boards. Far out it stays a clean globe of land, sea and borders; zooming
 * in, water, parks, roads, a faint street grid and place names fade in. Labels stay small: never bigger than the
 * game's own text. The editor uses the app's light colours.
 */
export interface MapPalette { sea: string; land: string; border: string; water: string; park: string; urban: string; road: string; text: string; halo: string }

/** The boards' colours (GeoGlobe.dc.html): the stand-in until the room's look is read. */
export const DARK_PALETTE: MapPalette = { sea: '#1B1A2C', land: '#46406A', border: 'rgba(255,255,255,0.16)', water: '#2A2850', park: '#3C5A55', urban: '#524A7C', road: 'rgba(255,255,255,0.18)', text: 'rgba(244,244,246,0.62)', halo: 'rgba(14,14,19,0.75)' };
export const LIGHT_PALETTE: MapPalette = { sea: '#CFE0F1', land: '#FBFBFC', border: 'rgba(24,24,27,0.22)', water: '#CFE0F1', park: '#D6EBD2', urban: '#F1EFF7', road: 'rgba(24,24,27,0.16)', text: '#63636D', halo: '#FFFFFF' };

const FONT = ['Noto Sans Regular']; const BOLD = ['Noto Sans Bold'];
/** Fades a layer in between two zoom levels. */
const fadeIn = (from: number, to: number, most = 1) => ['interpolate', ['linear'], ['zoom'], from, 0, to, most] as const;
const sizeBy = (stops: [number, number][]) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as unknown as number;

export function mapStyle(config: MapConfig, palette: MapPalette): StyleSpecification {
  const text = { 'text-color': palette.text, 'text-halo-color': palette.halo, 'text-halo-width': 1.2 };
  return {
    version: 8,
    // Globe far out, a normal map closer in (MapLibre does the change by itself, no switch in between).
    projection: { type: 'globe' },
    glyphs: config.glyphs,
    sources: { osm: { type: 'vector', url: config.tiles, attribution: '© OpenStreetMap' } },
    sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.3, 5, 0.15, 7, 0] as unknown as number },
    layers: [
      // OpenMapTiles draws the seas as water over the land: the background is the land, the water layer the sea.
      { id: 'land', type: 'background', paint: { 'background-color': palette.land } },
      { id: 'sea', type: 'fill', source: 'osm', 'source-layer': 'water', filter: ['==', ['get', 'class'], 'ocean'], paint: { 'fill-color': palette.sea } },
      { id: 'landuse', type: 'fill', source: 'osm', 'source-layer': 'landuse', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail']]],
        paint: { 'fill-color': palette.urban, 'fill-opacity': fadeIn(9, 11, 0.8) as unknown as number } },
      { id: 'park', type: 'fill', source: 'osm', 'source-layer': 'park', minzoom: 8, paint: { 'fill-color': palette.park, 'fill-opacity': fadeIn(8, 10, 0.9) as unknown as number } },
      { id: 'green', type: 'fill', source: 'osm', 'source-layer': 'landcover', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]],
        paint: { 'fill-color': palette.park, 'fill-opacity': fadeIn(9, 11, 0.5) as unknown as number } },
      { id: 'inland-water', type: 'fill', source: 'osm', 'source-layer': 'water', minzoom: 6, filter: ['!=', ['get', 'class'], 'ocean'], paint: { 'fill-color': palette.water, 'fill-opacity': fadeIn(6, 8) as unknown as number } },
      { id: 'waterway', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 9, paint: { 'line-color': palette.water, 'line-width': sizeBy([[9, 0.6], [14, 2.5], [17, 6]]), 'line-opacity': fadeIn(9, 11) as unknown as number } },
      { id: 'streets', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 12, filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]],
        paint: { 'line-color': palette.road, 'line-width': sizeBy([[12, 0.3], [16, 2]]), 'line-opacity': fadeIn(12, 14, 0.5) as unknown as number } },
      { id: 'roads', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
        paint: { 'line-color': palette.road, 'line-width': sizeBy([[7, 0.4], [12, 1.4], [16, 4]]), 'line-opacity': fadeIn(7, 9) as unknown as number } },
      { id: 'regions', type: 'line', source: 'osm', 'source-layer': 'boundary', minzoom: 4, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': palette.border, 'line-width': 0.6, 'line-dasharray': [3, 2], 'line-opacity': fadeIn(4, 6, 0.7) as unknown as number } },
      { id: 'borders', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]],
        paint: { 'line-color': palette.border, 'line-width': sizeBy([[0, 0.5], [6, 1], [12, 1.5]]) } },
      // Names: small (10–12 px), countries only from a little closer, districts and places only up close.
      { id: 'water-names', type: 'symbol', source: 'osm', 'source-layer': 'water_name', minzoom: 10,
        layout: { 'text-field': ['get', 'name:latin'], 'text-font': FONT, 'text-size': 10, 'text-max-width': 8 }, paint: { ...text, 'text-opacity': fadeIn(10, 11) as unknown as number } },
      { id: 'districts', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
        layout: { 'text-field': ['get', 'name:latin'], 'text-font': BOLD, 'text-size': 10, 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, 'text-max-width': 8 }, paint: { ...text, 'text-opacity': fadeIn(11, 12) as unknown as number } },
      { id: 'towns', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: { 'text-field': ['get', 'name:latin'], 'text-font': FONT, 'text-size': sizeBy([[6, 10], [12, 12]]), 'text-max-width': 8 }, paint: { ...text, 'text-opacity': fadeIn(6, 7) as unknown as number } },
      { id: 'countries', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 3, maxzoom: 8, filter: ['==', ['get', 'class'], 'country'],
        layout: { 'text-field': ['get', 'name:latin'], 'text-font': BOLD, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.06, 'text-max-width': 7 }, paint: { ...text, 'text-opacity': fadeIn(3, 4) as unknown as number } },
    ],
  } as StyleSpecification;
}

export type Rgb = readonly [number, number, number];
export interface LookColours { bg1: Rgb; bg2: Rgb; text: Rgb; ok: Rgb }

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const mix = (a: Rgb, b: Rgb, share: number): Rgb => [0, 1, 2].map(i => Math.round(a[i]! * (1 - share) + b[i]! * share)) as unknown as Rgb;
const rgba = ([r, g, b]: Rgb, alpha = 1) => alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;

/**
 * Map colours from a dark game look. Looks put their two backgrounds either way round, so the sea is the darker
 * background with a little of the lighter one, and the land the lighter background lifted towards the text colour:
 * land always reads lighter than sea, in the look's own hue (the accent would turn land brown in a yellow look).
 */
export function paletteFrom(look: LookColours): MapPalette {
  const [deep, raised] = luminance(look.bg1) <= luminance(look.bg2) ? [look.bg1, look.bg2] : [look.bg2, look.bg1];
  const land = mix(raised, look.text, 0.2);
  return {
    sea: rgba(mix(deep, raised, 0.3)), land: rgba(land), border: rgba(look.text, 0.16), water: rgba(mix(deep, raised, 0.55)),
    park: rgba(mix(land, look.ok, 0.25)), urban: rgba(mix(raised, look.text, 0.28)), road: rgba(look.text, 0.18),
    text: rgba(look.text, 0.62), halo: rgba(deep, 0.75),
  };
}

/** Reads the room's colours (the game look's --r-* variables) into map colours. */
export function readPalette(element: HTMLElement, light: boolean): MapPalette {
  if (light) return LIGHT_PALETTE;
  const probe = document.createElement('span'); probe.style.display = 'none'; element.append(probe);
  // Browsers may report colours as color(srgb …), which is awkward to parse: one painted pixel gives plain numbers.
  const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const read = (css: string, fallback: Rgb): Rgb => {
    probe.style.color = ''; probe.style.color = css;
    const value = probe.style.color ? getComputedStyle(probe).color : '';
    if (!value || !pixel) return fallback;
    pixel.clearRect(0, 0, 1, 1); pixel.fillStyle = value; pixel.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = pixel.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  };
  const palette = paletteFrom({ bg1: read('var(--r-bg1)', [14, 14, 19]), bg2: read('var(--r-bg2)', [39, 32, 67]), text: read('var(--r-text)', [244, 244, 246]),
    ok: read('var(--r-ok)', [34, 197, 94]) });
  probe.remove();
  return palette;
}
