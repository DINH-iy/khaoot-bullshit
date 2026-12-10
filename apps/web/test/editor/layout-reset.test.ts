import { describe, expect, it } from 'vitest';
import { canvasItems, hasOwnLayout, resetItemLayout, resetSceneLayout } from '../../src/editor/scene/layout-reset.js';
import { defaultSlideImagePlace } from '../../src/editor/scene/slide-image-edits.js';
import { describeStep } from '../../src/editor/shell/history-labels.js';
import type { Definition, Stage } from '../../src/editor/model.js';

const picture = '0b1c7a26-3d38-4f39-8a43-6a0f7ad0a111';
/** A quiz question where the author moved almost everything by hand. */
const moved: Stage = {
  key: 'p1', kind: 'collect', durationMs: 20_000, prompt: 'Which year did “Thriller” come out?',
  promptStyle: { bold: true, color: '#ff00aa', lines: 3, marks: [{ start: 0, end: 5, italic: true }] },
  promptPlacement: { x: 40, y: 20, width: 60, rotation: 8 },
  timerPlacement: { x: 90, y: 10, width: 8 }, sharedTimerStyle: 'ring',
  mediaLayout: { position: 'left', size: 'wide', imageWidth: 40, imageRotation: -6 },
  textBoxes: [
    { key: 'hint', text: 'Hint: think moonwalk', size: 'small', italic: true, lines: 2, placement: { x: 72, y: 48, width: 28 }, layout: { width: 6, rotation: 4 } },
    { key: 'note', text: 'Untouched', size: 'body' },
  ],
  slideImages: [{ key: 'record', id: picture, x: 50, y: 42, width: 16, rotation: -6, alt: 'A vinyl record' }],
  input: { kind: 'choice', options: [
    { key: 'a', label: '1979', marks: [{ start: 0, end: 2, bold: true }], placement: { x: 30, y: 80, width: 40, height: 12, rotation: 5 } },
    { key: 'b', label: '1982' },
  ] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'b', awardMilli: '10000' },
};

describe('Reset position (one item)', () => {
  it('puts a moved question back in its place and keeps its text and formatting', () => {
    const next = resetItemLayout(moved, 'promptStyle');
    expect(next['promptPlacement']).toBeUndefined();
    expect(next.prompt).toBe(moved.prompt);
    expect(next['promptStyle']).toEqual({ bold: true, color: '#ff00aa', marks: [{ start: 0, end: 5, italic: true }] });
    // Nothing else moved back.
    expect(next['timerPlacement']).toEqual(moved['timerPlacement']);
    expect(next['textBoxes']).toEqual(moved['textBoxes']);
  });

  it('puts a text box back in the automatic grid with its words and style', () => {
    const next = resetItemLayout(moved, 'box:hint');
    const [hint, note] = next['textBoxes'] as Record<string, unknown>[];
    expect(hint).toEqual({ key: 'hint', text: 'Hint: think moonwalk', size: 'small', italic: true });
    expect(note).toEqual((moved['textBoxes'] as unknown[])[1]);
  });

  it('puts a placed answer back in the answer grid with its label and marks', () => {
    const next = resetItemLayout(moved, 'answer:a');
    const options = (next['input'] as { options: Record<string, unknown>[] }).options;
    expect(options[0]).toEqual({ key: 'a', label: '1979', marks: [{ start: 0, end: 2, bold: true }] });
    expect(next['scoring']).toEqual(moved['scoring']);
  });

  it('puts a picture back where a new picture lands, keeping the file and its description', () => {
    const [image] = resetItemLayout(moved, 'image:record')['slideImages'] as Record<string, unknown>[];
    expect(image).toEqual({ key: 'record', id: picture, alt: 'A vinyl record', ...defaultSlideImagePlace(0) });
  });

  it('puts the clock back and keeps its style; the scene picture loses only its own size and turn', () => {
    const clock = resetItemLayout(moved, 'timer');
    expect(clock['timerPlacement']).toBeUndefined();
    expect(clock['sharedTimerStyle']).toBe('ring');
    expect(resetItemLayout(moved, 'media')['mediaLayout']).toEqual({ position: 'left', size: 'wide' });
  });

  it('changes nothing (the same stage, so no undo step) when the item is already in its place', () => {
    const plain: Stage = { key: 'p', kind: 'collect', prompt: 'Q', input: { kind: 'choice', options: [{ key: 'a', label: 'A' }] } };
    for (const item of canvasItems(plain)) {
      expect(resetItemLayout(plain, item)).toBe(plain);
      expect(hasOwnLayout(plain, item)).toBe(false);
    }
    expect(resetItemLayout(moved, 'box:note')).toBe(moved);
    expect(resetItemLayout(moved, 'box:missing')).toBe(moved);
    expect(hasOwnLayout(moved, 'answer:a')).toBe(true);
    expect(hasOwnLayout(moved, 'answer:b')).toBe(false);
  });
});

describe('Reset layout (the whole scene)', () => {
  const reset = resetSceneLayout(moved);

  it('puts every item back in its default place', () => {
    for (const item of canvasItems(reset)) expect(hasOwnLayout(reset, item)).toBe(false);
  });

  it('keeps every text, answer, picture and format', () => {
    expect(reset.prompt).toBe(moved.prompt);
    expect((reset['textBoxes'] as { text: string }[]).map(box => box.text)).toEqual(['Hint: think moonwalk', 'Untouched']);
    expect((reset['input'] as { options: { label: string; marks?: unknown }[] }).options.map(option => [option.label, option.marks]))
      .toEqual([['1979', [{ start: 0, end: 2, bold: true }]], ['1982', undefined]]);
    expect((reset['slideImages'] as { id: string; alt: string }[])[0]).toMatchObject({ id: picture, alt: 'A vinyl record' });
    expect(reset['sharedTimerStyle']).toBe('ring');
    expect(reset['promptStyle']).toMatchObject({ bold: true, color: '#ff00aa' });
    expect(reset['scoring']).toEqual(moved['scoring']);
  });

  it('leaves the stage it was given alone, so Undo can bring the layout back', () => {
    const before = structuredClone(moved);
    resetSceneLayout(moved);
    expect(moved).toEqual(before);
  });

  it('is one undo step, named after what changed', () => {
    const definition = (stage: Stage) => ({ title: 'Quiz', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [stage] }] } as unknown as Definition);
    const label = describeStep({ definition: definition(moved), positions: {} }, { definition: definition(reset), positions: {} });
    expect(label).toContain('Which year did “Thriller” come out?');
    expect(label).toMatch(/text layout/);
  });

  it('is a no-op on a scene that was never moved', () => {
    const plain: Stage = { key: 'p', kind: 'info', title: 'Hello', prompt: 'World' };
    expect(resetSceneLayout(plain)).toBe(plain);
  });
});
