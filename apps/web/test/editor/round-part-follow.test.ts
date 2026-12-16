import { describe, expect, it } from 'vitest';
import { followingPlacements } from '../../src/room/round-part-follow.js';

describe('a round part without a place of its own', () => {
  it('keeps the graphic layout when nothing was moved', () => {
    expect(followingPlacements(['number', 'name'], {}, false, false)).toEqual({});
  });
  it('goes under the moved number, not behind it', () => {
    const placed = followingPlacements(['title', 'number', 'name', 'text'], { title: { x: 30, y: 20, width: 20 }, number: { x: 30, y: 50, width: 20 } }, false, false);
    expect(placed.name!.x).toBe(30);
    expect(placed.name!.y).toBeGreaterThan(50 + 21.4 * .9 / 2 * 16 / 9);
    expect(placed.text!.y).toBeGreaterThan(placed.name!.y);
  });
  it('follows a bigger number further down', () => {
    const small = followingPlacements(['number', 'name'], { number: { x: 50, y: 30, width: 20 } }, false, false).name!.y;
    const big = followingPlacements(['number', 'name'], { number: { x: 50, y: 30, width: 20, scale: 1.5 } }, false, false).name!.y;
    expect(big).toBeGreaterThan(small);
  });
  it('goes over the next part when it comes first', () => {
    const placed = followingPlacements(['title', 'number'], { number: { x: 50, y: 60, width: 20 } }, false, false);
    expect(placed.title!.y).toBeLessThan(60);
  });
});
