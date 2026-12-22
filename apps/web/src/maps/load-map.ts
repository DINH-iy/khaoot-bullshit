import { MapConfigSchema, type MapConfig } from '@party/contracts';

// MapLibre GL JS is large (about 1 MB plus its worker), so it loads only when a map is about to show: phones,
// screens and the editor of other games never fetch it. The worker comes from our own origin (the page's
// content security policy allows no blob workers).
export type MapLibre = typeof import('maplibre-gl');
let library: Promise<MapLibre> | null = null;
let config: Promise<MapConfig> | null = null;

/** OpenFreeMap, when the server cannot be asked (an old server, offline tests). */
const FALLBACK: MapConfig = { tiles: 'https://tiles.openfreemap.org/planet', glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' };

export function loadMapLibrary(): Promise<MapLibre> {
  library ??= Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'), import('maplibre-gl/dist/maplibre-gl.css')])
    .then(([maplibre, worker]) => { maplibre.setWorkerUrl(new URL(worker.default, location.href).href); return maplibre; })
    .catch(error => { library = null; throw error; });
  return library;
}

/** Where the tiles and fonts come from (the server's MAP_TILES_URL and MAP_GLYPHS_URL). */
export function loadMapConfig(): Promise<MapConfig> {
  config ??= fetch('/api/geo/map', { headers: { 'x-party-request': '1' } })
    .then(response => response.ok ? response.json() : null)
    .then(body => MapConfigSchema.safeParse((body as { data?: unknown } | null)?.data).data ?? FALLBACK)
    .catch(() => FALLBACK);
  return config;
}
