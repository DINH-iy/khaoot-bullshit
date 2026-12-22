import type { FastifyInstance } from 'fastify';
import type { MapConfig } from '@party/contracts';
import type { Config } from '../config.js';

/**
 * Where the map's vector tiles and label fonts come from (Where in the world?). OpenFreeMap to start: free, no key,
 * no sign-up; set MAP_TILES_URL (a TileJSON address) and MAP_GLYPHS_URL to move to self-hosted tiles later.
 * The browser loads them straight from there, so their origins are allowed in the page's content security policy.
 */
export const mapConfig = (config: Config): MapConfig => ({ tiles: config.MAP_TILES_URL, glyphs: config.MAP_GLYPHS_URL });
/** The origins the content security policy must let the map load from. */
export const mapOrigins = (config: Config) => [...new Set([config.MAP_TILES_URL, config.MAP_GLYPHS_URL.replace(/\{[^}]+\}/g, 'x')].map(url => new URL(url).origin))];

export function registerMapConfig(app: FastifyInstance, config: Config) {
  const body = { ok: true, data: mapConfig(config) };
  app.get('/api/geo/map', async () => body);
}
