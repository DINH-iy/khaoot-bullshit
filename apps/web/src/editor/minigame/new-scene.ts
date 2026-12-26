import { mapPresetOf, MAP_GAME } from '../controls/map-presets.js';

// A minigame just chosen on the wall for a new scene: its set-up window opens as soon as the scene is there.
let added: { game: string; at: number } | null = null;
export const newMinigame = (key: string) => { added = { game: mapPresetOf(key) ? MAP_GAME : key, at: Date.now() }; };
/** Whether this scene is the one just added; only once, and only shortly after. */
export function takeNewMinigame(game: string): boolean {
  const found = added !== null && added.game === game && Date.now() - added.at < 4000; if (found) added = null; return found;
}
