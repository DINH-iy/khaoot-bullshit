import { GEO_DEFAULT_SETTINGS, type GeoSettings } from '@party/contracts';
import { translate } from '../../i18n/texts.js';

/**
 * The picker's Maps group (page 46, boards 01 and 10): ten map games. They are all Where in the world? played another
 * way (modes.ts), so each is a preset: the game's key and the settings it starts from. The plain pin is the game's own
 * key; the others are `where-in-the-world:<preset>`, which the pickers turn into the game with these settings.
 */
export const MAP_PRESETS = ['street', 'flag', 'shape', 'compass', 'neighbours', 'hot-cold', 'paint', 'border', 'count'] as const;
export type MapPreset = typeof MAP_PRESETS[number];
export const MAP_GAME = 'where-in-the-world' as const;
export const mapPresetKey = (preset: MapPreset) => `${MAP_GAME}:${preset}`;
export const MAP_GROUP_KEYS: string[] = [MAP_GAME, ...MAP_PRESETS.map(mapPresetKey)];
export const mapPresetOf = (key: string): MapPreset | null => { const [game, preset] = key.split(':'); return game === MAP_GAME && MAP_PRESETS.includes(preset as MapPreset) ? preset as MapPreset : null; };

const NAME_KEYS: Record<MapPreset, ['presetStreet' | 'presetFlag' | 'presetShape' | 'presetCompass' | 'presetNeighbours' | 'presetHot' | 'presetPaint' | 'presetBorder' | 'presetCount', 'presetStreetD' | 'presetFlagD' | 'presetShapeD' | 'presetCompassD' | 'presetNeighboursD' | 'presetHotD' | 'presetPaintD' | 'presetBorderD' | 'presetCountD']> = {
  street: ['presetStreet', 'presetStreetD'], flag: ['presetFlag', 'presetFlagD'], shape: ['presetShape', 'presetShapeD'], compass: ['presetCompass', 'presetCompassD'],
  neighbours: ['presetNeighbours', 'presetNeighboursD'], 'hot-cold': ['presetHot', 'presetHotD'], paint: ['presetPaint', 'presetPaintD'], border: ['presetBorder', 'presetBorderD'], count: ['presetCount', 'presetCountD'],
};
export const mapPresetName = (preset: MapPreset) => translate('where-in-the-world', NAME_KEYS[preset][0]);
export const mapPresetHint = (preset: MapPreset) => translate('where-in-the-world', NAME_KEYS[preset][1]);

/** What a new Where in the world? scene starts from: one place, asked by its name. */
export const mapStartSettings = (): GeoSettings => ({ answer: { ...structuredClone(GEO_DEFAULT_SETTINGS.answer), name: 'Queenstown' }, clue: 'name' });
/** The settings a preset starts from: drawn live from the right pack, so every room gets its own places. */
export function mapPresetSettings(preset: MapPreset): GeoSettings {
  const base: GeoSettings = structuredClone(GEO_DEFAULT_SETTINGS);
  switch (preset) {
    case 'street': return { ...base, clue: 'street' };
    case 'flag': case 'shape': return { ...base, play: preset, clue: 'name', draw: { pack: 'countries', count: 5, live: true } };
    case 'neighbours': case 'border': return { ...base, play: preset, clue: 'name', draw: { pack: 'countries', count: 3, live: true } };
    case 'compass': return { ...base, play: 'compass', clue: 'name', answer: { kind: 'spot', at: { lat: 41.0082, lon: 28.9784 }, name: 'Istanbul' },
      start: { at: { lat: 52.3676, lon: 4.9041 }, name: 'Amsterdam' } };
    case 'hot-cold': return { ...base, play: 'hot-cold', clue: 'name', draw: { pack: 'capitals', count: 3, live: true } };
    case 'paint': return { ...base, play: 'paint', clue: 'name', draw: { pack: 'areas', count: 3, live: true } };
    case 'count': return { ...base, clue: 'name', count: { ask: 'people' }, draw: { pack: 'world-cities', count: 5, live: true } };
  }
}

/** Which of the ten a scene's settings are (the Change game dialog marks it Chosen). */
export function mapPresetFor(settings: Partial<GeoSettings> | undefined): string {
  const play = settings?.play;
  if (play && play !== 'pin') return mapPresetKey(play);
  if (settings?.count) return mapPresetKey('count');
  if (settings?.clue === 'street') return mapPresetKey('street');
  return MAP_GAME;
}

/** Each map game's icon in the pickers (board 01). */
export const MAP_PRESET_ICONS: Record<string, 'globe' | 'eye' | 'flag' | 'shapes' | 'compass' | 'layout-grid' | 'flame' | 'brush' | 'spline' | 'hash'> = {
  [MAP_GAME]: 'globe', [mapPresetKey('street')]: 'eye', [mapPresetKey('flag')]: 'flag', [mapPresetKey('shape')]: 'shapes', [mapPresetKey('compass')]: 'compass',
  [mapPresetKey('neighbours')]: 'layout-grid', [mapPresetKey('hot-cold')]: 'flame', [mapPresetKey('paint')]: 'brush', [mapPresetKey('border')]: 'spline', [mapPresetKey('count')]: 'hash',
};
