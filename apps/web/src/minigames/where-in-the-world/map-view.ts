import { GEO_FOG_GONE_BEFORE_MS, GEO_FOG_KM, type GeoMap } from '@party/contracts';

/** What players see of a round's map, with every standard filled in (page 46, Configure minigame › Map). */
export function geoMapView(map: GeoMap | undefined) {
  return {
    see: map?.see ?? 'full', fogKm: map?.fogKm ?? GEO_FOG_KM.standard, fogLifts: map?.fogLifts === true, tapCost: map?.tapCost === true,
    names: map?.names !== false, canSwitch: map?.canSwitch !== false, screen: map?.screen ?? 'clue',
  } as const;
}

/**
 * The fog lifting by itself (page 43): 0 when play starts, 1 (gone) five seconds before the end; slowly, from the
 * edges in (fog.tsx draws it). Without a deadline the fog stays.
 */
export function fogLift(startsAt: string | null | undefined, deadlineAt: string | null | undefined, remaining: number | null): number {
  if (!startsAt || !deadlineAt || remaining === null) return 0;
  const span = Date.parse(deadlineAt) - Date.parse(startsAt) - GEO_FOG_GONE_BEFORE_MS;
  if (!(span > 0)) return 1;
  return Math.max(0, Math.min(1, 1 - (remaining - GEO_FOG_GONE_BEFORE_MS) / span));
}
