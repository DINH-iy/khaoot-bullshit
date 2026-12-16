import { CustomStepSchema, type CustomStep } from '@party/contracts';
import type { Stage } from '../../model.js';
import { screenView } from '../scene-screens.js';
import { withStep } from './step-model.js';

/**
 * The author's own step (owner, 16 Dec 2026: "just an empty panel for both before and after"): an empty slide in that
 * side's look, with the text boxes and pictures the author puts on it. The canvas edits it as a slide of its own.
 */
export const customOf = (stage: Stage | undefined, side: 'before' | 'after'): CustomStep =>
  CustomStepSchema.safeParse((stage?.[side] as Record<string, unknown> | undefined)?.['custom']).data ?? {};

/** The step as the canvas shows it: an empty slide (no title, no question) with the step's own boxes and pictures. */
export function customView(stage: Stage, side: 'before' | 'after'): Stage {
  const custom = customOf(stage, side);
  // The step uses the look of its side (the intro's before, the Results look after), as in the room.
  const looked = screenView(stage, side === 'before' ? 'intro' : 'results');
  return { key: stage.key, kind: 'info', title: '', prompt: '', customStep: true, textBoxes: custom.textBoxes ?? [], slideImages: custom.slideImages ?? [],
    ...(looked['presentation'] !== undefined ? { presentation: looked['presentation'] } : {}) } as Stage;
}

/** The scene after an edit made on its own step: the boxes (each with a place, since they sit over the slide) and pictures go to the step. */
export function customWrite(original: Stage, edited: Stage, side: 'before' | 'after'): Stage {
  const boxes = (edited['textBoxes'] ?? []) as NonNullable<CustomStep['textBoxes']>;
  const placed = boxes.map((box, index) => box.placement ? box : { ...box, placement: { x: 50, y: Math.min(90, 22 + index * 14), width: 60 } });
  const images = (edited['slideImages'] ?? []) as NonNullable<CustomStep['slideImages']>;
  const value: CustomStep = { ...(placed.length ? { textBoxes: placed } : {}), ...(images.length ? { slideImages: images } : {}) };
  return withStep(original, { side, name: 'custom' }, Object.keys(value).length ? value : true);
}
