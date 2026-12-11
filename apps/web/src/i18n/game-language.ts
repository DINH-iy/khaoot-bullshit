import { GAME_LANGUAGES } from '@party/contracts';
import { LANGUAGES } from './language.js';

/**
 * The languages a game's own texts can be translated into (contracts GAME_LANGUAGES), apart from the app's own
 * languages (texts.json): the app can speak a language games have no translations in, and then players and the
 * editor see the game's original texts.
 */
export type GameLanguage = (typeof GAME_LANGUAGES)[number];
export const isGameLanguage = (value: unknown): value is GameLanguage => typeof value === 'string' && (GAME_LANGUAGES as readonly string[]).includes(value);
/** The app's language as a game language, or undefined when games cannot be translated into it. */
export const asGameLanguage = (language: string): GameLanguage | undefined => isGameLanguage(language) ? language : undefined;

const nameOf = (code: string) => { try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code; } catch { return code; } };
/** Each game language in its own words: the app's name for it, else the browser's. */
export const GAME_LANGUAGE_NAMES = Object.fromEntries(GAME_LANGUAGES.map(code => [code, (LANGUAGES as Record<string, string>)[code] ?? nameOf(code)])) as Record<GameLanguage, string>;
