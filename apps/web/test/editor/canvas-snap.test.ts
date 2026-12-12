import { afterEach, describe, expect, it } from 'vitest';
import { SNAP_DISTANCE, setCanvasGrid, snapToSlide } from '../../src/editor/scene/fields/canvas-snap.js';

describe('snapping on the scene canvas', () => {
  it('snaps the centre to the slide centre lines', () => {
    expect(snapToSlide(50.8, 49.1, 20, 10)).toEqual({ x: 50, y: 50, guides: { x: 50, y: 50 } });
  });

  it('snaps a side to the slide edge, keeping the size', () => {
    // 20 wide: its left side is at 0.9, close enough to the left edge.
    expect(snapToSlide(10.9, 30, 20, 10)).toEqual({ x: 10, y: 30, guides: { x: 0, y: undefined } });
    // 10 high: its bottom is at 99.2, close enough to the bottom edge.
    expect(snapToSlide(30, 94.2, 20, 10)).toEqual({ x: 30, y: 95, guides: { x: undefined, y: 100 } });
  });

  it('leaves an object alone further away than the snap distance', () => {
    const x = 50 + SNAP_DISTANCE + 0.1;
    expect(snapToSlide(x, 30, 20, 10)).toEqual({ x, y: 30, guides: { x: undefined, y: undefined } });
  });

  it('picks the nearest line when two are in reach', () => {
    // 96 wide, centre at 49.5: the centre line is 0.5 away, the left edge 1.5 away.
    expect(snapToSlide(49.5, 30, 96, 10).guides.x).toBe(50);
  });

  it('drags freely with Alt', () => {
    expect(snapToSlide(50.4, 49.6, 20, 10, true)).toEqual({ x: 50.4, y: 49.6, guides: {} });
  });

  describe('lining up with the other objects', () => {
    // A box from 30 to 50 across and 20 to 40 down.
    const around = { others: [{ left: 30, right: 50, top: 20, bottom: 40 }], aspect: 16 / 9 };

    it('puts a side against the other object\'s side', () => {
      // 10 wide, centre at 55.6: its left side is 0.6 right of the box's right side.
      expect(snapToSlide(55.6, 70, 10, 10, false, around)).toEqual({ x: 55, y: 70, guides: { x: 50, y: undefined } });
    });

    it('lines up the centres', () => {
      // 10 high, centre at 30.8 down: the box's centre is at 30.
      expect(snapToSlide(80, 30.8, 10, 10, false, around)).toEqual({ x: 80, y: 30, guides: { x: undefined, y: 30 } });
    });

    it('still prefers the nearest line', () => {
      // Left side at 29.5 (0.5 from the box) beats nothing else in reach.
      expect(snapToSlide(34.5, 70, 10, 10, false, around).x).toBe(35);
    });
  });

  describe('snap to grid', () => {
    afterEach(() => setCanvasGrid(0));

    it('puts the left and top side on the grid when nothing else is in reach', () => {
      setCanvasGrid(12); // columns of 8.33 %, rows of 8.33 × 16/9 = 14.81 %
      const snapped = snapToSlide(23, 66, 10, 10, false, { others: [], aspect: 16 / 9 });
      expect(snapped.x - 5).toBeCloseTo(100 / 12 * 2); // left side 18 → 16.67
      expect(snapped.y - 5).toBeCloseTo(100 / 12 * 16 / 9 * 4); // top 61 → 59.26
      expect(snapped.guides).toEqual({ x: undefined, y: undefined });
    });

    it('lets the slide lines and other objects win over the grid', () => {
      setCanvasGrid(12);
      expect(snapToSlide(50.8, 49.1, 20, 10).x).toBe(50);
    });

    it('is off with Alt', () => {
      setCanvasGrid(48);
      expect(snapToSlide(23.3, 61.7, 10, 10, true)).toEqual({ x: 23.3, y: 61.7, guides: {} });
    });
  });
});
