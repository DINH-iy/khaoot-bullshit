import { describe, expect, it } from 'vitest';
import { fitAwardKey, MAX_AWARD_KEY } from '../../src/game/undo.js';

// Award keys fit the database (owner, 16 Dec 2026: a team's category taken back went past 200 characters and failed).
describe('award keys', () => {
  const id = (n: number) => `5c0a1e00-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const long = (n: number) => `criterion:${id(1)}:naam:${id(2)}:team-${id(3)}:${id(n)}:undo:${id(9)}`;
  it('keeps a key that fits as it is', () => { expect(fitAwardKey('answer:abc')).toBe('answer:abc'); });
  it('shortens a longer key to fit, keeping its start for lookups by prefix and staying different from every other key', () => {
    expect(long(4).length).toBeGreaterThan(MAX_AWARD_KEY);
    expect(fitAwardKey(long(4)).length).toBeLessThanOrEqual(MAX_AWARD_KEY);
    expect(fitAwardKey(long(4)).startsWith(`criterion:${id(1)}:naam:`)).toBe(true);
    expect(fitAwardKey(long(4))).not.toBe(fitAwardKey(long(5)));
    expect(fitAwardKey(long(4))).toBe(fitAwardKey(long(4)));
  });
});
