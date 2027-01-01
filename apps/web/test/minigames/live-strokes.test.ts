import { describe, expect, it, vi } from 'vitest';
import { createLiveStrokes } from '../../src/drawing/live-strokes.js';

const stageRunId = '00000000-0000-4000-8000-000000000001'; const teamId = 'team-a';
const message = (strokeId: number, p: number[] | null, extra: { from?: number; count?: number } = {}) =>
  ({ stageRunId, teamId, turn: 0, strokeId, stroke: p && { c: 0, w: 4, p }, count: extra.count ?? strokeId + 1, ...(extra.from === undefined ? {} : { from: extra.from }) });

describe('live strokes of Pass the pencil as they are drawn', () => {
  it('adds the new points of a growing stroke to it, and takes the finished stroke whole', () => {
    vi.stubGlobal('requestAnimationFrame', () => 0);
    const live = createLiveStrokes(); const points = () => live.strokes(stageRunId, teamId, new Set()).map(stroke => stroke.p);
    live.apply(message(0, [1, 2, 3, 4]));
    live.apply(message(0, [5, 6], { from: 4 }));
    live.apply(message(0, [7, 8, 9, 10], { from: 6 }));
    expect(points()).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]);
    // A message lost on the way: later points do not join in the wrong place; the finished stroke puts it right.
    live.apply(message(1, [1, 1, 2, 2], { from: 0 }));
    live.apply(message(1, [9, 9], { from: 8 }));
    expect(points()[1]).toEqual([1, 1, 2, 2]);
    live.apply(message(1, [1, 1, 2, 2, 3, 3, 4, 4, 9, 9]));
    expect(points()[1]).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 9, 9]);
    // Undo takes the last stroke away.
    live.apply(message(1, null, { count: 1 }));
    expect(points()).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]);
  });
});
