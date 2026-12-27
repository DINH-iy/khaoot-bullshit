import { choiceLayout, type AnswerOption } from '@party/contracts';
import type { Stage } from '../model.js';
import { SMALL_FIT } from './small-texts.js';
import type { SceneTextTarget } from './text-edits.js';
import { fitTextToRoom } from './fields/text-room.js';
import { textFrame } from './fields/text-measure.js';
import { changeText, textFormatOf } from './fields/text-settle.js';

/** What one step of a suggestion changed, for the message after it (scene-canvas-tools texts). */
export type FitStep = 'fitWider' | 'fitLines' | 'fitMoved' | 'fitSmaller' | 'fitTiles' | 'fitAnswerRoom';
/** A text of the scene, or all its answers (they share one size on the screen). */
export type FitTarget = SceneTextTarget | 'answers';

type ChoiceInput = { kind: 'choice'; options: AnswerOption[]; layout?: 'list' | 'tiles' } & Record<string, unknown>;

/**
 * The answers' steps: more room only, for all of them alike (they share one size): big tiles instead of a list, and
 * bigger boxes for answers placed by hand. (A narrower font for answers would be text marks, which the canvas cannot
 * measure yet.)
 */
export function answerSteps(stage: Stage): { step: FitStep; stage: Stage }[] {
  const steps: { step: FitStep; stage: Stage }[] = [];
  const input = stage['input'] as ChoiceInput | undefined;
  if (input?.kind !== 'choice' || !input.options?.length) return steps;
  let current = input;
  const add = (step: FitStep, next: ChoiceInput) => { current = next; steps.push({ step, stage: { ...stage, input: next } }); };
  if (choiceLayout(current) === 'list') add('fitTiles', { ...current, layout: 'tiles' });
  // Answers placed by hand: their boxes grow in steps (around their middles), until the answers fit or the boxes are big.
  for (const factor of [1.3, 1.6, 2]) {
    const grown = current.options.map(option => {
      const place = input.options.find(original => original.key === option.key)?.placement; if (!place) return option;
      const width = Math.min(96, place.width * factor); const height = Math.min(60, place.height * factor);
      return { ...option, placement: { ...place, width: Math.round(width * 10) / 10, height: Math.round(height * 10) / 10,
        x: Math.round(Math.min(100 - width / 2, Math.max(width / 2, place.x)) * 10) / 10, y: Math.round(Math.min(100 - height / 2, Math.max(height / 2, place.y)) * 10) / 10 } };
    });
    if (JSON.stringify(grown) !== JSON.stringify(current.options)) add('fitAnswerRoom', { ...current, options: grown });
  }
  return steps;
}

/** How much the shared-screen canvas shrinks a text now (1: not at all); undefined when it is not on the canvas. */
export function measuredFit(root: HTMLElement | null, target: FitTarget): number | undefined {
  let fit: number | undefined;
  for (const box of root?.querySelectorAll<HTMLElement>('.scene-canvas .tv-screen [data-fit-text]') ?? []) {
    if (box.closest('[data-spacer]') || !box.clientWidth) continue;
    if (target === 'answers' ? !box.closest('[data-canvas-answer-key]') : box.closest<HTMLElement>('[data-text-box-key]')?.dataset['textBoxKey'] !== target) continue;
    const value = Number(box.style.getPropertyValue('--fit') || 1);
    fit = fit === undefined ? value : Math.min(fit, value);
  }
  return fit;
}

const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 80))));

/**
 * A text: worked out at once (fields/text-room.ts). The answers: their steps on the live canvas, one after the other,
 * until they no longer get small. `apply` puts a whole new version of the scene part in place (all in one undo group). Returns the steps it kept and whether it fits now.
 */
export async function suggestFit(root: HTMLElement | null, stage: Stage, target: FitTarget, apply: (stage: Stage) => void) {
  if (target !== 'answers') {
    const frame = textFrame(root, target); const format = textFormatOf(stage, target);
    const found = frame && format && fitTextToRoom(frame, format);
    if (found) apply(changeText(stage, target, found.change));
    return { steps: found ? [found.step] : [], fits: Boolean(found?.fits) };
  }
  const steps = answerSteps(stage);
  const used = new Set<FitStep>();
  for (const { step, stage: next } of steps) {
    apply(next); used.add(step);
    await settle();
    if ((measuredFit(root, target) ?? 1) >= SMALL_FIT) return { steps: [...used], fits: true };
  }
  return { steps: [...used], fits: false };
}
