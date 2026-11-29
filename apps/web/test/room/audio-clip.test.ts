import { expect, test, vi } from 'vitest';
import { updateAudioClip } from '../../src/room/audio-clip.js';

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
