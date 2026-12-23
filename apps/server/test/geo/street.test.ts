import { describe, expect, it } from 'vitest';
import { allowedStill, boxAround, pickCommons, pickMapillary } from '../../src/geo/street.js';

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
