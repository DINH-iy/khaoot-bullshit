import { describe, expect, it } from 'vitest';
import { awardIndex } from '../../src/room-extras/award-step.js';

const at = (iso: string) => Date.parse(iso);
const since = '2026-12-13T20:00:00.000Z';

describe('the end award on the shared screen', () => {
  it('moves on one award per chosen number of seconds from the award the host chose, round and round', () => {
    const settings = { awardAuto: true, awardSeconds: 5, awardStep: { at: 2, since } };
    expect(awardIndex(settings, 4, at('2026-12-13T20:00:04.900Z'), 0)).toBe(2);
    expect(awardIndex(settings, 4, at('2026-12-13T20:00:05.000Z'), 0)).toBe(3);
    expect(awardIndex(settings, 4, at('2026-12-13T20:00:10.000Z'), 0)).toBe(0);
  });
  it('stays on the host\'s award while the awards do not move on by themselves', () => {
    expect(awardIndex({ awardAuto: false, awardSeconds: 5, awardStep: { at: 1, since } }, 4, at('2026-12-13T21:00:00.000Z'), 0)).toBe(1);
  });
  it('before the host touched anything: from the first award, counted from when the screen showed it (6 s each)', () => {
    expect(awardIndex({}, 3, 13_000, 0)).toBe(2);
    expect(awardIndex({}, 3, 5_999, 0)).toBe(0);
  });
  it('never points past the awards there are (a chosen award that is gone, a clock behind the server\'s)', () => {
    expect(awardIndex({ awardAuto: false, awardStep: { at: 9 } }, 3, 0, 0)).toBe(2);
    expect(awardIndex({ awardAuto: true, awardSeconds: 5, awardStep: { at: 1, since } }, 3, at('2026-12-13T19:59:00.000Z'), 0)).toBe(1);
    expect(awardIndex({}, 0, 0, 0)).toBe(0);
  });
});
