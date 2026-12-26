import { AFTER_STEPS, BEFORE_STEPS, customSlides, MAX_CUSTOM_SLIDES, pointsAtStake, stepSettings, type CustomSlide, type CustomSlides, type LeaderStep, type AfterStep, type BeforeStep, type RightStep, type SceneAfter, type SceneBefore, type TitleStep } from '@party/contracts';
import type { IconName } from '../../../presentation/icons.js';
import type { Stage } from '../../model.js';

/** The scenes with steps before and after: the scenes people play (the server's PLAYED_KINDS) and Pick teams (owner, 16 Dec 2026). */
export const PLAYED_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely', 'duel', 'teams', 'quizboard'];
/** Pick teams gives no points: after it only the scoreboard, the leader and the author's own slides. */
const TEAMS_AFTER: string[] = ['scores', 'leader', 'custom'];
/** The scenes that can explain themselves first (the server's EXPLAINING_KINDS): How it works is one of their steps. */
export const EXPLAINING_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely', 'quizboard'];

/** `slide`: which of the side's own slides (owner, 16 Dec 2026: as many as the author wants), counted from 0. */
export type StepKey = ({ side: 'before'; name: BeforeStep | 'explain' } | { side: 'after'; name: AfterStep }) & { slide?: number };
const slideOf = (step: StepKey) => step.name === 'custom' ? step.slide ?? 0 : 0;
export const sameStep = (a: StepKey | undefined, b: StepKey | undefined) => Boolean(a && b && a.side === b.side && a.name === b.name && slideOf(a) === slideOf(b));
/** A step's own key (React keys, undo groups). */
export const stepId = (step: StepKey) => `${step.side}-${step.name}${step.name === 'custom' ? `-${slideOf(step)}` : ''}`;

/** The side's own slides as saved. */
const slidesOf = (stage: Stage, side: 'before' | 'after') => customSlides((stage[side] as { custom?: CustomSlides } | undefined)?.custom);
export const customCount = (stage: Stage, side: 'before' | 'after') => slidesOf(stage, side).length;

/**
 * Every step a scene can have on a side, in the order they always play (board ST_editor: “Steps always play in this order”).
 * The author's own slide is offered as the next one, until the side has the most it can have.
 */
export function stepChoices(stage: Stage, side: 'before' | 'after'): StepKey[] {
  const slide = Math.min(customCount(stage, side), MAX_CUSTOM_SLIDES - 1);
  const named = (name: StepKey['name']) => (name === 'custom' ? { side, name, slide } : { side, name }) as StepKey;
  if (side === 'after') return AFTER_STEPS.filter(name => stage.kind !== 'teams' || TEAMS_AFTER.includes(name)).map(named);
  return [...BEFORE_STEPS.map(named), ...(EXPLAINING_KINDS.includes(stage.kind) ? [{ side, name: 'explain' } as StepKey] : [])];
}

/** Whether the scene has the step: How it works is the scene's explanation (`explain`), the others its `before` and `after`. */
export function hasStep(stage: Stage, step: StepKey): boolean {
  if (step.name === 'explain') return Boolean(stage['explain']);
  if (step.name === 'custom') return slideOf(step) < customCount(stage, step.side);
  return Boolean((stage[step.side] as Record<string, unknown> | undefined)?.[step.name]);
}

/** The steps the scene has on a side, in the order they play: each of its own slides once. */
export const stepsOn = (stage: Stage, side: 'before' | 'after') => stepChoices(stage, side).flatMap(step => step.name !== 'custom' ? (hasStep(stage, step) ? [step] : [])
  : slidesOf(stage, side).map((_, slide) => ({ ...step, slide })));
export const stepCount = (stage: Stage | undefined) => stage && PLAYED_KINDS.includes(stage.kind) ? stepsOn(stage, 'before').length + stepsOn(stage, 'after').length : 0;

/** The scene with the step added, off settings (How it works shows the points at stake when the scene has any, as before). */
export function withStep(stage: Stage, step: StepKey, value: unknown = true): Stage {
  if (step.name === 'explain') return { ...stage, explain: value === true ? (pointsAtStake(stage) ? { points: true } : {}) : value };
  if (step.name === 'custom') {
    const slides = [...slidesOf(stage, step.side)]; slides[Math.min(slideOf(step), slides.length)] = value as CustomSlide;
    return { ...stage, [step.side]: { ...(stage[step.side] as object | undefined), custom: slides.length === 1 ? slides[0] : slides.slice(0, MAX_CUSTOM_SLIDES) } };
  }
  return { ...stage, [step.side]: { ...(stage[step.side] as object | undefined), [step.name]: value } };
}

/**
 * A step as it is added: the leader only when somebody new leads (page 65). A step a game already has stays as it was: always.
 */
export const addedValue = (step: StepKey): unknown => step.name === 'leader' ? { when: 'new' } satisfies LeaderStep : true;

/** The scene without the step; a side with nothing left is left out, so old games stay as they were. */
export function withoutStep(stage: Stage, step: StepKey): Stage {
  const next: Stage = { ...stage };
  if (step.name === 'explain') { delete next['explain']; return next; }
  const side = { ...(stage[step.side] as Record<string, unknown> | undefined) };
  const rest = step.name === 'custom' ? slidesOf(stage, step.side).filter((_, slide) => slide !== slideOf(step)) : [];
  if (rest.length) side['custom'] = rest.length === 1 ? rest[0] : rest; else delete side[step.name];
  if (Object.keys(side).length) next[step.side] = side; else delete next[step.side];
  return next;
}

/** The step's own value as saved (true, a settings object, or How it works' explanation), to copy it to other scenes. */
export function stepValue(stage: Stage, step: StepKey): unknown {
  if (step.name === 'custom') return slidesOf(stage, step.side)[slideOf(step)];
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
  title: 'type', scores: 'list-ordered', explain: 'book-open', right: 'check-check', points: 'circle-plus', leader: 'crown', territory: 'flag', custom: 'presentation',
};
/** After the reveal, Scoreboard has the trophy (the totals); before the question the ordered list. */
export const stepIcon = (step: StepKey): IconName => step.side === 'after' && step.name === 'scores' ? 'trophy' : STEP_ICONS[step.name];

/** Whether a scene can have the step (Use in other scenes…). */
export const stepFits = (stage: Stage, step: StepKey) => PLAYED_KINDS.includes(stage.kind) && stepChoices(stage, step.side).some(choice => choice.name === step.name);
