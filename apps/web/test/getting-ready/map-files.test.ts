import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createMapFiles, MAP_FILE_BYTES, mapForRound, withRetries } from '../../src/maps/map-files.js';

const require = createRequire(import.meta.url);
const share = (files: ReturnType<typeof createMapFiles>) => { const state = files.get(); return state.phase === 'loading' ? state.share : undefined; };

describe('the map’s download', () => {
  it('counts what is really in, never backwards, and is full only when it is ready', () => {
    const files = createMapFiles(() => 0);
    expect(files.get()).toEqual({ phase: 'none' });
    files.begin(['library', 'worker', 'shapes']); expect(share(files)).toBeNull();
    files.count('library', 520_000); const half = share(files)!; expect(half).toBeGreaterThan(.2);
    // A second try starts at its first byte again: the ring stays where it was.
    files.count('library', 10); expect(share(files)).toBe(half);
    for (const file of ['library', 'worker', 'shapes'] as const) files.count(file, 9_000_000);
    expect(share(files)).toBe(.98);
    files.ready(); expect(files.get()).toEqual({ phase: 'ready' });
    files.simple(true); expect(files.get()).toEqual({ phase: 'ready' });
  });
  it('knows how big the files are', () => {
    const near = (bytes: number, file: string) => expect(Math.abs(statSync(file).size - bytes) / bytes).toBeLessThan(.05);
    const dist = dirname(require.resolve('maplibre-gl/dist/maplibre-gl.css'));
    near(MAP_FILE_BYTES.library, join(dist, 'maplibre-gl.mjs')); near(MAP_FILE_BYTES.worker, join(dist, 'maplibre-gl-worker.mjs'));
    near(MAP_FILE_BYTES.shapes, require.resolve('@party/contracts/data/countries.topo.json'));
  });
  it('tries three times, each time only once there is a connection', async () => {
    const order: string[] = []; const pause = async (ms: number) => { order.push(`wait ${ms}`); }; const connected = async () => { order.push('online'); };
    await expect(withRetries(async () => { order.push('try'); throw new Error('no'); }, pause, connected)).rejects.toThrow('no');
    expect(order).toEqual(['online', 'try', 'wait 1000', 'online', 'try', 'wait 3000', 'online', 'try']);
    const run = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue('map');
    await expect(withRetries(run, pause, connected)).resolves.toBe('map');
  });
});

describe('the map a round plays on', () => {
  it('is decided once: a map that comes in halfway is for the next round', () => {
    const slow = { phase: 'loading', share: .6, since: 0 } as const;
    expect(mapForRound('one', slow, 60_000)).toEqual({ kind: 'simple' });
    expect(mapForRound('one', { phase: 'ready' }, 70_000)).toEqual({ kind: 'simple' });
    expect(mapForRound('two', { phase: 'ready' }, 80_000)).toEqual({ kind: 'gl' });
  });
  it('waits a moment for a page that was only just opened, and no longer', () => {
    const fresh = { phase: 'loading', share: null, since: 1000 } as const;
    expect(mapForRound('three', fresh, 1500)).toEqual({ wait: 2500 });
    expect(mapForRound('three', fresh, 4000)).toEqual({ kind: 'simple' });
  });
});
