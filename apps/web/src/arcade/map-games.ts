import type { ArcadeGeoPlay } from '@party/contracts';
import { MAP_GAME, MAP_PRESET_ICONS, mapPresetKey, mapPresetName } from '../editor/controls/map-presets.js';
import { gameName } from '../presentation/game-names.js';

// The arcade's map games (page 49): Where in the world? played nine ways, each a tile of its own in Choose a game
// and Play alone. The server draws the places; a tile only says how the game is played.

// Each way's own colours on its tile (board 49/01).
const MAP_COLOURS: Record<ArcadeGeoPlay, [glow: string, dark: string]> = {
  pin: ['#0ea5e9', '#1e1b4b'], flag: ['#f59e0b', '#7c2d12'], shape: ['#ec4899', '#581c87'], compass: ['#14b8a6', '#134e4a'],
  neighbours: ['#22c55e', '#14532d'], 'hot-cold': ['#ef4444', '#1e3a8a'], paint: ['#a855f7', '#4c1d95'], border: ['#f97316', '#4a1d6e'], count: ['#3b82f6', '#1e3a8a'],
};
/** The cover of one way of playing: its icon on its colours. */
export const mapCover = (play: ArcadeGeoPlay) => ({ icon: MAP_PRESET_ICONS[play === 'pin' ? MAP_GAME : mapPresetKey(play)] ?? 'globe' as const, glow: MAP_COLOURS[play][0], dark: MAP_COLOURS[play][1] });
export const mapName = (play: ArcadeGeoPlay) => play === 'pin' ? gameName(MAP_GAME) : mapPresetName(play);
/** The settings a map game starts from: only how it is played (the server fills in the rest). */
export const mapStart = (play: ArcadeGeoPlay): Record<string, never> => (play === 'pin' ? {} : play === 'count' ? { count: { ask: 'people' } } : { play }) as Record<string, never>;
export { MAP_GAME };
