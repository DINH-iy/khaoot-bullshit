import { MINIGAME_KEYS, type MinigameKey } from '@party/contracts';
import { gameDescription, gameName } from '../../presentation/game-names.js';
import { translate } from '../../i18n/texts.js';
import { howItWorks, type HowItWorks } from '../../minigames/shared/frame/how-steps.js';
import type { IconName } from '../controls/icons.js';
import { MAP_GAME, mapPresetHint, mapPresetName, mapPresetOf, mapPresetSettings } from '../controls/map-presets.js';
import { MINIGAME_GROUPS } from '../controls/minigame-groups.js';

// What the wall of minigames shows (canvas page 67): a card per minigame and per way to play the map, in their groups.

/** `key`: a minigame's own, or `where-in-the-world:<preset>` (controls/map-presets.ts). */
export interface WallCard { key: string; name: string; hint: string; how: HowItWorks }
export interface WallGroup { key: string; name: string; icon: IconName; cards: WallCard[] }
const ICONS: Record<string, IconName> = { speed: 'bolt', precision: 'target', skill: 'brush', luck: 'dice', words: 'word', drinking: 'cup', maps: 'globe', other: 'game' };

export function wallCard(key: string): WallCard {
  const preset = mapPresetOf(key); const game = (preset ? MAP_GAME : key) as MinigameKey;
  return { key, name: preset ? mapPresetName(preset) : game === MAP_GAME ? translate('where-in-the-world', 'presetPin') : gameName(game),
    hint: preset ? mapPresetHint(preset) : gameDescription(game), how: howItWorks(game, preset ? mapPresetSettings(preset) as Record<string, unknown> : undefined) };
}

/** Every minigame in its group; one in no group comes last, so a new minigame is never missing. */
export function wallGroups(): WallGroup[] {
  const grouped = new Set(MINIGAME_GROUPS.flatMap(group => group.games as string[]));
  const rest = MINIGAME_KEYS.filter(key => !grouped.has(key));
  return [...MINIGAME_GROUPS.map(group => ({ key: group.key, name: group.name, games: group.games as string[] })), ...(rest.length ? [{ key: 'other', name: translate('editor-controls', 'other'), games: rest as string[] }] : [])]
    .map(group => ({ key: group.key, name: group.name, icon: ICONS[group.key] ?? 'game', cards: group.games.map(wallCard) }));
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
/** The groups with only the cards whose name or description has every word typed. */
export function foundCards(groups: readonly WallGroup[], query: string): WallGroup[] {
  const words = plain(query).split(/\s+/).filter(Boolean); if (!words.length) return [...groups];
  return groups.map(group => ({ ...group, cards: group.cards.filter(card => { const text = plain(`${card.name} ${card.hint}`); return words.every(word => text.includes(word)); }) })).filter(group => group.cards.length);
}
