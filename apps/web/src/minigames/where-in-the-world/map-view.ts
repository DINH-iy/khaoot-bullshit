import { GEO_FOG_GONE_BEFORE_MS, GEO_FOG_KM, type GeoMap } from '@party/contracts';
import type { MapHelp } from '../../maps/types.js';

/** What players see of a round's map, with every standard filled in (page 46, the set-up window › Map). */
export function geoMapView(map: GeoMap | undefined) {
  return {
    see: map?.see ?? 'full', fogKm: map?.fogKm ?? GEO_FOG_KM.standard, fogLifts: map?.fogLifts === true, tapCost: map?.tapCost === true, fogLines: map?.fogLines !== false,
    names: map?.names === true, canSwitch: map?.canSwitch !== false, screen: map?.screen ?? 'clue',
  } as const;
}

/**
 * The lines to help over the fog, and the same names on the blind map's grid (page 69). Not on Which way?'s *No map, only a compass*:
 * there the names would say how far north the start is. `scale`: phones also show how far so many km is.
 */
export function mapHelp(look: ReturnType<typeof geoMapView>, { scale, compassOnly = false }: { scale: boolean; compassOnly?: boolean | undefined }): MapHelp | null {
  if (look.see === 'fog') return look.fogLines ? { over: 'fog', scale } : null;
  return look.see === 'blind' && !compassOnly ? { over: 'blind', scale } : null;
}

/**
 * The names a phone's map shows while guessing: none, unless the maker turned them on (owner, 25 Dec 2026). A clue that is the place's name is never also on the map: you would only
 * have to zoom in and read it. A country asked by name: no names at all; any other place: only the countries'.
 */
export function mapNames(map: GeoMap | undefined, minigame: { geoClue?: unknown; settings?: unknown } | null | undefined): boolean | 'countries' {
  if (map?.names !== true) return false;
  if (!minigame?.geoClue) return true;
  return (minigame.settings as { answerKind?: string } | undefined)?.answerKind === 'country' ? false : 'countries';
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
