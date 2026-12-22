import { z } from 'zod';

/**
 * Points by closeness instead of by place, for minigames with a target (those with
 * `closeness` in the catalog). A scene without `scoring` gives points by place.
 * `distance` is in the game's own unit, as an author writes it (see Closeness).
 */
export const MINIGAME_SCORING_KINDS = ['within', 'scale', 'halve'] as const;
const PointsMilli = z.string().regex(/^(0|[1-9][0-9]{0,11})$/);
export const MinigameScoringSchema = z.discriminatedUnion('kind', [
  // Close enough: everyone at most `distance` from the target gets `pointsMilli`.
  z.object({ kind: z.literal('within'), distance: z.number().int().min(0).max(60_000), pointsMilli: PointsMilli }).strict(),
  // Sliding scale: `pointsMilli` for spot on, shrinking evenly to nothing at `distance` (whole points).
  z.object({ kind: z.literal('scale'), distance: z.number().int().min(1).max(60_000), pointsMilli: PointsMilli }).strict(),
  // Halving: `pointsMilli` for spot on, half of it every `distance` further off (full × 0.5^(off / distance)), in whole
  // points. Far results still get a little, so there is always an order; the same distance gets the same points.
  // `full`: up to this distance a result still gets all the points (page 46, “Close enough: full points”). `quickMilli`:
  // up to this many extra points for answering fast, shrinking evenly to none at the end of the time (“Faster scores more”).
  z.object({ kind: z.literal('halve'), distance: z.number().int().min(1).max(60_000), pointsMilli: PointsMilli,
    full: z.number().int().min(1).max(60_000).optional(), quickMilli: PointsMilli.optional() }).strict(),
]);
export type MinigameScoring = z.infer<typeof MinigameScoringSchema>;

/**
 * How far off a result is, in words an author uses. `perUnit`: result units per author unit
 * (Draw the Graph measures in hundredths of a percent; Cut the Line, Match the Angle and Where in the world? in tenths). `within`, `scale` and `halve`: the standard distances.
 */
export interface Closeness { unit: 'percent' | 'degrees' | 'dots' | 'ms' | 'km'; perUnit: number; max: number; within: number; scale: number;
  /** The standard “halve every” distance (a quarter of `scale` when absent). */ halve?: number }
