import { describe, expect, it } from 'vitest';
import { countTint, gridOf, roomy, rowScale } from '../../src/small-moments/layout.js';

const RIGHT = { width: 150, height: 121, gapX: 10, gapY: 14 }; const CARDS = { width: 209, height: 106, gapX: 12, gapY: 14 };

describe('where everybody stands in the small moments', () => {
  it('a row keeps the board’s size until it would not fit', () => {
    expect(rowScale([300, 220, 200], 90)).toBe(1);
    const widths = Array<number>(6).fill(260); const scale = rowScale(widths, 120);
    expect(scale).toBeLessThan(1); expect((6 * 260 + 5 * 120) * scale).toBeCloseTo(1312);
    expect(rowScale([], 90)).toBe(1);
  });
  it('stands as on the boards with 21 right and with 30 scores', () => {
    expect(gridOf(21, 1312, 580, RIGHT, roomy(21, 21, 1.35), .6)).toMatchObject({ scale: 1, perRow: 8, shown: 21, more: 0 });
    expect(gridOf(30, 1314, 586, CARDS, roomy(30, 30, 1.5), .6)).toMatchObject({ scale: 1, perRow: 6, shown: 30, more: 0 });
  });
  it('always stays in its box, and counts who does not fit', () => {
    for (let count = 1; count <= 200; count++) {
      const grid = gridOf(count, 1312, 580, RIGHT, roomy(count, 21, 1.35), .6); const rows = Math.ceil(grid.shown / grid.perRow);
      expect(grid.shown + grid.more).toBe(count); expect(grid.shown).toBeGreaterThan(0);
      expect((rows * RIGHT.height + (rows - 1) * RIGHT.gapY) * grid.scale).toBeLessThanOrEqual(grid.more ? 541 : 581);
      expect((grid.perRow * RIGHT.width + (grid.perRow - 1) * RIGHT.gapX) * grid.scale).toBeLessThanOrEqual(1314);
    }
  });
  it('gives each second its answer colour: 3, 2, 1 as on the board', () => {
    expect([3, 2, 1].map(countTint)).toEqual([1, 2, 4]);
    expect([10, 9, 8, 7, 0].every(second => countTint(second) >= 1 && countTint(second) <= 4)).toBe(true);
  });
});
