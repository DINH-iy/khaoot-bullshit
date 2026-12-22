import { afterEach, describe, expect, it } from 'vitest';
import { MapConfigSchema } from '@party/contracts';
import { buildApp } from '../../src/app.js';
import { readConfig } from '../../src/config.js';

const apps: ReturnType<typeof buildApp>[] = [];
afterEach(async () => { await Promise.all(apps.splice(0).map(app => app.close())); });

describe('the map for Where in the world?', () => {
  it('starts on OpenFreeMap and lets the browser load its tiles under the content security policy', async () => {
    const app = buildApp(readConfig({ LOG_LEVEL: 'silent' })); apps.push(app);
    const response = await app.inject('/api/geo/map');
    expect(MapConfigSchema.parse(response.json().data)).toEqual({ tiles: 'https://tiles.openfreemap.org/planet', glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' });
    expect(String(response.headers['content-security-policy'])).toMatch(/connect-src [^;]*https:\/\/tiles\.openfreemap\.org/);
  });

  it('switches to self-hosted tiles by configuration, over HTTPS only', async () => {
    const config = readConfig({ LOG_LEVEL: 'silent', MAP_TILES_URL: 'https://maps.example.org/world.json', MAP_GLYPHS_URL: 'https://fonts.example.org/{fontstack}/{range}.pbf' });
    const app = buildApp(config); apps.push(app);
    const response = await app.inject('/api/geo/map');
    expect(response.json().data.tiles).toBe('https://maps.example.org/world.json');
    expect(String(response.headers['content-security-policy'])).toMatch(/connect-src [^;]*https:\/\/maps\.example\.org[^;]*https:\/\/fonts\.example\.org/);
    expect(() => readConfig({ MAP_TILES_URL: 'http://maps.example.org/world.json' })).toThrow('MAP_TILES_URL');
    expect(() => readConfig({ MAP_GLYPHS_URL: 'https://fonts.example.org/fonts.pbf' })).toThrow('MAP_GLYPHS_URL');
  });
});
