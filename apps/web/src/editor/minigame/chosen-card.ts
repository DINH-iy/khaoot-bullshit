import { isMinigameKey, type GeoSettings } from '@party/contracts';
import { MAP_GAME, mapPresetFor } from '../controls/map-presets.js';
import type { Stage } from '../model.js';

/** The card a scene stands for on the wall: its minigame, or the way its map is played. */
export function chosenCard(stage: Stage): string | undefined {
  const game = String(stage['game'] ?? ''); if (!isMinigameKey(game)) return undefined;
  return game === MAP_GAME ? mapPresetFor(stage['settings'] as Partial<GeoSettings> | undefined) : game;
}
