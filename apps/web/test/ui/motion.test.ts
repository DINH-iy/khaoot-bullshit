import { describe, expect, it } from 'vitest';
import { countAt, moves, openerOrigin, popoverOrigin, sheetCloses } from '../../src/ui/motion.js';

describe('popovers grow out of what opened them', () => {
  const button = { left: 100, top: 100, width: 80, height: 32 };
  it('a menu under a left-aligned button grows from its top-left corner', () => {
    expect(popoverOrigin(button, { left: 100, top: 136, width: 220, height: 200 })).toBe('0px 0px');
  });
  it('a menu above the button grows up from its bottom edge', () => {
    expect(popoverOrigin(button, { left: 100, top: -104, width: 220, height: 200 })).toBe('0px 200px');
  });
  it('a menu pushed left of a right-hand button grows from that button’s right corner', () => {
    expect(popoverOrigin({ left: 900, top: 10, width: 40, height: 40 }, { left: 720, top: 54, width: 220, height: 150 })).toBe('220px 0px');
  });
  it('a dialog grows from the middle of its opener, or from its centre without one', () => {
    expect(openerOrigin({ left: 20, top: 20, width: 100, height: 40 }, { left: 0, top: 0, width: 520, height: 400 })).toBe('70px 40px');
    expect(openerOrigin({ left: 2000, top: -50, width: 10, height: 10 }, { left: 0, top: 0, width: 520, height: 400 })).toBe('520px 0px');
    expect(openerOrigin(null, { left: 0, top: 0, width: 520, height: 400 })).toBe('50% 50%');
  });
});

describe('numbers and rows that move', () => {
  it('counts quickly at first and lands exactly on the value, in whole numbers', () => {
    expect(countAt(1200, 2050, 0)).toBe(1200);
    expect(countAt(1200, 2050, .5)).toBeGreaterThan(1200 + 850 / 2);
    expect(Number.isInteger(countAt(1200, 2050, .37))).toBe(true);
    expect(countAt(1200, 2050, 1)).toBe(2050);
    expect(countAt(50, 0, 2)).toBe(0);
  });
  it('moves only rows that were there before and moved, by old minus new place', () => {
    const before = new Map([['Mila', { left: 0, top: 0 }], ['Sam', { left: 0, top: 40 }], ['Eva', { left: 0, top: 80 }]]);
    const after = new Map([['Sam', { left: 0, top: 0 }], ['Mila', { left: 0, top: 40 }], ['Eva', { left: 0, top: 80.4 }], ['Noor', { left: 0, top: 120 }]]);
    expect([...moves(before, after)]).toEqual([['Sam', { x: 0, y: 40 }], ['Mila', { x: 0, y: -40 }]]);
  });
});

describe('phone sheets', () => {
  it('close when dragged past a third of their height, or flicked down', () => {
    expect(sheetCloses(100, 600)).toBe(false);
    expect(sheetCloses(201, 600)).toBe(true);
    expect(sheetCloses(40, 600, 1.2)).toBe(true);
    expect(sheetCloses(10, 600, 3)).toBe(false);
  });
});
