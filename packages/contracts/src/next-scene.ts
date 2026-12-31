import { z } from 'zod';
import { GameKeySchema } from './game-key.js';

/**
 * To the next scene (canvas page 66): the animation between two scenes on the shared screen. A game chooses in Look ›
 * Animations (`presentation.nextScene`, optional: a game without it keeps today's `sceneEnter`); the server picks which
 * one plays, its variation and the players in it, so every screen shows the same (apps/server/src/game/next-scene).
 */
export const NEXT_SCENES = ['walk', 'page', 'film', 'soft', 'closeup', 'lift', 'dive', 'slam', 'stripes', 'shapes', 'paint', 'bus'] as const;
export const NextSceneKeySchema = z.enum(NEXT_SCENES);
export type NextSceneKey = z.infer<typeof NextSceneKeySchema>;

/** How long one takes, in milliseconds; the bus takes twice that. */
export const NEXT_SCENE_MS = { slow: 1400, normal: 900, fast: 600 } as const;
export const NEXT_SCENE_SPEEDS = ['slow', 'normal', 'fast'] as const;
export type NextSceneSpeed = typeof NEXT_SCENE_SPEEDS[number];
export const nextSceneMs = (key: NextSceneKey, speed: NextSceneSpeed = 'normal') => NEXT_SCENE_MS[speed] * (key === 'bus' ? 2 : 1);
/** The longest a screen waits for the next scene's pictures and letters; not there by then: Soft. */
export const NEXT_SCENE_WAIT_MS = 1000;

/**
 * Time for the news of the animation to reach every screen: the scene's clock starts this much after it. The shared screen
 * hears of it after the command, the server's next look at its notices (up to 250 ms), the screen's own 150 ms wait and a
 * sync; with less than that the animation is hurried, or not there at all.
 */
export const NEXT_SCENE_SLACK_MS = 800;

/** The big ones: what *Surprise me* takes for a new round. */
export const BIG_NEXT_SCENES = ['stripes', 'shapes', 'paint', 'bus'] as const satisfies readonly NextSceneKey[];
/**
 * What fits what: three for every kind of scene that comes next. `first`: from the lobby; `end`: to the awards;
 * `other`: a kind of scene without a row of its own.
 */
export const NEXT_SCENE_FITS = {
  quiz: ['shapes', 'lift', 'stripes'], minigame: ['bus', 'slam', 'walk'], drawing: ['paint', 'page', 'dive'], music: ['stripes', 'closeup', 'dive'], photos: ['film', 'closeup', 'page'],
  map: ['walk', 'bus', 'dive'], writing: ['page', 'slam', 'lift'], duel: ['slam', 'closeup', 'lift'], number: ['lift', 'shapes', 'dive'], order: ['film', 'stripes', 'lift'],
  poll: ['stripes', 'shapes', 'walk'], vote: ['closeup', 'film', 'page'], challenge: ['slam', 'bus', 'dive'], whowrote: ['closeup', 'page', 'lift'], aboutplayer: ['closeup', 'dive', 'walk'],
  mostlikely: ['walk', 'closeup', 'shapes'], together: ['paint', 'walk', 'page'], route: ['walk', 'bus', 'lift'], teams: ['bus', 'stripes', 'walk'], scoreboard: ['slam', 'lift', 'stripes'],
  answers: ['page', 'film', 'soft'], info: ['soft', 'page', 'film'], round: ['stripes', 'shapes', 'bus'], first: ['bus', 'lift', 'walk'], end: ['lift', 'shapes', 'closeup'], other: ['walk', 'page', 'lift'],
} as const satisfies Record<string, readonly NextSceneKey[]>;
export type NextSceneFit = keyof typeof NEXT_SCENE_FITS;
export const NextSceneFitSchema = z.enum(Object.keys(NEXT_SCENE_FITS) as [NextSceneFit, ...NextSceneFit[]]);

const Use = z.enum(['surprise', ...NEXT_SCENES]);
/**
 * The choice of a game, or of one scene that differs (it counts when that scene comes on). `from`: the ones Surprise me
 * may take (left out: all twelve). `fits: false`: any of those, not only what fits the next scene. `speed` left out:
 * normal. `newRound`: before a round without a graphic of its own (left out: Surprise me, the big ones).
 */
export const NextSceneChoiceSchema = z.object({
  use: Use,
  from: z.array(NextSceneKeySchema).min(1).max(NEXT_SCENES.length).refine(list => new Set(list).size === list.length, 'Each animation once').optional(),
  fits: z.literal(false).optional(), speed: z.enum(NEXT_SCENE_SPEEDS).optional(), newRound: Use.optional(),
}).strict();
export type NextSceneChoice = z.infer<typeof NextSceneChoiceSchema>;
/** What a new game starts with. */
export const newGameNextScene = (): NextSceneChoice => ({ use: 'surprise' });

/** Answer colours a variation may take (`--a1` to `--a6`). */
export const NEXT_SCENE_COLORS = 6;
/** The ones a colour fills the screen in; `color` is new for each of them until this many others have been. */
export const COLORED_NEXT_SCENES = ['closeup', 'stripes', 'shapes', 'paint', 'bus'] as const satisfies readonly NextSceneKey[];
export const NEXT_SCENE_FRESH_COLORS = 3;
export const NEXT_SCENE_PLAYERS = { row: 12, most: 36, bus: 8 } as const;
/**
 * The animation as every screen plays it. `at` and `until` (server clock): it plays only on a screen that saw the scene
 * before and only between them; the scene's own clock starts at `until` at the earliest. `skipped`: the host's Skip.
 * `color` 0: the style's accent, else an answer colour (Stripes and Shapes: how far their colours have moved on); `flip`: the other side, or from above. `focusId`: whom the
 * close-up closes on. `fit` says what kind of scene comes, for its picture; `number`: the scene's place in the game.
 */
export const NextSceneViewSchema = z.object({
  key: NextSceneKeySchema, ms: z.number().int().min(100).max(10_000), at: z.string().datetime(), until: z.string().datetime(),
  color: z.number().int().min(0).max(NEXT_SCENE_COLORS), flip: z.boolean(), playerIds: z.array(z.uuid()).max(NEXT_SCENE_PLAYERS.most), focusId: z.uuid().optional(),
  fit: NextSceneFitSchema, game: z.string().max(64).optional(), number: z.number().int().min(1).optional(), skipped: z.literal(true).optional(),
}).strict();
export type NextSceneView = z.infer<typeof NextSceneViewSchema>;

/**
 * Host only (`nodeKey`: the coming scene; null: the awards), once a round's result is on and the next scene is certain: which animation comes with Next. `another`:
 * there is a different one that fits.
 */
export const NextUpSchema = z.object({ nodeKey: GameKeySchema.nullable(), key: NextSceneKeySchema, color: z.number().int().min(0).max(NEXT_SCENE_COLORS), flip: z.boolean(), fit: NextSceneFitSchema, another: z.boolean() }).strict();
export type NextUp = z.infer<typeof NextUpSchema>;
