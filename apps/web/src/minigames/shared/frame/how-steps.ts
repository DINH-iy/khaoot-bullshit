import { GEO_RULES, HEAD_TO_HEAD_DEFAULTS, HEAD_TO_HEAD_KEYS, MINIGAME_KEYS, geoRule, type ArcadeGame, type GeoSettings } from '@party/contracts';
import { hasText, translate } from '../../../i18n/texts.js';
import { MAP_PRESETS, mapPresetFor, mapPresetName, mapPresetOf, type MapPreset } from '../../../editor/controls/map-presets.js';
import { gameName } from '../../../presentation/game-names.js';

/**
 * How a game works, short enough to read across a room (pages 53 and 58): one line for the poster and three steps, each
 * with its own moving picture (how-it-works/pictures/<key>-<n>.svg). One entry per game, duel game and Territory, and one
 * per way to play Where in the world? (`where-in-the-world.flag`), so a map game without a pin never says “Drop your pin”.
 */
export type HowKey = ArcadeGame | `where-in-the-world.${MapPreset}`;
/** `picture`: 1, 2 or 3, the drawing that belongs to the words. */
export type HowStep = { picture: 1 | 2 | 3; text: string };
export type HowItWorks = { key: HowKey; name: string; line: string; steps: HowStep[]; /** The step whose picture is on the poster. */ poster: 1 | 2 | 3; tint: HowTint };

/** The step whose picture stands for the whole game, on its poster. */
const POSTER: Record<HowKey, 1 | 2 | 3> = {
  reaction: 2, 'clap-beat': 1, 'tap-race': 2, 'speed-run': 3, 'brick-rally': 2, 'stop-clock': 2, 'lucky-doors': 2, 'perfect-circle': 1, 'cut-the-line': 2, 'match-the-angle': 2,
  'count-the-dots': 1, 'draw-the-graph': 2, 'heads-or-tails': 1, 'red-or-black-roulette': 2, 'relay-drawing': 2, 'draw-together': 2, bus: 2, majority: 1, hangman: 2, undercover: 2,
  'where-in-the-world': 2, 'where-in-the-world.street': 1, 'where-in-the-world.flag': 1, 'where-in-the-world.shape': 1, 'where-in-the-world.compass': 2, 'where-in-the-world.neighbours': 2,
  'where-in-the-world.hot-cold': 2, 'where-in-the-world.paint': 2, 'where-in-the-world.border': 2, 'where-in-the-world.count': 2,
  territory: 2, rps: 2, tictactoe: 2, chess: 1, 'creature-duel': 2, 'eight-ball': 2, 'country-duel': 1,
};
/** Which of the style's own answer colours (--a1 to --a6) a game has, as a glow and a tint behind its pictures: the style decides the look, this keeps games apart. */
export type HowTint = 1 | 2 | 3 | 4 | 5 | 6;
const TINT: Record<HowKey, HowTint> = {
  reaction: 6, 'clap-beat': 1, 'tap-race': 5, 'speed-run': 4, 'brick-rally': 1, 'stop-clock': 2, 'lucky-doors': 6, 'perfect-circle': 4, 'cut-the-line': 1,
  'match-the-angle': 5, 'count-the-dots': 2, 'draw-the-graph': 4, 'heads-or-tails': 3, 'red-or-black-roulette': 1, 'relay-drawing': 5, 'draw-together': 5, bus: 6, majority: 2, hangman: 5,
  undercover: 5, 'where-in-the-world': 2, 'where-in-the-world.street': 2, 'where-in-the-world.flag': 3, 'where-in-the-world.shape': 1, 'where-in-the-world.compass': 4, 'where-in-the-world.neighbours': 4, 'where-in-the-world.hot-cold': 6, 'where-in-the-world.paint': 5,
  'where-in-the-world.border': 6, 'where-in-the-world.count': 2, territory: 1, rps: 1, tictactoe: 2, chess: 3, 'creature-duel': 4, 'eight-ball': 4, 'country-duel': 3,
};
export const HOW_KEYS: readonly HowKey[] = [...MINIGAME_KEYS, ...MAP_PRESETS.map(preset => `where-in-the-world.${preset}` as const), 'territory', ...HEAD_TO_HEAD_KEYS];

type Settings = Record<string, unknown> | undefined;
/** Which entry a game with these settings has: the game's own, or the way its map is played. */
export function howKey(game: ArcadeGame, settings: Settings): HowKey {
  const preset = game === 'where-in-the-world' ? mapPresetOf(mapPresetFor(settings as Partial<GeoSettings> | undefined)) : null;
  return preset ? `where-in-the-world.${preset}` : game;
}

/** The numbers a setting puts in the words. */
function values(game: ArcadeGame, settings: Settings) {
  const target = typeof settings?.['targetMs'] === 'number' ? (settings['targetMs'] / 1000).toFixed(2) : '10.00';
  const first = settings?.['firstTo'] ?? (game === 'rps' || game === 'country-duel' ? HEAD_TO_HEAD_DEFAULTS[game].firstTo : 1);
  return { target, count: Number(first) };
}

/** A step that the scene's rules make untrue is left out: a neighbour that scores nothing, a wrong tap that is free. */
function leftOut(key: HowKey, picture: number, settings: Settings): boolean {
  // Territory where every team gets a turn: no round to win first.
  if (key === 'territory') return picture === 1 && settings?.['who'] === 'turns';
  const rules = (settings as Partial<GeoSettings> | undefined)?.rules;
  const rule: keyof typeof GEO_RULES | null = picture !== 3 ? null : key === 'where-in-the-world.flag' || key === 'where-in-the-world.shape' ? 'near' : key === 'where-in-the-world.neighbours' ? 'wrongMs' : null;
  return rule !== null && geoRule(rules, rule) === 0;
}

/** The steps of a game, with its settings in them. `alone`: no shared screen, so a phone never says to look at one. */
export function howSteps(game: ArcadeGame, settings: Settings, alone = false): HowStep[] {
  const key = howKey(game, settings); const fill = values(game, settings);
  return ([1, 2, 3] as const).filter(picture => !leftOut(key, picture, settings)).map(picture => {
    const own = `step.${key}.phone`;
    const text = alone && picture === 1 && hasText('minigame-kit', own) ? own : `step.${key}.${picture}`;
    return { picture, text: translate('minigame-kit', text as Parameters<typeof translate<'minigame-kit'>>[1], fill) };
  });
}

/** Everything the big screen and the phone show of a game: its name, line, steps, and which picture and colour are its own. */
export function howItWorks(game: ArcadeGame, settings?: Settings, alone = false): HowItWorks {
  const key = howKey(game, settings); const preset = key.startsWith('where-in-the-world.') ? key.slice('where-in-the-world.'.length) as MapPreset : null;
  return { key, name: preset ? mapPresetName(preset) : gameName(game), line: translate('minigame-kit', `line.${key}` as Parameters<typeof translate<'minigame-kit'>>[1], values(game, settings)),
    steps: howSteps(game, settings, alone), poster: POSTER[key], tint: TINT[key] };
}
