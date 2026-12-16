import { describe, expect, it } from 'vitest';
import { SceneAfterSchema, SceneBeforeSchema } from '@party/contracts';
import { customView, customWrite, ownOf, stepView, stepWrite, withOwn } from '../../src/editor/scene/steps/custom-step.js';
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

describe('a step’s own heading, line, text boxes and pictures (this scene only)', () => {
  const scored: Stage = { ...quiz, after: { points: true, scores: true, right: { order: 'points' } } };

  it('turns a step that was only switched on into one with its own heading, and back to plain `true` when it is cleared', () => {
    const named = withOwn(scored, { side: 'after', name: 'scores' }, { heading: 'The standings' });
    expect((named['after'] as Record<string, unknown>)['scores']).toEqual({ heading: 'The standings' });
    expect(SceneAfterSchema.safeParse(named['after']).success).toBe(true);
    const cleared = withOwn(named, { side: 'after', name: 'scores' }, { heading: undefined });
    expect((cleared['after'] as Record<string, unknown>)['scores']).toBe(true);
  });

  it('keeps a step’s own settings next to its texts, and the title card’s heading as its big text', () => {
    const right = withOwn(scored, { side: 'after', name: 'right' }, { line: 'Round 2' });
    expect((right['after'] as Record<string, unknown>)['right']).toEqual({ order: 'points', line: 'Round 2' });
    const title = withOwn(quiz, { side: 'before', name: 'title' }, { heading: 'Lightning!' });
    expect((title['before'] as { title: unknown }).title).toEqual({ text: 'Lightning!' });
    expect(ownOf(title, { side: 'before', name: 'title' }).heading).toBe('Lightning!');
    expect(SceneBeforeSchema.safeParse(title['before']).success).toBe(true);
  });

  it('puts boxes on How it works in its explanation, which keeps its text', () => {
    const explained: Stage = { ...quiz, explain: { text: 'Answer fast', points: true } };
    const step = { side: 'before', name: 'explain' } as const;
    const next = stepWrite(explained, { ...stepView(explained, step), textBoxes: [{ key: 'a', text: 'No phones!' }] }, step);
    expect(next['explain']).toMatchObject({ text: 'Answer fast', points: true, textBoxes: [{ key: 'a', text: 'No phones!' }] });
    expect(stepView(next, step)['textBoxes']).toHaveLength(1);
  });
});
