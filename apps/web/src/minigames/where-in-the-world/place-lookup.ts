import type { GeoPoint } from '@party/contracts';

// The country under a pin, from our own server (outlines imported from Overture Maps; never a public geocoder).
// Answers are kept for the round: dragging back over the same place asks nothing new.
const cache = new Map<string, Promise<string | null>>();

export function countryAt(at: GeoPoint): Promise<string | null> {
  const key = `${at.lat.toFixed(2)},${at.lon.toFixed(2)}`;
  let found = cache.get(key);
  if (!found) {
    found = fetch(`/api/geo/country?lat=${at.lat.toFixed(4)}&lon=${at.lon.toFixed(4)}`, { headers: { 'x-party-request': '1' } })
      .then(response => response.ok ? response.json() as Promise<{ data?: { country?: unknown } | null }> : null)
      .then(body => typeof body?.data?.country === 'string' ? body.data.country : null)
      .catch(() => null);
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(key, found);
  }
  return found;
}
