import { MAX_SCENE_TEXT_LINES, SCENE_TEXT_GRID_COLUMNS, choiceLayout, type AnswerOption, type SceneTextStyle } from '@party/contracts';
import type { Stage } from '../model.js';
import { SMALL_FIT } from './small-texts.js';
import { placePrimaryText, placeSlideTextBox, primaryTextPlacement, sceneTextBoxes, sceneTextStyle, updateBoxLayout, updateTextFormat, type SceneTextTarget } from './text-edits.js';

/** What one step of a suggestion changed, for the message after it (scene-canvas-tools texts). */
export type FitStep = 'fitWider' | 'fitLines' | 'fitCondensed' | 'fitTiles' | 'fitAnswerRoom';
/** A text of the scene, or all its answers (they share one size on the screen). */
export type FitTarget = SceneTextTarget | 'answers';

/**
 * Suggest a fit (owner, 11 Dec 2026): ways to let a text that gets small on the shared screen keep its size, in this
 * order: more room (a wider box, then a line more), then a narrower font. Each step builds on the ones before it; the
 * editor tries them one after the other and stops at the first that fits. A smaller style is not one of them: the screen
 * shrinks a text to its box anyway, so a smaller style only hid the warning without making the text any bigger.
 */
export function fitSteps(stage: Stage, target: FitTarget): { step: FitStep; stage: Stage }[] {
  if (target === 'answers') return answerSteps(stage);
  const steps: { step: FitStep; stage: Stage }[] = [];
  let current = stage;
  const add = (step: FitStep, next: Stage) => { if (next !== current) { current = next; steps.push({ step, stage: next }); } };
  const format = (): SceneTextStyle => target.startsWith('box:')
    ? sceneTextBoxes(current).find(box => `box:${box.key}` === target) ?? {}
    : sceneTextStyle(current, target as 'promptStyle' | 'titleStyle') ?? {};

  // More room: a placed text grows around its middle (to at most 94 % of the slide); a text in the grid takes the row.
  const box = target.startsWith('box:') ? sceneTextBoxes(current).find(entry => `box:${entry.key}` === target) : undefined;
  const placement = box ? box.placement : primaryTextPlacement(current, target as 'promptStyle' | 'titleStyle');
  if (placement && placement.width < 94) {
    const width = Math.min(94, Math.max(placement.width * 1.4, placement.width + 15));
    const x = Math.min(100 - width / 2 - 3, Math.max(width / 2 + 3, placement.x));
    const wider = { ...placement, x: Math.round(x * 10) / 10, width: Math.round(width * 10) / 10 };
    add('fitWider', box ? placeSlideTextBox(current, box.key, wider) : placePrimaryText(current, target as 'promptStyle' | 'titleStyle', wider));
  } else if (box && !box.placement && (box.layout?.width ?? SCENE_TEXT_GRID_COLUMNS) < SCENE_TEXT_GRID_COLUMNS) {
    add('fitWider', updateBoxLayout(current, box.key, { width: SCENE_TEXT_GRID_COLUMNS, startColumn: 1 }));
  }
  // A line more: a text kept on one line may wrap; a text with a fixed number of lines gets one more.
  const own = format();
  if (own.wrap === 'none') add('fitLines', updateTextFormat(current, target, { wrap: undefined }));
  else if (own.lines && own.lines < MAX_SCENE_TEXT_LINES) add('fitLines', updateTextFormat(current, target, { lines: own.lines + 1 }));
  // A narrower font.
  if (format().font !== 'condensed') add('fitCondensed', updateTextFormat(current, target, { font: 'condensed' }));
  return steps;
}

type ChoiceInput = { kind: 'choice'; options: AnswerOption[]; layout?: 'list' | 'tiles' } & Record<string, unknown>;

/**
 * The answers' steps: more room only, for all of them alike (they share one size): big tiles instead of a list, and
 * bigger boxes for answers placed by hand. (A narrower font for answers would be text marks, which the canvas cannot
 * measure yet.)
 */
function answerSteps(stage: Stage): { step: FitStep; stage: Stage }[] {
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
 * Tries the steps on the live canvas, one after the other, until the text no longer gets small. `apply` puts a whole
 * new version of the scene part in place (all in one undo group). Returns the steps it kept and whether it fits now.
 */
export async function suggestFit(root: HTMLElement | null, stage: Stage, target: FitTarget, apply: (stage: Stage) => void) {
  const steps = fitSteps(stage, target);
  const used = new Set<FitStep>();
  for (const { step, stage: next } of steps) {
    apply(next); used.add(step);
    await settle();
    if ((measuredFit(root, target) ?? 1) >= SMALL_FIT) return { steps: [...used], fits: true };
  }
  return { steps: [...used], fits: false };
}
