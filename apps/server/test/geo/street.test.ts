import { describe, expect, it } from 'vitest';
import { allowedStill, boxAround, findMapillary, pickCommons, pickMapillary } from '../../src/geo/street.js';
import { findGoogleStreet, googleStill } from '../../src/geo/google-street.js';

const at = { lat: 38.7139, lon: -9.1394 };
// About 30 m and 120 m north of the place.
const near = [at.lon, at.lat + 0.00027] as [number, number]; const far = [at.lon, at.lat + 0.0011] as [number, number];
const image = (id: string, coordinates: [number, number], extra: Record<string, unknown> = {}) => ({ id, computed_geometry: { type: 'Point', coordinates }, thumb_1024_url: `https://scontent.xx.fbcdn.net/${id}.jpg`, creator: { username: 'lisboa_walks' }, ...extra });

describe('street view and Surprise me: what Mapillary and Commons send back', () => {
  it('takes the nearest Mapillary picture within 50 m, a panorama first, with its credit', () => {
    const found = pickMapillary({ data: [image('111', far, { is_pano: true }), image('222', near), image('333', near, { is_pano: true })] }, at, { pano: false });
    expect(found).toMatchObject({ street: { id: '333', pano: true }, credit: { source: 'mapillary', by: '@lisboa_walks', licence: 'CC BY-SA' } });
    expect(pickMapillary({ data: [image('111', far)] }, at, { pano: false })).toBeNull();
    expect(pickMapillary({ data: [image('222', near)] }, at, { pano: true })).toBeNull();
  });

  it('looks within 200 m when nothing is within 50 m, and says a failed service rather than “nothing here”', async () => {
    const boxes: string[] = [];
    const answer = (data: unknown[]) => new Response(JSON.stringify({ data }), { status: 200 });
    const fetcher = (async (url: URL) => { boxes.push(url.searchParams.get('bbox')!); return answer(boxes.length === 1 ? [] : [image('111', far)]); }) as typeof fetch;
    expect(await findMapillary(at, 'token', { pano: false }, fetcher)).toMatchObject({ street: { id: '111' } });
    expect(boxes).toHaveLength(2);
    const down = (async () => new Response('busy', { status: 503 })) as typeof fetch;
    await expect(findMapillary(at, 'token', { pano: false }, down)).rejects.toThrow();
  });

  it('never takes a picture from a server other than Mapillary’s or Wikimedia’s', () => {
    expect(pickMapillary({ data: [image('222', near, { thumb_1024_url: 'https://evil.example/a.jpg' })] }, at, { pano: false })).toBeNull();
    expect(allowedStill('https://upload.wikimedia.org/a.jpg')).toBe(true);
    expect(allowedStill('http://upload.wikimedia.org/a.jpg')).toBe(false);
    expect(allowedStill('https://upload.wikimedia.org:8443/a.jpg')).toBe(false);
    expect(allowedStill('https://fbcdn.net.evil.example/a.jpg')).toBe(false);
    expect(allowedStill('https://127.0.0.1/a.jpg')).toBe(false);
  });

  it('takes the first freely licensed Commons photo, nearest first, with its photographer', () => {
    const page = (index: number, licence: string, mime = 'image/jpeg') => ({ title: `File:${index}.jpg`, index, imageinfo: [{ thumburl: `https://upload.wikimedia.org/${index}.jpg`, mime, descriptionurl: `https://commons.wikimedia.org/wiki/File:${index}.jpg`,
      extmetadata: { LicenseShortName: { value: licence }, Artist: { value: '<a href="//x">Ana &amp; Rui</a>' } } }] });
    const found = pickCommons({ query: { pages: [page(3, 'CC BY-SA 4.0'), page(1, 'All rights reserved'), page(2, 'CC BY 2.0', 'image/svg+xml')] } });
    expect(found).toMatchObject({ street: null, credit: { source: 'commons', by: 'Ana & Rui', licence: 'CC BY-SA 4.0' }, still: 'https://upload.wikimedia.org/3.jpg' });
    expect(pickCommons({ query: { pages: [page(1, 'GFDL')] } })).toBeNull();
    expect(pickCommons({ broken: true })).toBeNull();
  });

  it('asks Mapillary for a box of about 50 m each way', () => {
    const [west, south, east, north] = boxAround(at, 50);
    expect((north - south) * 111_320 / 2).toBeCloseTo(50, 0);
    expect(east - west).toBeGreaterThan(north - south);
  });
});

describe('Google Street View: the free check near a place and the four pictures', () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  it('looks within 50 m, then 200 m, faces the place, and says a failing Google rather than “nothing here”', async () => {
    const radii: string[] = [];
    const fetcher = (async (url: URL) => { radii.push(url.searchParams.get('radius')!);
      return ok(radii.length === 1 ? { status: 'ZERO_RESULTS' } : { status: 'OK', pano_id: 'CAoSLEFGMVFpcE5fake', copyright: '© Google', location: { lat: at.lat - 0.001, lng: at.lon } }); }) as typeof fetch;
    const found = await findGoogleStreet(at, 'key', fetcher);
    expect(radii).toEqual(['50', '200']);
    // Taken just south of the place: it faces north.
    expect(found).toEqual({ google: 'CAoSLEFGMVFpcE5fake', heading: 0, by: '© Google' });
    await expect(findGoogleStreet(at, 'key', (async () => ok({ status: 'REQUEST_DENIED' })) as typeof fetch)).rejects.toThrow();
    expect(await findGoogleStreet(at, 'key', (async () => ok({ status: 'ZERO_RESULTS' })) as typeof fetch)).toBeNull();
  });

  it('turns a quarter right for each picture, and takes only a picture back', async () => {
    const asked: URL[] = [];
    const picture = (async (url: URL) => { asked.push(url); return new Response(new Uint8Array([0xff, 0xd8, 0xff]), { status: 200, headers: { 'content-type': 'image/jpeg' } }); }) as typeof fetch;
    await googleStill({ google: 'CAoSLEFGMVFpcE5fake', heading: 300 }, 1, 'key', picture);
    expect(asked[0]!.searchParams.get('heading')).toBe('30');
    expect(asked[0]!.searchParams.get('pano')).toBe('CAoSLEFGMVFpcE5fake');
    const page = (async () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch;
    await expect(googleStill({ google: 'CAoSLEFGMVFpcE5fake', heading: 0 }, 0, 'key', page)).rejects.toThrow();
  });
});
