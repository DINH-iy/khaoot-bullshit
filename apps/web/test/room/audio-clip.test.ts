import { sequenceLayout } from '../../src/room/sequence-layout.js';
import { describe, expect, it, test, vi } from 'vitest';
import { audioClipGain, updateAudioClip } from '../../src/room/audio-clip.js';

test('plays the authored fade curves and loops within the chosen source times', () => {
  const audio = { duration: 20, currentTime: 4, volume: 1, pause: vi.fn() };
  const clip = { start: 3, end: 9, fadeIn: 2, fadeInCurve: 50, fadeOut: 2, fadeOutCurve: -50 };
  const update = (loop: boolean) => updateAudioClip(audio as unknown as HTMLAudioElement, clip, .8, loop);

  expect(update(true)).toBe(false);
  expect(audio.volume).toBeCloseTo(.2); // Halfway through a slow-start fade-in.
  audio.currentTime = 8;
  update(true);
  expect(audio.volume).toBeCloseTo(.8 * (1 - Math.sqrt(.5))); // Halfway through a fast-start fade-out.
  audio.currentTime = 9.02;
  update(true);
  expect(audio.currentTime).toBeCloseTo(3.02);
  expect(audio.pause).not.toHaveBeenCalled();

  audio.currentTime = 9;
  expect(update(false)).toBe(true);
  expect(audio.volume).toBe(0);
  expect(audio.pause).toHaveBeenCalledOnce();
});

describe('overlapping sequence clips', () => {
  it('aligns two trimmed cuts of one recording and fades both sides of their overlap', () => {
    const { entries, total } = sequenceLayout([
      { id: 'song', clip: { start: 7, end: 12 } },
      { id: 'song', gapBefore: -2, clip: { start: 20, end: 24 } },
    ], { song: 30 });
    expect(total).toBe(7);
    expect(entries.map(entry => entry.at)).toEqual([0, 3]);
    expect(audioClipGain(entries[0]!.clip, 30, 11)).toBe(.5);
    expect(audioClipGain(entries[1]!.clip, 30, 21)).toBe(.5);
  });
  it('limits overlap to the shorter clip and preserves a manually placed fade point', () => {
    const { entries, total } = sequenceLayout([
      { id: 'a' }, { id: 'b', gapBefore: -8, clip: { start: 0, fadeIn: .25 } },
    ], { a: 5, b: 1 });
    expect(total).toBe(5);
    expect(entries[0]!.range.fadeOut).toBe(1);
    expect(entries[1]!.range.fadeIn).toBe(.25);
  });
});
