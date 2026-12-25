import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { nextGeoStep } from '../../src/minigames/where-in-the-world/host-steps.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const stage = (geoReveal: object | undefined, settings: object = {}, more: object = {}) => ({ revealed: true, geoReveal, minigame: { game: 'where-in-the-world', settings }, ...more }) as unknown as Stage;

describe('the host’s big button on a map’s results', () => {
  it('goes through the answer and the closest three before Next', () => {
    expect([1, 2, 3].map(step => nextGeoStep(stage({ step, since: 'x' })))).toEqual(['2', '3', null]);
  });
  it('is Next at once when they play by themselves, in the tap games and before the results', () => {
    expect(nextGeoStep(stage({ step: 1, since: 'x', through: true }))).toBeNull();
    expect(nextGeoStep(stage({ step: 1, since: 'x' }, { play: 'paint' }))).toBeNull();
    expect(nextGeoStep(stage({ step: 1, since: 'x' }, {}, { revealed: false }))).toBeNull();
  });
});
