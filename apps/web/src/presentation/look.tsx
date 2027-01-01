import { createContext, useContext, useEffect, useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import { mapColourVars, mapColours } from './map-colours.js';
import { currentLanguage, useLanguage, type Language } from '../i18n/language.js';
import { asGameLanguage, type GameLanguage } from '../i18n/game-language.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { fontCssFamily, useThemeFonts } from './theme-fonts.js';
import { gameHowToPlay } from './game-names.js';
import { contrast, EASINGS, fillText, paperToneOf, resolveAnimation, resolveTheme, TEXT_DEFAULTS, ThemeSchema, type AnimationChoice, type CustomAnimation, type Moment, type TextKey, type TranslatedTexts, type Theme } from '@party/contracts';

export interface LookInput { texts?: Record<string, string>; translations?: TranslatedTexts | undefined; animations?: Record<string, unknown>; themes?: unknown[] }
export interface Look { text: (key: TextKey, values?: Record<string, string | number>) => string; animation: (moment: Moment) => CustomAnimation | null; theme: ReturnType<typeof resolveTheme>;
  /** The game's maker wrote this text (Look › Texts): a short standard line elsewhere (page 53) does not replace it. */
  own?: (key: TextKey) => boolean }
const defaultLook: Look = { text: (key, values) => fillText(standardText(key, currentLanguage()), values), animation: moment => resolveAnimation(undefined, moment), theme: resolveTheme() };
const LookContext = createContext<Look>(defaultLook);
export const useLook = () => useContext(LookContext);
/** The game's text for this key (or the default), with `{placeholders}` filled in. */
export const useText = () => useContext(LookContext).text;

const shine = (text: string) => contrast(text, '#ffffff') > contrast(text, '#000000') ? '#ffffff' : '#000000';
/**
 * A timer's colours when the look sets none: the time left in the style's accent (owner, 11 Dec 2026: the timer's
 * colour comes from the style), the face and the last seconds neutral, with enough contrast on a light or a dark slide.
 */
export function defaultTimerColors({ background, accent }: ReturnType<typeof resolveTheme>['colors']) {
  const onDark = { face: '#e3e4e7', time: '#c2c4c9', ending: '#dbbd94' };
  const onLight = { face: '#56595f', time: '#43474d', ending: '#805a35' };
  const neutral = contrast(onDark.time, background) >= contrast(onLight.time, background) ? onDark : onLight;
  return { ...neutral, time: accent };
}

/** CSS variables and classes for a resolved theme; the room styles read only these. */
export function themeStyle(theme: ReturnType<typeof resolveTheme>): CSSProperties {
  const colors = theme.colors; const vars: Record<string, string> = {
    '--r-bg1': colors.background, '--r-bg2': colors.background2, '--r-surface': colors.surface, '--r-text': colors.text, '--r-muted': colors.muted,
    '--r-accent': colors.accent, '--r-accent-ink': colors.accentText, '--r-ok': colors.success, '--r-bad': colors.danger, '--a-text': colors.answerText,
    // For gradient tiles and buttons: the shine goes towards white under dark text and towards black under light text, so text stays readable.
    '--a-shine': shine(colors.answerText), '--r-accent-shine': shine(colors.accentText),
    '--r-radius': `${theme.radius}px`, '--r-font': fontCssFamily(theme.font), '--r-heading-font': fontCssFamily(theme.headingFont), '--r-scale': String(theme.textScale), '--r-scale-base': String(theme.textScale),
  };
  // The look's text types (heading, body, small): their own font, size, colour and weight (presentation/scene-composition.css).
  for (const [type, style] of Object.entries(theme.textTypes ?? {})) {
    if (!style) continue;
    if (style.font) vars[`--type-${type}-font`] = fontCssFamily(style.font);
    if (style.scale) vars[`--type-${type}-scale`] = String(style.scale / 100);
    if (style.color) vars[`--type-${type}-color`] = style.color;
    if (style.bold !== undefined) vars[`--type-${type}-weight`] = style.bold ? '800' : '400';
  }
  const clock = defaultTimerColors(colors);
  vars['--r-clock-face'] = theme.timerColors.face ?? clock.face;
  vars['--r-clock-time'] = theme.timerColors.time ?? clock.time;
  vars['--r-clock-ending'] = theme.timerColors.ending ?? clock.ending;
  // The map's colours (page 47): from the style, or Look › Map's own.
  Object.assign(vars, mapColourVars(mapColours(theme)));
  colors.answers.forEach((color, index) => { vars[`--a${index + 1}`] = color; });
  for (let index = colors.answers.length; index < 8; index++) vars[`--a${index + 1}`] = colors.answers[index % colors.answers.length]!;
  return vars as CSSProperties;
}
export function useThemeStyle(theme: ReturnType<typeof resolveTheme>) {
  useThemeFonts(theme);
  return themeStyle(theme);
}
/** Small text's own font, size, colour and weight, each a class only when the look sets it (scene-composition.css: chips, labels, timers). */
const smallKind = (small: ReturnType<typeof resolveTheme>['textTypes']['small']) => !small ? '' : `${small.scale ? ' ks-small' : ''}${small.font ? ' kf-small' : ''}${small.color ? ' kc-small' : ''}${small.bold !== undefined ? ' kw-small' : ''}`;
/** A light style: black reads better on its background than white (How it works tints lighter there). */
const isLight = ({ background }: ReturnType<typeof resolveTheme>['colors']) => contrast(background, '#000000') > contrast(background, '#ffffff');
export const themeClass = (theme: ReturnType<typeof resolveTheme>) => `${isLight(theme.colors) ? 'is-light ' : ''}${paperToneOf(theme.colors) === 'light' ? 'is-paper-light ' : ''}bg-${theme.background} motion-${theme.backgroundMotion} tiles-${theme.tiles}${theme.uppercaseHeadings ? ' caps' : ''}${theme.gradients ? ' gradients' : ''} marks-${theme.markerShape} marks-${theme.markerPlace}${smallKind(theme.textTypes?.small)}`;

/**
 * A standard text (one the author did not change) in a language: the game's texts in every language, and the
 * minigames' “how to play” from the catalog. English is the source, and the fallback for anything missing.
 */
export function standardText(key: TextKey, language: Language | GameLanguage): string {
  if (language === 'en') return TEXT_DEFAULTS[key];
  if (key.startsWith('minigame.how.')) { const game = key.slice('minigame.how.'.length); return gameHowToPlay(game, language) || TEXT_DEFAULTS[key]; }
  return translate('game-texts', key as TextKeyOf<'game-texts'>, undefined, language);
}
/** The look in a language: texts the author changed stay as written; every other text is the standard one in that language. */
export function buildLook(look: LookInput | undefined, language: Language | GameLanguage = currentLanguage()): Look {
  const translated = asGameLanguage(language) ? look?.translations?.[asGameLanguage(language)!] : undefined;
  const texts = look?.texts ?? {}; const animations = (look?.animations ?? {}) as Record<string, AnimationChoice>;
  const themes = (look?.themes ?? []).map(theme => ThemeSchema.safeParse(theme)).filter(result => result.success).map(result => result.data as Theme);
  return { text: (key, values) => fillText(translated?.[key] ?? texts[key] ?? standardText(key, language), values), animation: moment => resolveAnimation(animations[moment], moment), theme: resolveTheme(...themes),
    own: key => translated?.[key] !== undefined || texts[key] !== undefined };
}
/** Builds the look once per change of its input; use with `LookContext.Provider`. */
export const useBuiltLook = (look: LookInput | undefined) => { const language = useLanguage(); return useMemo(() => buildLook(look, language), [look, language]); };
export { LookContext };

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Plays an animation on an element, or on its children one after another when it has a stagger. */
export function play(element: Element | null, animation: CustomAnimation | null, options: { staggerChildren?: boolean } = {}) {
  if (!element || !animation || typeof (element as HTMLElement).animate !== 'function') return;
  // Reduced motion: nothing moves, fades, spins or repeats.
  if (reducedMotion()) return;
  let last = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, blur: 0 };
  // A filter track only when a frame blurs: a filter animates off the compositor and repaints what it covers every frame.
  const blurs = animation.keyframes.some(frame => Boolean(frame.blur));
  const frames = animation.keyframes.map(frame => {
    last = { opacity: frame.opacity ?? last.opacity, x: frame.x ?? last.x, y: frame.y ?? last.y, scale: frame.scale ?? last.scale, rotate: frame.rotate ?? last.rotate, blur: frame.blur ?? last.blur };
    const moved = { offset: frame.at, opacity: last.opacity, transform: `translate(${last.x}px, ${last.y}px) scale(${last.scale}) rotate(${last.rotate}deg)` };
    return blurs ? { ...moved, filter: last.blur ? `blur(${last.blur}px)` : 'none' } : moved;
  });
  const timing = (index: number): KeyframeAnimationOptions => ({ duration: animation.durationMs, delay: (animation.delayMs ?? 0) + index * (animation.staggerMs ?? 0), easing: EASINGS[animation.easing], iterations: animation.repeat ?? 1, fill: 'backwards' });
  // Lists animate item by item: answers, tiles, scoreboard rows, players.
  const items = options.staggerChildren && animation.staggerMs ? [...element.querySelectorAll('.tile, .options-board > li, .choice, .order-list > li, .scoreboard > li, .answer-bars > li, .players li, .ballot-entry')] : [];
  const targets = items.length ? items : [element];
  targets.forEach((target, index) => { (target as HTMLElement).animate(frames, timing(index)); });
}
/** Plays the game's animation for a moment whenever `trigger` changes (and is truthy). */
export function useMoment(ref: RefObject<Element | null>, moment: Moment, trigger: unknown, options: { staggerChildren?: boolean } = {}, given?: Look) {
  const context = useLook(); const animation = (given ?? context).animation; const previous = useRef<unknown>(undefined);
  useEffect(() => {
    if (!trigger || trigger === previous.current) return;
    previous.current = trigger; play(ref.current, animation(moment), options);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
}
