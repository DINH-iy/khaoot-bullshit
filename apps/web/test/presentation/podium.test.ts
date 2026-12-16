import { describe, expect, it } from 'vitest';
import { densePlace, podiumOrder, podiumSteps } from '../../src/presentation/podium.js';

const place = (item: { place: number }) => item.place;

describe('the podium', () => {
  it('puts everyone who shares a place on one step: three players on 0 points stand together on the first', () => {
    const tied = [{ name: 'Ada', place: 1 }, { name: 'Bo', place: 1 }, { name: 'Cas', place: 1 }];
    expect(podiumSteps(tied, place)).toEqual([{ place: 1, items: tied }]);
  });
  it('never leaves a step empty: after two tied winners the next player stands on the second step (owner, 16 Dec 2026)', () => {
    const steps = podiumSteps([{ place: 1 }, { place: 1 }, { place: 3 }, { place: 3 }, { place: 5 }], place);
    expect(steps.map(step => [step.place, step.items.length])).toEqual([[1, 2], [2, 2], [3, 1]]);
  });
  it('counts a place over the different results ahead: two teams on 18 and 11 are first and second', () => {
    const totals = [18, 18, 11, 11];
    expect(totals.map(total => densePlace(total, totals))).toEqual([1, 1, 2, 2]);
    expect(densePlace(0, [0, 0, 0])).toBe(1);
  });
  it('gives a step to places 1 to 3 only, and draws them second, first, third', () => {
    const steps = podiumSteps([{ place: 1 }, { place: 2 }, { place: 3 }, { place: 3 }, { place: 5 }], place);
    expect(steps.map(step => step.place)).toEqual([1, 2, 3]);
    expect(podiumOrder(steps).map(step => step.place)).toEqual([2, 1, 3]);
    expect(podiumOrder([steps[0]!]).map(step => step.place)).toEqual([1]);
  });
});
