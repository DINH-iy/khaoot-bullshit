import { describe, expect, it } from 'vitest';
import { SNAP_DISTANCE, snapToSlide } from '../../src/editor/scene/fields/canvas-snap.js';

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
});
