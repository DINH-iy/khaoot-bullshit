import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('warming the round entrances ahead', () => {
  it('fetches every short sample once, never the streamed song, and fetches a failed file again later', async () => {
    const fetch = vi.fn(async (url: string) => url.includes('tube') && fetch.mock.calls.length < 30 ? new Response(null, { status: 503 }) : new Response(new ArrayBuffer(8)));
    vi.stubGlobal('fetch', fetch);
    const { warmRoundAudio } = await import('../../src/room/round-audio.js');
    warmRoundAudio(['neon', 'swamp']); warmRoundAudio();
    await new Promise(done => setTimeout(done, 0));
    const urls = fetch.mock.calls.map(([url]) => String(url));
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.some(url => url.includes('all-star'))).toBe(false);
    for (const name of ['swamp', 'tube', 'impact', 'bloom1', 'bloom3', 'curtain', 'lamp', 'vinyl']) expect(urls.some(url => url.includes(name)), name).toBe(true);
    // No sound context yet (nothing tapped): nothing is decoded, only fetched.
    const count = urls.length; warmRoundAudio(['neon']);
    expect(fetch.mock.calls.length).toBe(count + 1);
    expect(String(fetch.mock.calls.at(-1)![0])).toContain('tube');
  });
});
