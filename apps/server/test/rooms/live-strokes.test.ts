import { describe, expect, it } from 'vitest';
import { mergeStroke } from '../../src/rooms/minigame-events.js';

const base = { stageRunId: '00000000-0000-4000-8000-000000000001', turn: 0, strokeId: 0, count: 1 };
const stroke = (p: number[]) => ({ c: 0, w: 4, p });

describe('live strokes waiting for their turn on the server', () => {
  it('joins new points to those that wait, and lets a whole stroke, an undo or a gap take their place', () => {
    const whole = { ...base, stroke: stroke([1, 2, 3, 4]) };
    expect(mergeStroke(whole, { ...base, stroke: stroke([5, 6]), from: 4 })).toEqual({ ...base, stroke: stroke([1, 2, 3, 4, 5, 6]) });
    const part = { ...base, stroke: stroke([5, 6]), from: 4 };
    expect(mergeStroke(part, { ...base, stroke: stroke([7, 8]), from: 6 })).toEqual({ ...base, stroke: stroke([5, 6, 7, 8]), from: 4 });
    const gap = { ...base, stroke: stroke([9, 9]), from: 10 };
    expect(mergeStroke(part, gap)).toBe(gap);
    const finished = { ...base, stroke: stroke([1, 2, 3, 4, 5, 6, 7, 8]) };
    expect(mergeStroke(part, finished)).toBe(finished);
    const undo = { ...base, stroke: null, count: 0 };
    expect(mergeStroke(part, undo)).toBe(undo);
  });
});
