import { describe, expect, it } from 'vitest';
import { SceneAfterSchema, SceneBeforeSchema } from '@party/contracts';
import { customView, customWrite } from '../../src/editor/scene/steps/custom-step.js';
import type { Stage } from '../../src/editor/model.js';

const quiz: Stage = { key: 'q', kind: 'collect', prompt: 'Which ocean?', textBoxes: [{ key: 'play', text: 'Think hard' }],
  before: { title: true, custom: true }, after: { points: true } };

describe('the author’s own step before or after a scene', () => {
  it('shows as an empty slide: none of the scene’s question or text boxes', () => {
    const view = customView(quiz, 'before');
    expect(view['prompt']).toBe('');
    expect(view['textBoxes']).toEqual([]);
    expect(view['customStep']).toBe(true);
  });

  it('keeps what is put on its slide on that step only, each box placed, and the scene untouched', () => {
    const edited = { ...customView(quiz, 'before'), textBoxes: [{ key: 'a', text: 'Drinks!' }], slideImages: [{ key: 'p', id: '00000000-0000-4000-8000-000000000001', x: 50, y: 50, width: 20, rotation: 0 }] };
    const next = customWrite(quiz, edited, 'before');
    const custom = (next['before'] as { custom: { textBoxes: { placement?: unknown }[] } }).custom;
    expect(custom.textBoxes[0]?.placement).toBeDefined();
    expect(next['textBoxes']).toEqual(quiz['textBoxes']);
    expect(next['prompt']).toBe('Which ocean?');
    expect((next['before'] as { title?: true }).title).toBe(true);
    expect(SceneBeforeSchema.safeParse(next['before']).success).toBe(true);
    expect(customView(next, 'before')['textBoxes']).toEqual(custom.textBoxes);
  });

  it('stays on its side as an empty slide when everything is taken off it', () => {
    const filled = customWrite(quiz, { ...customView(quiz, 'after'), textBoxes: [{ key: 'a', text: 'Bye' }] }, 'after');
    const emptied = customWrite(filled, { ...customView(filled, 'after'), textBoxes: [] }, 'after');
    expect(emptied['after']).toEqual({ points: true, custom: true });
    expect(SceneAfterSchema.safeParse(emptied['after']).success).toBe(true);
  });
});
