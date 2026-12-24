import { geoNoBorders } from '../where-in-the-world/modes.js';
import type { GeoSettings } from '../where-in-the-world/geo.js';
import { MINIGAMES, type MinigameKey, type MinigameSettings } from './catalog.js';

/**
 * Easy, normal or hard: one choice that fills in the settings that make a game easier or harder. Nothing is stored about
 * the choice itself: it is read back from the settings, so each of them can still be changed on its own afterwards (the
 * game then has settings of its own, `null`). Normal is every game's standard. Games of pure luck, and games where people
 * only race each other (Reaction duel, Tap race…), have no difficulty.
 */
export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = typeof DIFFICULTIES[number];
/** The settings one difficulty sets, by their path ("map.see"); undefined: the setting is left out (its standard). */
export type DifficultyPatch = Record<string, unknown>;
type Levels = { normal: DifficultyPatch } & Partial<Record<Difficulty, DifficultyPatch>>;

/** The map games: how well known the places are (only when the room draws them), and what each game itself can hide. */
function geoLevels(settings: GeoSettings): Levels {
  const own = ((): { easy?: DifficultyPatch; hard: DifficultyPatch } => {
    switch (settings.play ?? 'pin') {
      case 'flag': return { hard: { 'map.see': 'coast', 'rules.near': 300 } };
      case 'shape': return { hard: { 'map.see': 'coast', 'rules.near': 300, 'rules.turn': true } };
      case 'neighbours': return { easy: { 'map.see': 'full' }, hard: { 'rules.wrongMs': 5000 } };
      case 'hot-cold': return { easy: { 'rules.within': 500 }, hard: { 'rules.within': 150, 'rules.showKm': false } };
      case 'paint': return { hard: { 'map.see': 'coast', 'rules.outside': 2 } };
      case 'border': return { hard: { 'map.see': 'coast' } };
      case 'compass': return { hard: { 'rules.compassOnly': true } };
      default: return { hard: { 'map.see': 'coast' } };
    }
  })();
  const live = settings.draw?.live === true;
  const all = [...Object.keys(own.easy ?? {}), ...Object.keys(own.hard), ...(live ? ['draw.level'] : [])];
  const level = (patch: DifficultyPatch): DifficultyPatch => Object.fromEntries(all.map(path => [path, patch[path]]));
  return { easy: level({ ...own.easy, 'draw.level': 'easy' }), normal: level({}), hard: level({ ...own.hard, 'draw.level': 'hard' }) };
}

function levelsOf(game: MinigameKey, settings: MinigameSettings): Levels | null {
  switch (game) {
    case 'clap-beat': return { easy: { pace: 'easy' }, normal: { pace: undefined }, hard: { pace: 'hard' } };
    case 'stop-clock': {
      // How much of the way to the target the clock can be seen, in half seconds.
      const { targetMs } = settings as MinigameSettings<'stop-clock'>;
      const seen = (share: number) => ({ visibleMs: Math.round(targetMs * share / 500) * 500 });
      return { easy: seen(0.6), normal: seen(0.3), hard: seen(0.1) };
    }
    case 'speed-run': return { normal: { maze: undefined, scrambled: undefined }, hard: { maze: true, scrambled: true } };
    case 'brick-rally': return { normal: { lives: undefined }, hard: { lives: 3 } };
    case 'count-the-dots': return { easy: { viewSeconds: 8, count: { mode: 'range', min: 10, max: 40 } }, normal: { viewSeconds: 5, count: undefined },
      hard: { viewSeconds: 3, count: { mode: 'range', min: 60, max: 200 } } };
    case 'hangman': return { easy: { lives: 10, hardWords: undefined }, normal: { lives: 7, hardWords: undefined }, hard: { lives: 6, hardWords: true } };
    case 'where-in-the-world': return geoLevels(settings as GeoSettings);
    default: return null;
  }
}

const at = (settings: unknown, path: string): unknown => path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], settings);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** A setting as it plays: one saved at its standard counts as left out. */
function played(game: MinigameKey, settings: MinigameSettings, path: string): unknown {
  const value = at(settings, path);
  if (path === 'draw.level' && value === 'medium') return undefined;
  if (path === 'map.see' && game === 'where-in-the-world') {
    const geo = settings as GeoSettings; const play = geo.play ?? 'pin';
    if (play === 'neighbours') return geoNoBorders(play, geo.map) ? undefined : 'full';
    if (value === 'full') return undefined;
  }
  return value === false && path !== 'rules.showKm' ? undefined : value;
}

/** The difficulties a game can be set to with these settings (empty: it has none). */
export function difficultiesOf(game: MinigameKey, settings: MinigameSettings): Difficulty[] {
  const levels = levelsOf(game, settings); if (!levels) return [];
  const found = DIFFICULTIES.filter(level => level === 'normal' || (levels[level] && Object.keys(levels.normal).some(path => !same(levels[level]![path], levels.normal[path]))));
  return found.length > 1 ? found : [];
}
/** Which difficulty these settings are, or null when some of them were set on their own. */
export function difficultyOf(game: MinigameKey, settings: MinigameSettings): Difficulty | null {
  const levels = levelsOf(game, settings); if (!levels) return null;
  return (['normal', 'easy', 'hard'] as const).find(level => levels[level] && Object.entries(levels[level]!).every(([path, value]) => same(played(game, settings, path), value))) ?? null;
}

function put(target: Record<string, unknown>, [key, ...rest]: string[], value: unknown): Record<string, unknown> {
  const next = { ...target }; const name = key!;
  if (rest.length) { const inner = put((next[name] ?? {}) as Record<string, unknown>, rest, value); if (Object.keys(inner).length) next[name] = inner; else delete next[name]; }
  else if (value === undefined) delete next[name]; else next[name] = value;
  return next;
}
/** The settings at a difficulty; everything it does not touch stays. A game without that difficulty keeps its settings. */
export function withDifficulty<S extends MinigameSettings>(game: MinigameKey, settings: S, level: Difficulty): S {
  const patch = levelsOf(game, settings)?.[level];
  return patch ? Object.entries(patch).reduce<Record<string, unknown>>((next, [path, value]) => put(next, path.split('.'), value), settings as Record<string, unknown>) as S : settings;
}
/**
 * The same for a choice that only holds what differs from the standard (the arcade's Game settings): `chosen` is that
 * choice, `settings` what it plays with. A value that is the game's standard is left out.
 */
export function chosenWithDifficulty(game: MinigameKey, chosen: Record<string, unknown>, settings: MinigameSettings, level: Difficulty): Record<string, unknown> {
  const patch = levelsOf(game, settings)?.[level]; if (!patch) return chosen;
  return Object.entries(patch).reduce((next, [path, value]) => put(next, path.split('.'), same(value, at(MINIGAMES[game].defaults, path)) ? undefined : value), chosen);
}
