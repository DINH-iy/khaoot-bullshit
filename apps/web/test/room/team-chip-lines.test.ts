import { describe, expect, it } from 'vitest';
import { teamChipLineStarts } from '../../src/room/question-stage.js';

/** The line sizes the starts make, for reading the cases below. */
const lines = (count: number) => { const starts = [0, ...teamChipLineStarts(count), count]; return starts.slice(1).map((end, at) => end - starts[at]!); };

describe('team chips on the shared screen', () => {
  it('stay on one line up to 6 teams', () => {
    expect(lines(2)).toEqual([2]);
    expect(lines(6)).toEqual([6]);
  });
  it('share out over lines of at most 6, the fuller lines on top', () => {
    expect(lines(7)).toEqual([4, 3]);
    expect(lines(11)).toEqual([6, 5]);
    expect(lines(12)).toEqual([6, 6]);
    expect(lines(13)).toEqual([5, 4, 4]);
    expect(lines(19)).toEqual([5, 5, 5, 4]);
  });
});
