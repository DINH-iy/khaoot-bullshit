import { describe, expect, it, vi } from 'vitest';
import type { CustomAnimation } from '@party/contracts';
import { play } from '../../src/presentation/look.js';

const animation = (keyframes: CustomAnimation['keyframes']): CustomAnimation => ({ keyframes, durationMs: 400, easing: 'ease-out' } as CustomAnimation);
function framesOf(value: CustomAnimation) {
  const animate = vi.fn(); play({ animate } as unknown as Element, value);
  return animate.mock.calls[0]![0] as Keyframe[];
}

describe('an entrance animates a filter only when it blurs', () => {
  it('moves and fades without a filter track (the filter would repaint every frame)', () => {
    const frames = framesOf(animation([{ at: 0, opacity: 0, y: 40 }, { at: 1, opacity: 1, y: 0 }]));
    expect(frames).toHaveLength(2);
    for (const frame of frames) expect(frame).not.toHaveProperty('filter');
    expect(frames[0]).toMatchObject({ opacity: 0, transform: 'translate(0px, 40px) scale(1) rotate(0deg)' });
  });
  it('a blur of 0 in every frame is no blur', () => {
    for (const frame of framesOf(animation([{ at: 0, opacity: 0, blur: 0 }, { at: 1, opacity: 1, blur: 0 }]))) expect(frame).not.toHaveProperty('filter');
  });
  it('blurs on every frame once one frame blurs, so the blur eases back to none', () => {
    const frames = framesOf(animation([{ at: 0, opacity: 0, blur: 16 }, { at: .5, opacity: .5 }, { at: 1, opacity: 1, blur: 0 }]));
    expect(frames.map(frame => frame.filter)).toEqual(['blur(16px)', 'blur(16px)', 'none']);
  });
});
