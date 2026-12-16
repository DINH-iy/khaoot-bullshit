import { describe, expect, it } from 'vitest';
import { resizedRoundPart, sizedRoundPart } from '../../src/editor/scene/round-parts.js';

describe('sizing a round graphic part', () => {
  it('comes back down to full size after being made bigger, with no size of its own left over', () => {
    const start = { x: 50, y: 40, width: 60 };
    const bigger = resizedRoundPart(start, { ...start, width: 72 });
    expect(bigger.scale).toBe(1.2);
    const back = resizedRoundPart(bigger, { ...bigger, width: 60 });
    expect(back).toEqual(start);
    expect(resizedRoundPart(back, { ...back, width: 51 }).scale).toBe(.85);
  });

  it('keeps its size when it only moves or turns', () => {
    const sized = { x: 50, y: 40, width: 72, scale: 1.2 };
    expect(resizedRoundPart(sized, { x: 30, y: 20, width: 72, rotation: 10 })).toEqual({ x: 30, y: 20, width: 72, rotation: 10, scale: 1.2 });
  });

  it('takes a typed size exactly, its box growing with it up to the slide, between 20 and 500 %', () => {
    const start = { x: 50, y: 40, width: 30 };
    expect(sizedRoundPart(start, 150)).toEqual({ ...start, width: 45, scale: 1.5 });
    expect(sizedRoundPart(sizedRoundPart(start, 150), 100)).toEqual(start);
    expect(sizedRoundPart(start, 900)).toMatchObject({ width: 100, scale: 5 });
    expect(sizedRoundPart(start, 5).scale).toBe(.2);
  });
});
