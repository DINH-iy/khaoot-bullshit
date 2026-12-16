import { describe, expect, it } from 'vitest';
import { afterSteps, MAX_CUSTOM_SLIDES, SceneAfterSchema } from '@party/contracts';
import { stepWrite, stepView } from '../../src/editor/scene/steps/custom-step.js';
import { hasStep, stepChoices, stepsOn, withoutStep, withStep } from '../../src/editor/scene/steps/step-model.js';
import type { Stage } from '../../src/editor/model.js';

const quiz: Stage = { key: 'q', kind: 'collect', prompt: 'Which ocean?', after: { points: true, custom: true } };
const own = (side: Stage) => (side['after'] as { custom?: unknown }).custom;

describe('as many own slides as the author wants on a side', () => {
  it('adds the next slide after the others, played after the side’s other steps, each once', () => {
    const next = withStep(quiz, stepChoices(quiz, 'after').find(step => step.name === 'custom')!);
    expect(own(next)).toEqual([true, true]);
    expect(stepsOn(next, 'after').map(step => `${step.name}${step.slide ?? ''}`)).toEqual(['points', 'custom0', 'custom1']);
    expect(afterSteps(next['after'] as never)).toEqual(['points', 'custom', 'custom']);
    expect(SceneAfterSchema.safeParse(next['after']).success).toBe(true);
  });

  it('keeps each slide’s own boxes apart and removes one slide without the others', () => {
    let stage = withStep(withStep(quiz, { side: 'after', name: 'custom', slide: 1 }), { side: 'after', name: 'custom', slide: 2 });
    const second = { side: 'after', name: 'custom', slide: 1 } as const;
    stage = stepWrite(stage, { ...stepView(stage, second), textBoxes: [{ key: 'b', text: 'Second' }] }, second);
    expect((own(stage) as unknown[])[1]).toMatchObject({ textBoxes: [{ text: 'Second' }] });
    expect((own(stage) as unknown[])[0]).toBe(true);
    const fewer = withoutStep(stage, { side: 'after', name: 'custom', slide: 0 });
    expect(own(fewer)).toEqual([expect.objectContaining({ textBoxes: [expect.objectContaining({ text: 'Second' })] }), true]);
    // One slide left is saved as games saved before had it; none left takes the step away.
    const one = withoutStep(fewer, { side: 'after', name: 'custom', slide: 1 });
    expect(Array.isArray(own(one))).toBe(false);
    expect(hasStep(withoutStep(one, { side: 'after', name: 'custom', slide: 0 }), { side: 'after', name: 'custom' })).toBe(false);
  });

  it('offers no more slides once the side has the most it can have', () => {
    const full: Stage = { ...quiz, after: { custom: Array.from({ length: MAX_CUSTOM_SLIDES }, () => true) } };
    const choice = stepChoices(full, 'after').find(step => step.name === 'custom')!;
    expect(hasStep(full, choice)).toBe(true);
    expect(SceneAfterSchema.safeParse({ custom: [...Array.from({ length: MAX_CUSTOM_SLIDES }, () => true), true] }).success).toBe(false);
  });
});
