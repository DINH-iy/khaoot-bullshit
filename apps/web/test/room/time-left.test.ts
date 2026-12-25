import { describe, expect, it } from 'vitest';
import { nextLeft } from '../../src/room/stage-timer.js';

describe('the time left when the clock is corrected', () => {
  it('waits instead of going up a little', () => { expect(nextLeft(9_000, 9_180)).toBe(9_000); });
  it('stays up once time is up', () => { expect(nextLeft(0, 120)).toBe(0); });
  it('goes down as always', () => { expect(nextLeft(9_000, 8_750)).toBe(8_750); });
  it('shows a big correction', () => { expect(nextLeft(5_000, 9_000)).toBe(9_000); });
});
