/**
 * A podium's steps: everyone who shares a place stands on one step, so three players on 0 points share the first step.
 * Ties never leave a step empty (owner, 16 Dec 2026, replacing 14 Dec): two tied winners share step 1 and the next score
 * is on step 2. `place` is the step (1–3), counted over the different places; `items` come ranked, best first.
 */
export function podiumSteps<T>(items: readonly T[], placeOf: (item: T) => number): { place: number; items: T[] }[] {
  const places = [...new Set(items.map(placeOf))].sort((a, b) => a - b).slice(0, 3);
  return places.map((place, index) => ({ place: index + 1, items: items.filter(item => placeOf(item) === place) }));
}

/** A place counted the podium's way: one more than the number of different results ahead of it (18, 18, 11 → 1, 1, 2). */
export function densePlace(value: number, values: readonly number[], higherIsBetter = true): number {
  return 1 + new Set(values.filter(other => higherIsBetter ? other > value : other < value)).size;
}

/** The steps as a podium draws them: second on the left, first in the middle, third on the right. */
export function podiumOrder<T>(steps: readonly T[]): T[] {
  return [steps[1], steps[0], steps[2]].filter((step): step is T => step !== undefined);
}
