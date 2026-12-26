import { z } from 'zod';
import { afterSteps, beforeSteps, GameIdSchema, pointsAtStake, sceneMediaUrl, TERRITORY_POINTS, type PublicStageSchema } from '@party/contracts';
import type { GameDefinition, StageDefinition } from './definition.js';

// A scene can explain itself first: it opens untimed and closed to answers (a minigame does not
// start yet), players tap "Got it", and the host starts the round. Stored in the stage run's
// presentation as `explain: { readyIds }`; the text, points and picture stay in the definition.

/** The kinds of scene that can explain themselves first (rounds people play). */
const EXPLAINING_KINDS: StageDefinition['kind'][] = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely', 'quizboard'];
export const explainsFirst = (stage: StageDefinition) => Boolean(stage.explain) && EXPLAINING_KINDS.includes(stage.kind);

// The Ready moment (game kit, step 5.1): a minigame without its own explanation opens with How to play;
// players tap "I'm ready" and play starts by itself once all of them are, or READY_MS after the scene
// opened (the stage's deadline counts it down, so a pause freezes it). Stored as `explain: { readyIds, auto: true }`.
export const READY_MS = 15_000;
// A duel played as a game has one before its betting, when the scene asks for it (duels made before that keep theirs without).
export const readyFirst = (stage: StageDefinition) => stage.kind === 'duel' ? stage.ready === true && stage.contest?.kind === 'game'
  : stage.kind === 'minigame' && stage.ready !== false && !explainsFirst(stage);

const ExplainSchema = z.object({ explain: z.object({ readyIds: z.array(GameIdSchema).max(500), auto: z.literal(true).optional(), bare: z.literal(true).optional(), territory: z.literal(true).optional(), since: z.iso.datetime().optional() }).strict() }).passthrough();
/** Who has read the explanation so far, or null when the scene is not (or no longer) explaining. `auto`: the Ready moment. */
export type Explaining = { readyIds: string[]; auto?: true | undefined; bare?: true | undefined;
  /** How Territory works, before the scene's own explanation. */ territory?: true | undefined; /** Since when it is on the screens (one that the host ends; the Ready moment has the stage's clock). */ since?: string | undefined };
export function readExplain(presentation: unknown): Explaining | null {
  const parsed = ExplainSchema.safeParse(presentation); return parsed.success ? parsed.data.explain : null;
}
/** The presentation with one more player ready (once). */
export function withReady(presentation: unknown, playerId: string): object {
  const current = readExplain(presentation); if (!current) return presentation as object;
  return { ...(presentation as object), explain: { ...current, readyIds: current.readyIds.includes(playerId) ? current.readyIds : [...current.readyIds, playerId] } };
}
/** The presentation with its explanation on the screens from `at` (after a draw, a step or the teams). */
export function explainedFrom<T>(presentation: T, at: Date): T {
  const current = readExplain(presentation); if (!current || current.auto || current.bare) return presentation;
  return { ...presentation, explain: { ...current, since: at.toISOString() } };
}
/**
 * How Territory works (page 58): once per game, before the first team round with a Territory step, for games that ask for it
 * (`territory.ready`). It is a Ready moment of its own in front of the scene's explanation. The run that showed it keeps
 * `territoryIntro`, so a reload or recovery does not show it again, and an undone Next does.
 */
export const explainsTerritory = (definition: Pick<GameDefinition, 'territory'>, stage: StageDefinition, teams: boolean) =>
  teams && definition.territory?.ready === true && stepsOf(stage, 'after').includes('territory');
export const withTerritory = (presentation: object): Record<string, unknown> => ({ ...presentation, explain: { readyIds: [], auto: true, territory: true }, territoryIntro: true });
/** What follows How Territory works: the scene's own explanation or Ready moment, or null when the round starts. */
export const afterTerritory = (stage: StageDefinition): Explaining | null => explainsFirst(stage) ? { readyIds: [] } : readyFirst(stage) ? { readyIds: [], auto: true } : null;
/** The Ready moment is over once every player who plays has tapped "I'm ready". */
export const everyoneReady = (readyIds: string[], playerIds: string[]) => playerIds.length > 0 && playerIds.every(id => readyIds.includes(id));
/** The presentation without the explanation (the round starts). */
export function withoutExplain(presentation: unknown): Record<string, unknown> {
  const { explain: _done, ...rest } = presentation as Record<string, unknown>; return rest;
}
/** The intro as the screens see it: its text, who is ready, and when asked the points at stake, a picture, screen only. */
export function introView(stage: StageDefinition, { readyIds, auto, since, territory }: Explaining, game?: GameDefinition['territory']): NonNullable<z.infer<typeof PublicStageSchema>['explain']> {
  // How Territory works is the game's own: nothing of this scene's explanation with it.
  if (territory) return { text: null, readyIds, auto: true, readyMs: READY_MS, territory: { who: game?.who ?? 'best', battles: game?.battles !== false, region: game?.regionBonus ?? TERRITORY_POINTS.region } };
  const intro = stage.explain; const points = intro?.points ? pointsAtStake(stage) : null;
  return { text: intro?.text ?? null, readyIds, ...(auto ? { auto: true as const, readyMs: READY_MS } : since ? { since } : {}), ...(points ? { points } : {}),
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
