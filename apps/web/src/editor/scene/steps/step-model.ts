import { AFTER_STEPS, BEFORE_STEPS, pointsAtStake, stepSettings, type AfterStep, type BeforeStep, type RightStep, type SceneAfter, type SceneBefore, type TitleStep } from '@party/contracts';
import type { IconName } from '../../../presentation/icons.js';
import type { Stage } from '../../model.js';

/** The scenes people play (the server's PLAYED_KINDS): only these have steps before and after. */
export const PLAYED_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely', 'duel'];
/** The scenes that can explain themselves first (the server's EXPLAINING_KINDS): How it works is one of their steps. */
export const EXPLAINING_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely'];

export type StepKey = { side: 'before'; name: BeforeStep | 'explain' } | { side: 'after'; name: AfterStep };
export const sameStep = (a: StepKey | undefined, b: StepKey | undefined) => Boolean(a && b && a.side === b.side && a.name === b.name);

/** Every step a scene can have on a side, in the order they always play (board ST_editor: “Steps always play in this order”). */
export function stepChoices(stage: Stage, side: 'before' | 'after'): StepKey[] {
  if (side === 'after') return AFTER_STEPS.map(name => ({ side, name }));
  return [...BEFORE_STEPS.map(name => ({ side, name }) as StepKey), ...(EXPLAINING_KINDS.includes(stage.kind) ? [{ side, name: 'explain' } as StepKey] : [])];
}

/** Whether the scene has the step: How it works is the scene's explanation (`explain`), the others its `before` and `after`. */
export function hasStep(stage: Stage, step: StepKey): boolean {
  if (step.name === 'explain') return Boolean(stage['explain']);
  return Boolean((stage[step.side] as Record<string, unknown> | undefined)?.[step.name]);
}

export const stepsOn = (stage: Stage, side: 'before' | 'after') => stepChoices(stage, side).filter(step => hasStep(stage, step));
export const stepCount = (stage: Stage | undefined) => stage && PLAYED_KINDS.includes(stage.kind) ? stepsOn(stage, 'before').length + stepsOn(stage, 'after').length : 0;

/** The scene with the step added, off settings (How it works shows the points at stake when the scene has any, as before). */
export function withStep(stage: Stage, step: StepKey, value: unknown = true): Stage {
  if (step.name === 'explain') return { ...stage, explain: value === true ? (pointsAtStake(stage) ? { points: true } : {}) : value };
  return { ...stage, [step.side]: { ...(stage[step.side] as object | undefined), [step.name]: value } };
}

/** The scene without the step; a side with nothing left is left out, so old games stay as they were. */
export function withoutStep(stage: Stage, step: StepKey): Stage {
  const next: Stage = { ...stage };
  if (step.name === 'explain') { delete next['explain']; return next; }
  const side = { ...(stage[step.side] as Record<string, unknown> | undefined) }; delete side[step.name];
  if (Object.keys(side).length) next[step.side] = side; else delete next[step.side];
  return next;
}

/** The step's own value as saved (true, a settings object, or How it works' explanation), to copy it to other scenes. */
export function stepValue(stage: Stage, step: StepKey): unknown {
  return step.name === 'explain' ? stage['explain'] : (stage[step.side] as Record<string, unknown> | undefined)?.[step.name];
}

/** Settings of the title card and Who got it right: left out when they are the defaults (`true`). */
export function withSettings<T extends object>(stage: Stage, step: StepKey, change: Partial<Record<keyof T, unknown>>): Stage {
  const current = stepSettings<T>(stepValue(stage, step) as true | T | undefined) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...current, ...change };
  for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === '') delete next[key];
  return withStep(stage, step, Object.keys(next).length ? next : true);
}

export const titleOf = (stage: Stage) => stepSettings<TitleStep>((stage['before'] as SceneBefore | undefined)?.title);
export const rightOf = (stage: Stage) => stepSettings<RightStep>((stage['after'] as SceneAfter | undefined)?.right);

/** Lucide icons of the steps (board ST_editor's tiles and menu). */
export const STEP_ICONS: Record<StepKey['name'], IconName> = {
  title: 'type', scores: 'list-ordered', explain: 'book-open', right: 'check-check', points: 'circle-plus', leader: 'crown', custom: 'presentation',
};
/** After the reveal, Scoreboard has the trophy (the totals); before the question the ordered list. */
export const stepIcon = (step: StepKey): IconName => step.side === 'after' && step.name === 'scores' ? 'trophy' : STEP_ICONS[step.name];
