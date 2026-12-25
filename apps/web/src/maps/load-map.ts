import { MapConfigSchema, type MapConfig } from '@party/contracts';
import { countedFetch, withRetries } from './map-files.js';

// MapLibre GL JS is large (about 1 MB plus its worker), so it loads only when a map is about to show: phones,
// screens and the editor of other games never fetch it. The worker comes from our own origin (the page's
// content security policy allows no blob workers).
export type MapLibre = typeof import('maplibre-gl');
let library: Promise<MapLibre> | null = null;
let config: Promise<MapConfig> | null = null;

/** OpenFreeMap, when the server cannot be asked (an old server, offline tests). */
const FALLBACK: MapConfig = { tiles: 'https://tiles.openfreemap.org/planet', glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' };

/**
 * The library and its worker are files of our own (MapLibre ships each as one file), fetched with their bytes counted
 * (map-files.ts) and then run from the browser's cache.
 */
export function loadMapLibrary(): Promise<MapLibre> {
  library ??= withRetries(() => Promise.all([import('maplibre-gl/dist/maplibre-gl.mjs?url'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?url')]))
    .then(async ([main, worker]) => {
      const [maplibre] = await Promise.all([
        withRetries(async () => { await countedFetch(main.default, 'library'); return await import(/* @vite-ignore */ new URL(main.default, location.href).href) as MapLibre; }),
        withRetries(() => countedFetch(worker.default, 'worker')),
        withRetries(() => import('maplibre-gl/dist/maplibre-gl.css')),
      ]);
      maplibre.setWorkerUrl(new URL(worker.default, location.href).href); return maplibre;
    })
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
