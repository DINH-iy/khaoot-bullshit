import type { ArcadeGeoPlay } from '@party/contracts';
import { MAP_GAME, MAP_PRESET_ICONS, mapPresetKey, mapPresetName } from '../editor/controls/map-presets.js';
import { gameName } from '../presentation/game-names.js';

// The arcade's map games (page 49): Where in the world? played eight ways, each a tile of its own in Choose a game
// and Play alone. The server draws the places; a tile only says how the game is played.

export const mapIcon = (play: ArcadeGeoPlay) => MAP_PRESET_ICONS[play === 'pin' ? MAP_GAME : mapPresetKey(play)];
export const mapName = (play: ArcadeGeoPlay) => play === 'pin' ? gameName(MAP_GAME) : mapPresetName(play);
/** The settings a map game starts from: only how it is played (the server fills in the rest). */
export const mapStart = (play: ArcadeGeoPlay): Record<string, never> => (play === 'pin' ? {} : play === 'count' ? { count: { ask: 'people' } } : { play }) as Record<string, never>;
export { MAP_GAME };
