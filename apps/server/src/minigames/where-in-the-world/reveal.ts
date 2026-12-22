import { GeoRevealSchema, type GeoReveal, type GeoRevealAction } from '@party/contracts';

/** The reveal's step as saved on the run; it starts at step 1 when the answers are revealed. */
export function readGeoReveal(presentation: unknown, revealedAt: Date): GeoReveal {
  return GeoRevealSchema.safeParse((presentation as { geoReveal?: unknown } | null)?.geoReveal).data
    ?? { step: 1, since: revealedAt.toISOString() };
}

/** The host moves the reveal to a step (it plays from its start), or replays all three from the beginning. */
export function changeGeoReveal(action: GeoRevealAction, now: Date): GeoReveal {
  if (action === 'replay') return { step: 1, since: now.toISOString(), through: true };
  return { step: Number(action) as 1 | 2 | 3, since: now.toISOString() };
}
