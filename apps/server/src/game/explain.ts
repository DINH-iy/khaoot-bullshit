import { z } from 'zod';
import { afterSteps, beforeSteps, GameIdSchema, pointsAtStake, sceneMediaUrl, type PublicStageSchema } from '@party/contracts';
import type { StageDefinition } from './definition.js';

// A scene can explain itself first: it opens untimed and closed to answers (a minigame does not
// start yet), players tap "Got it", and the host starts the round. Stored in the stage run's
// presentation as `explain: { readyIds }`; the text, points and picture stay in the definition.

/** The kinds of scene that can explain themselves first (rounds people play). */
const EXPLAINING_KINDS: StageDefinition['kind'][] = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely'];
export const explainsFirst = (stage: StageDefinition) => Boolean(stage.explain) && EXPLAINING_KINDS.includes(stage.kind);

// The Ready moment (game kit, step 5.1): a minigame without its own explanation opens with How to play;
// players tap "I'm ready" and play starts by itself once all of them are, or READY_MS after the scene
// opened (the stage's deadline counts it down, so a pause freezes it). Stored as `explain: { readyIds, auto: true }`.
export const READY_MS = 15_000;
export const readyFirst = (stage: StageDefinition) => stage.kind === 'minigame' && stage.ready !== false && !explainsFirst(stage);

const ExplainSchema = z.object({ explain: z.object({ readyIds: z.array(GameIdSchema).max(500), auto: z.literal(true).optional(), bare: z.literal(true).optional() }).strict() }).passthrough();
/** Who has read the explanation so far, or null when the scene is not (or no longer) explaining. `auto`: the Ready moment. */
export function readExplain(presentation: unknown): { readyIds: string[]; auto?: true | undefined; bare?: true | undefined } | null {
  const parsed = ExplainSchema.safeParse(presentation); return parsed.success ? parsed.data.explain : null;
}
/** The presentation with one more player ready (once). */
export function withReady(presentation: unknown, playerId: string): object {
  const current = readExplain(presentation); if (!current) return presentation as object;
  return { ...(presentation as object), explain: { ...current, readyIds: current.readyIds.includes(playerId) ? current.readyIds : [...current.readyIds, playerId] } };
}
/** The Ready moment is over once every player who plays has tapped "I'm ready". */
export const everyoneReady = (readyIds: string[], playerIds: string[]) => playerIds.length > 0 && playerIds.every(id => readyIds.includes(id));
/** The presentation without the explanation (the round starts). */
export function withoutExplain(presentation: unknown): Record<string, unknown> {
  const { explain: _done, ...rest } = presentation as Record<string, unknown>; return rest;
}
/** The intro as the screens see it: its text, who is ready, and when asked the points at stake, a picture, screen only. */
export function introView(stage: StageDefinition, readyIds: string[], auto = false): NonNullable<z.infer<typeof PublicStageSchema>['explain']> {
  const intro = stage.explain; const points = intro?.points ? pointsAtStake(stage) : null;
  return { text: intro?.text ?? null, readyIds, ...(auto ? { auto: true as const } : {}), ...(points ? { points } : {}),
    ...(intro?.picture ? { picture: { ...intro.picture, url: sceneMediaUrl(intro.picture.id) } } : {}), ...(intro?.screenOnly ? { screenOnly: true } : {}), ...(intro?.wait && !auto ? { wait: true as const } : {}),
    ...(intro?.heading ? { heading: intro.heading } : {}), ...(intro?.textBoxes?.length ? { textBoxes: intro.textBoxes } : {}), ...(intro?.slideImages?.length ? { slideImages: intro.slideImages } : {}) };
}

// Steps before and after a scene (owner, 15 Dec 2026): screens of their own (a title card, the scoreboard, who got it
// right…) that the host moves on from. Stored in the stage run's presentation as `step: { side, index }`. A scene with
// steps before it opens like one that explains itself (untimed, closed to answers); `explain.bare` marks one without an
// explanation of its own, which starts as soon as its last step is over.
const StepSchema = z.object({ step: z.object({ side: z.enum(['before', 'after']), index: z.number().int().min(0).max(16) }).strict() }).passthrough();
export type SceneStep = { side: 'before' | 'after'; index: number };
export function readStep(presentation: unknown): SceneStep | null {
  const parsed = StepSchema.safeParse(presentation); return parsed.success ? parsed.data.step : null;
}
/** The steps a scene has on one side, in the order they play. */
export const stepsOf = (stage: StageDefinition, side: SceneStep['side']): string[] => side === 'before' ? beforeSteps(stage.before) : afterSteps(stage.after);
/** The step after `step` on its side, or null after its last one. */
export function nextStep(stage: StageDefinition, step: SceneStep | null, side: SceneStep['side']): SceneStep | null {
  const index = step?.side === side ? step.index + 1 : 0;
  return index < stepsOf(stage, side).length ? { side, index } : null;
}
/** The presentation with `step` shown, or without a step. */
export function withStep(presentation: unknown, step: SceneStep | null): Record<string, unknown> {
  const { step: _old, ...rest } = (presentation ?? {}) as Record<string, unknown>; return step ? { ...rest, step } : rest;
}
