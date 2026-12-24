import { describe, expect, it } from 'vitest';
import { GEO_LINE_MAX, MinigameValueSchema } from '@party/contracts';
import { addPoint, startLine, type DrawnLine } from '../../src/minigames/where-in-the-world/border-line.js';

const line: DrawnLine = [[50, 5], [51, 5], [52, 5]];
// A degree is 100 pixels here.
const from = (lat: number, lon: number) => (point: { lat: number; lon: number }) => Math.hypot(point.lat - lat, point.lon - lon) * 100;

describe('drawing a border with a finger', () => {
  it('goes on from either end of the line and starts over anywhere else', () => {
    expect(startLine(line, { lat: 52.1, lon: 5.1 }, from(52.1, 5.1))).toEqual(line);
    expect(startLine(line, { lat: 50.1, lon: 5 }, from(50.1, 5))).toEqual([[52, 5], [51, 5], [50, 5]]);
    expect(startLine(line, { lat: 51, lon: 7 }, from(51, 7))).toEqual([[51, 7]]);
  });
  it('a line as long as you like stays within what the server takes, with both its ends', () => {
    let drawn: DrawnLine = [[0, 0]];
    for (let index = 1; index <= 2000; index++) { drawn = addPoint(drawn, { lat: index / 100, lon: 0 }, GEO_LINE_MAX); expect(drawn.length).toBeLessThanOrEqual(GEO_LINE_MAX); }
    expect(drawn[0]).toEqual([0, 0]); expect(drawn.at(-1)).toEqual([20, 0]);
    expect(MinigameValueSchema.safeParse({ kind: 'minigame', value: 0, geo: { line: drawn } }).success).toBe(true);
  });
});
