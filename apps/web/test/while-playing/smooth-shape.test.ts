import { describe, expect, it } from 'vitest';
import { smoothShape } from '../../src/minigames/where-in-the-world/smooth-shape.js';

describe("Whose shape?'s soft corners", () => {
  it('draws each ring as curves through the middle of its lines, with its points as pulls', () => {
    expect(smoothShape('M0 0L100 0L100 100L0 100Z')).toBe('M0.0 50.0Q0 0 50.0 0.0Q100 0 100.0 50.0Q100 100 50.0 100.0Q0 100 0.0 50.0Z');
    // Several rings stay several rings; a repeated closing point counts once.
    expect(smoothShape('M0 0L10 0L10 10L0 0ZM50 50L60 50L60 60Z').match(/M/g)).toHaveLength(2);
    expect(smoothShape('M0 0L10 0L10 10L0 0Z').match(/Q/g)).toHaveLength(3);
  });
  it('leaves what it does not read as it was', () => {
    expect(smoothShape('')).toBe('');
    expect(smoothShape('M0 0L1 1Z')).toBe('M0 0L1 1Z');
  });
});
