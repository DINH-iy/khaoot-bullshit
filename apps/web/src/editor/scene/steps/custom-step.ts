import { stepSettings, type StepOwn } from '@party/contracts';
import type { Stage } from '../../model.js';
import { screenView } from '../scene-screens.js';
import { stepValue, withSettings, withStep, type StepKey } from './step-model.js';

/**
 * What the author makes their own on a step (owner, 16 Dec 2026: "Texts + own boxes", this scene only): its heading and
 * line, and text boxes and pictures over it. The title card keeps its heading as `text`; How it works keeps its own
 * explanation object; the author's own slide (custom, "just an empty panel") has boxes and pictures only.
 */
export function ownOf(stage: Stage | undefined, step: StepKey): StepOwn {
  if (!stage) return {};
  const value = stepValue(stage, step);
  const own = stepSettings<StepOwn & { text?: string }>(value as true | (StepOwn & { text?: string }) | undefined);
  const heading = step.name === 'title' ? own.text : own.heading;
  return { ...(heading ? { heading } : {}), ...(own.line ? { line: own.line } : {}), ...(own.textBoxes ? { textBoxes: own.textBoxes } : {}), ...(own.slideImages ? { slideImages: own.slideImages } : {}) };
}

/** The scene with the step's own texts, boxes or pictures changed (undefined or '' takes one away). */
export function withOwn(stage: Stage, step: StepKey, change: Partial<Record<keyof StepOwn, unknown>>): Stage {
  if (step.name === 'explain') {
    const next: Record<string, unknown> = { ...(stage['explain'] as object | undefined) };
    for (const [key, value] of Object.entries(change)) if (key !== 'line') { if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) delete next[key]; else next[key] = value; }
    return withStep(stage, step, next);
  }
  const { heading, ...rest } = change;
  const mapped = { ...rest, ...('heading' in change ? { [step.name === 'title' ? 'text' : 'heading']: heading } : {}) };
  const tidy = Object.fromEntries(Object.entries(mapped).map(([key, value]) => [key, Array.isArray(value) && !value.length ? undefined : value]));
  return withSettings(stage, step, tidy);
}

/** The custom slide's settings (for the room's sample and the canvas). */
export const customOf = (stage: Stage | undefined, side: 'before' | 'after') => ownOf(stage, { side, name: 'custom' } as StepKey);

/**
 * The step as the canvas edits it: an empty slide (no title, no question) with the step's own boxes and pictures, in the
 * look of its side (the intro's before, the Results look after), as in the room. Under it the canvas draws the step itself.
 */
export function stepView(stage: Stage, step: StepKey): Stage {
  const own = ownOf(stage, step);
  // How it works is the scene's intro board: the scene stays itself (the canvas draws its intro), its boxes are the step's.
  if (step.name === 'explain') return { ...screenView(stage, 'intro'), textBoxes: own.textBoxes ?? [], slideImages: own.slideImages ?? [] };
  const looked = screenView(stage, step.side === 'before' ? 'intro' : 'results');
  return { key: stage.key, kind: 'info', title: '', prompt: '', customStep: true, textBoxes: own.textBoxes ?? [], slideImages: own.slideImages ?? [],
    ...(looked['presentation'] !== undefined ? { presentation: looked['presentation'] } : {}) } as Stage;
}

/** The scene after an edit made on a step: the boxes (each with a place, since they sit over the step) and pictures go to the step. */
export function stepWrite(original: Stage, edited: Stage, step: StepKey): Stage {
  const boxes = (edited['textBoxes'] ?? []) as NonNullable<StepOwn['textBoxes']>;
  const placed = boxes.map((box, index) => box.placement ? box : { ...box, placement: { x: 50, y: Math.min(90, 22 + index * 14), width: 60 } });
  const images = (edited['slideImages'] ?? []) as NonNullable<StepOwn['slideImages']>;
  return withOwn(original, step, { textBoxes: placed, slideImages: images });
}

/** The author's own slide on a side, as before (kept for the custom step's callers). */
export const customView = (stage: Stage, side: 'before' | 'after') => stepView(stage, { side, name: 'custom' } as StepKey);
export const customWrite = (original: Stage, edited: Stage, side: 'before' | 'after') => stepWrite(original, edited, { side, name: 'custom' } as StepKey);
