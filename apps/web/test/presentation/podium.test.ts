import { describe, expect, it } from 'vitest';
import { podiumOrder, podiumSteps } from '../../src/presentation/podium.js';

const place = (item: { place: number }) => item.place;

describe('the podium', () => {
  it('puts everyone who shares a place on one step: three players on 0 points stand together on the first', () => {
    const tied = [{ name: 'Ada', place: 1 }, { name: 'Bo', place: 1 }, { name: 'Cas', place: 1 }];
    expect(podiumSteps(tied, place)).toEqual([{ place: 1, items: tied }]);
  });
  it('leaves the second step empty after two tied winners: the next player is third', () => {
    const steps = podiumSteps([{ place: 1 }, { place: 1 }, { place: 3 }, { place: 4 }], place);
    expect(steps.map(step => [step.place, step.items.length])).toEqual([[1, 2], [3, 1]]);
  });
  it('gives a step to places 1 to 3 only, and draws them second, first, third', () => {
    const steps = podiumSteps([{ place: 1 }, { place: 2 }, { place: 3 }, { place: 3 }, { place: 5 }], place);
    expect(steps.map(step => step.place)).toEqual([1, 2, 3]);
    expect(podiumOrder(steps).map(step => step.place)).toEqual([2, 1, 3]);
    expect(podiumOrder([steps[0]!]).map(step => step.place)).toEqual([1]);
  });
});
