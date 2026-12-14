import { z } from 'zod';
import { isMinigameKey, type MinigameKey } from '@party/contracts';
import type { GameDefinition, MinigameStage } from './definition.js';
import { locateStage, routeEdge } from './graph.js';

// A minigame draw in one scene (step 5.2, owner 14 Dec 2026): the scene opens on the games' cards with nothing drawn yet.
// The host draws one (or the timer does, DRAW_WAIT_MS after the scene opened) or picks one; every screen then runs the
// same shuffle and lands on it, shows "Next up" until DRAW_SHOW_MS after the draw, and the game's Ready moment follows.
// Kept in the run's presentation as `minigameDraw: { index, pending? , at?, chosen? }`: the server picks the game at open
// (so every rule of the run reads one game, see locateRunStage) but the screens learn it only once drawn (`pending` gone).
// Older runs have `{ index }` only: drawn as they opened, without a show.
export const DRAW_WAIT_MS = 20_000;
export const DRAW_SHOW_MS = 8_000;

const DrawSchema = z.object({ minigameDraw: z.object({ index: z.number().int().min(0), pending: z.literal(true).optional(),
  at: z.string().datetime().optional(), chosen: z.literal(true).optional() }).strict() }).passthrough();
export type MinigameDraw = z.infer<typeof DrawSchema>['minigameDraw'];

export function readMinigameDraw(presentation: unknown): MinigameDraw | null {
  const parsed = DrawSchema.safeParse(presentation); return parsed.success ? parsed.data.minigameDraw : null;
}
/** Nothing drawn yet: the scene shows the cards and waits for the host (or the timer). */
export const drawPending = (presentation: unknown) => readMinigameDraw(presentation)?.pending === true;
/** The draw is still on screen (its shuffle and "Next up"): the game's Ready moment waits for it. */
export function drawShowing(presentation: unknown, now: Date) {
  const draw = readMinigameDraw(presentation);
  return Boolean(draw && (draw.pending || draw.at && now.getTime() < Date.parse(draw.at) + DRAW_SHOW_MS));
}
/** The presentation once drawn: the game picked at open, or the host's own pick. */
export function drawnPresentation(presentation: unknown, now: Date, index?: number): Record<string, unknown> {
  const current = readMinigameDraw(presentation)!;
  return { ...(presentation as Record<string, unknown>), minigameDraw: { index: index ?? current.index, at: now.toISOString(), ...(index === undefined ? {} : { chosen: true }) } };
}
/** The draw as the screens see it; null when the scene is no draw. */
export function drawView(stage: MinigameStage, presentation: unknown) {
  const draw = readMinigameDraw(presentation);
  if (!stage.draw || !draw) return null;
  const games = stage.draw.map(entry => entry.game).filter((game): game is MinigameKey => isMinigameKey(game));
  if (games.length !== stage.draw.length) return null;
  return { games, drawn: draw.pending ? null : { index: draw.index, at: draw.at ?? null,
    until: draw.at ? new Date(Date.parse(draw.at) + DRAW_SHOW_MS).toISOString() : null, ...(draw.chosen ? { chosen: true as const } : {}) } };
}
/** A run's one-scene draw as the screens see it, or null. */
export function minigameDrawView(definition: GameDefinition, run: { nodeKey: string; stageKey: string; presentation: unknown }) {
  const scene = locateStage(definition, run.nodeKey, run.stageKey)?.stage;
  return scene?.kind === 'minigame' ? drawView(scene, run.presentation) : null;
}
/** A route draw's cards: the minigame each option leads to (its first scene), null where that is not one minigame. */
export function routeGames(definition: GameDefinition, nodeKey: string, options: { key: string }[]): (MinigameKey | null)[] {
  return options.map(option => {
    const edge = routeEdge(definition, nodeKey, option.key);
    const first = edge ? definition.nodes.find(node => node.key === edge.to)?.stages[0] : undefined;
    return first?.kind === 'minigame' && !first.draw && isMinigameKey(first.game) ? first.game : null;
  });
}
