/**
 * A podium's steps (owner, 14 Dec 2026): everyone who shares a place stands on one step, so three players on 0 points
 * share the first step, and two tied winners leave the second step empty (the next player is third). Only places 1–3
 * get a step; `items` come ranked, best first. The steps are in place order (first, then second or third).
 */
export function podiumSteps<T>(items: readonly T[], placeOf: (item: T) => number): { place: number; items: T[] }[] {
  const places = [...new Set(items.map(placeOf))].filter(place => place <= 3).sort((a, b) => a - b);
  return places.map(place => ({ place, items: items.filter(item => placeOf(item) === place) }));
}

/** The steps as a podium draws them: second on the left, first in the middle, third on the right. */
export function podiumOrder<T>(steps: readonly T[]): T[] {
  return [steps[1], steps[0], steps[2]].filter((step): step is T => step !== undefined);
}
