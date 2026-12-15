import type { SceneScreen, SceneScreenLook, SceneScreens } from '@party/contracts';
import type { Stage } from '../model.js';

/**
 * A scene's three screens in the editor (owner, 14 Dec 2026): play is the scene itself; the intro and the results can
 * have their own look (SceneScreensSchema). While one of them is shown, the canvas and the panel edit a view of the scene
 * whose text boxes, pictures and background are that screen's; everything else (the question, its answers) stays the
 * scene's own and is edited as always.
 */
export type ScreenChoice = 'play' | SceneScreen;

export const screensOf = (stage: Stage | undefined): SceneScreens => (stage?.['screens'] ?? {}) as SceneScreens;
export const screenLook = (stage: Stage | undefined, screen: ScreenChoice): SceneScreenLook | undefined => screen === 'play' ? undefined : screensOf(stage)[screen];

/** Scenes that open with an intro: an explanation before the round, or a minigame's Ready moment. */
export const hasIntro = (stage: Stage | undefined) => Boolean(stage && (stage['explain'] || stage.kind === 'minigame'));
/** Scenes that show results after play (not a slide, a scoreboard or a team pick). */
export const hasResults = (stage: Stage | undefined) => Boolean(stage && !['info', 'scoreboard', 'teams'].includes(stage.kind));

/** The scene as the canvas shows it on one of its screens. */
export function screenView(stage: Stage, screen: ScreenChoice): Stage {
  const look = screenLook(stage, screen);
  if (!look) return stage;
  const presentation = (stage['presentation'] ?? {}) as { theme?: Record<string, unknown> };
  const background = backgroundTheme(look);
  return { ...stage, textBoxes: look.textBoxes ?? [], slideImages: look.slideImages ?? [],
    ...(background ? { presentation: { ...presentation, theme: { ...presentation.theme, ...background, colors: { ...(presentation.theme?.['colors'] as object | undefined), ...background.colors } } } } : {}) };
}

/** The screen's background as a theme layer (the room puts it over the game's and the scene's look). */
export function backgroundTheme(look: SceneScreenLook) {
  if (!look.background && !look.backgroundMotion && !look.colors) return undefined;
  return { ...(look.background ? { background: look.background } : {}), ...(look.backgroundMotion ? { backgroundMotion: look.backgroundMotion } : {}), colors: { ...look.colors } };
}

/**
 * The scene after an edit made on one of its screens: the edited text boxes and pictures go to that screen (a text box
 * without a place gets one, since a screen's boxes sit over it), the rest of the edit to the scene.
 */
export function screenWrite(original: Stage, edited: Stage, screen: ScreenChoice): Stage {
  const look = screenLook(original, screen);
  if (screen === 'play' || !look) return edited;
  const boxes = (edited['textBoxes'] ?? []) as NonNullable<SceneScreenLook['textBoxes']>;
  const placed = boxes.map((box, index) => box.placement ? box : { ...box, placement: { x: 50, y: Math.min(90, 22 + index * 14), width: 60 } });
  const images = (edited['slideImages'] ?? []) as NonNullable<SceneScreenLook['slideImages']>;
  const nextLook: SceneScreenLook = { ...look, ...(placed.length ? { textBoxes: placed } : { textBoxes: undefined }), ...(images.length ? { slideImages: images } : { slideImages: undefined }) };
  const { textBoxes: _boxes, slideImages: _images, presentation: _presentation, ...rest } = edited;
  return withScreen({ ...rest, ...pick(original, ['textBoxes', 'slideImages', 'presentation']) } as Stage, screen, tidyLook(nextLook));
}

/** Gives a screen its own look (`look`), or takes it away (undefined): it is then the same as play again. */
export function withScreen(stage: Stage, screen: SceneScreen, look: SceneScreenLook | undefined): Stage {
  const screens: SceneScreens = { ...screensOf(stage) };
  if (look) screens[screen] = look; else delete screens[screen];
  const { screens: _screens, ...rest } = stage;
  return Object.keys(screens).length ? { ...rest, screens } : rest as Stage;
}

function tidyLook(look: SceneScreenLook): SceneScreenLook {
  return Object.fromEntries(Object.entries(look).filter(([, value]) => value !== undefined)) as SceneScreenLook;
}

function pick(stage: Stage, keys: string[]) {
  return Object.fromEntries(keys.filter(key => stage[key] !== undefined).map(key => [key, stage[key]]));
}
