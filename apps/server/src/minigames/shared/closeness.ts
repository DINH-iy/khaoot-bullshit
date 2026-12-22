import { MINIGAMES, type MinigameKey, type MinigameScoring } from '@party/contracts';

/**
 * Points for a result by how close it is (a scene's closeness scoring), from the result's distance
 * in the game's own units (`rankValue`). Close enough: all or nothing. Sliding scale: the full points
 * for spot on, shrinking evenly to nothing at the scene's distance, in whole points. Halving: the full points, halved every distance.
 */
export function closenessPoints(game: MinigameKey, scoring: MinigameScoring, distance: number | null): bigint {
  const closeness = MINIGAMES[game].closeness;
  if (!closeness || distance === null) return 0n;
  const off = Math.abs(distance) / closeness.perUnit; const most = Number(scoring.pointsMilli);
  if (scoring.kind === 'within') return off <= scoring.distance ? BigInt(scoring.pointsMilli) : 0n;
  // Halving: the full points for spot on, half of them every `distance` further off, in whole points.
  if (scoring.kind === 'halve') return scoring.full !== undefined && off <= scoring.full ? BigInt(scoring.pointsMilli) : BigInt(Math.round(most * 0.5 ** (off / scoring.distance) / 1000) * 1000);
  if (off >= scoring.distance) return 0n;
  return BigInt(Math.min(most, Math.round(most * (1 - off / scoring.distance) / 1000) * 1000));
}

/**
 * “Faster scores more”: up to `quickMilli` extra for a result sent right at the start, shrinking evenly to none at the end
 * of the time, in whole points. Only for a result that scores at all.
 */
export function quickBonus(scoring: MinigameScoring, startsAt: string | undefined, playMs: number | null, receivedAt: Date | undefined): bigint {
  if (scoring.kind !== 'halve' || !scoring.quickMilli || !startsAt || !playMs || !receivedAt) return 0n;
  const share = Math.max(0, Math.min(1, 1 - (receivedAt.getTime() - Date.parse(startsAt)) / playMs));
  return BigInt(Math.round(Number(scoring.quickMilli) * share / 1000) * 1000);
}
