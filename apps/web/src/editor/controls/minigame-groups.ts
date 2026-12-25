import type { MinigameKey } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { MAP_GROUP_KEYS } from './map-presets.js';

const t = (key: TextKeyOf<'editor-fields'>) => translate('editor-fields', key);

/** The minigame picker's tabs: what kind of game it is. Maps holds the ten map games (map-presets.ts: one game, nine presets). */
export const MINIGAME_GROUPS: { key: string; name: string; games: (MinigameKey | string)[] }[] = [
  { key: 'speed', get name() { return t('gSpeed'); }, games: ['reaction', 'tap-race', 'clap-beat', 'speed-run', 'brick-rally', 'stop-clock'] },
  { key: 'precision', get name() { return t('gPrecision'); }, games: ['cut-the-line', 'match-the-angle', 'count-the-dots'] },
  { key: 'skill', get name() { return t('gDrawing'); }, games: ['perfect-circle', 'draw-the-graph', 'relay-drawing', 'draw-together'] },
  { key: 'luck', get name() { return t('gLuck'); }, games: ['lucky-doors', 'majority', 'heads-or-tails', 'red-or-black-roulette'] },
  { key: 'words', get name() { return t('gWords'); }, games: ['hangman', 'undercover'] },
  { key: 'drinking', get name() { return t('gDrinking'); }, games: ['bus'] },
  { key: 'maps', get name() { return translate('where-in-the-world', 'groupMaps'); }, games: MAP_GROUP_KEYS },
];
