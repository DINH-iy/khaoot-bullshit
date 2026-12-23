import { ARCADE_TERRITORY, isHeadToHeadKey, isMinigameKey } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { Language } from '../i18n/language.js';

// The minigames' and duel games' names and one-line descriptions as the editor shows them (group `editor-catalog`
// in i18n/texts.json). The catalog itself (contracts) stays English; players see the game's own texts (Look & feel → Texts → Minigames).
type Key = TextKeyOf<'editor-catalog'>;
/** A minigame's or duel game's name in the editor's language (unknown keys as they are). */
// Territory is a game of its own only in the arcade (in a hosted game it is a team mode): a name, no description.
export const gameName = (key: string) => isMinigameKey(key) || isHeadToHeadKey(key) || key === ARCADE_TERRITORY ? translate('editor-catalog', key as Key) : key;
export const gameDescription = (key: string) => isMinigameKey(key) || isHeadToHeadKey(key) ? translate('editor-catalog', `${key}.d` as Key) : '';
export const gameHowToPlay = (key: string, language?: Language) => isMinigameKey(key) || isHeadToHeadKey(key) ? translate('editor-catalog', `${key}.h` as Key, undefined, language) : '';
