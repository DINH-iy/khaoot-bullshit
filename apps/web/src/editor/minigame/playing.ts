import { ANGLE_TARGETS, chooseCutTarget, CLAP_END_MS, countryInfo, createDotPattern, DEFAULT_TEAM_NAMES, defaultTeamColor, geoRounds, geoScaleOf, HANGMAN_ALPHABET, hangmanPattern, hangmanView, hangmanWordsFor, isMapGameName, mazeCourse, MINIGAMES, minigameScoring, parseMinigameSettings, SAMPLE_GRAPH, SceneMediaSchema, sceneMediaUrl, SPEED_RUN_COURSE, SPEED_RUN_START, raceOptions,
  type GeoRound, type GeoSettings, type MinigameKey, type MinigameSettings, type PlacePackKey, type RoomSnapshot } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { stillOf } from '../../minigames/where-in-the-world/editor-places.js';
import { KEYS, sample } from '../../results/samples/minigames.js';
import { playsInTeams, type Definition, type Stage } from '../model.js';

// A made-up round of the scene that is being set up, while everybody plays (canvas page 67): this scene's own settings,
// places, words and picture with the sample players, as the server would send it to a screen or a phone. It says as little
// as the server does: which place, word or line it is, is only what the game shows there while it is played.

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
type Patch = Record<string, unknown>;
/** The same numbers every time, so a changed setting is the only thing that changes on the screens. */
const steady = (seed: number) => { let at = seed; return (max: number) => { at = (at * 9301 + 49297) % 233280; return Math.floor(at / 233280 * max); }; };

/** A well-known place per pack, for a scene whose places are only drawn in the room. */
const PLACES: Record<PlacePackKey, { name: string; names?: { en: string; nl?: string; de?: string; ro?: string }; code: string; at: { lat: number; lon: number } }> = {
  'world-cities': { name: 'Lisbon', names: { en: 'Lisbon', nl: 'Lissabon', de: 'Lissabon', ro: 'Lisabona' }, code: 'PRT', at: { lat: 38.72, lon: -9.14 } },
  capitals: { name: 'Rome', names: { en: 'Rome', nl: 'Rome', de: 'Rom', ro: 'Roma' }, code: 'ITA', at: { lat: 41.9, lon: 12.5 } },
  landmarks: { name: 'Eiffel Tower', names: { en: 'Eiffel Tower', nl: 'Eiffeltoren', de: 'Eiffelturm', ro: 'Turnul Eiffel' }, code: 'FRA', at: { lat: 48.86, lon: 2.29 } },
  islands: { name: 'Iceland', names: { en: 'Iceland', nl: 'IJsland', de: 'Island', ro: 'Islanda' }, code: 'ISL', at: { lat: 65, lon: -18.6 } },
  netherlands: { name: 'Utrecht', code: 'NLD', at: { lat: 52.09, lon: 5.12 } }, mountains: { name: 'Kilimanjaro', code: 'TZA', at: { lat: -3.07, lon: 37.35 } },
  countries: { name: 'Germany', code: 'DEU', at: { lat: 51.1, lon: 10.4 } }, stadiums: { name: 'Camp Nou', code: 'ESP', at: { lat: 41.38, lon: 2.12 } },
  areas: { name: 'Sahara', code: 'DZA', at: { lat: 23.4, lon: 9 } },
};
const GERMANY = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5 3" width="500" height="300"><path d="M0 0h5v1H0z"/><path fill="#D00" d="M0 1h5v1H0z"/><path fill="#FFCE00" d="M0 2h5v1H0z"/></svg>')}`;
/** A country's flag for the author, by its code (a room only ever gets a flag by its run). */
const flag = (code: string) => code === 'DEU' ? GERMANY : `/api/host/geo/flags/${code}`;

/** The scene's first place, or an example from its pack. */
export function samplePlace(settings: GeoSettings): { round: GeoRound | null; code: string; name: string; names?: Patch | undefined } {
  const round = settings.draw?.live ? null : geoRounds(settings)[0] ?? null;
  if (round) return { round, code: round.country ?? '', name: round.answer.name ?? '', ...(round.answer.names ? { names: round.answer.names } : {}) };
  const place = PLACES[settings.draw?.pack ?? 'world-cities']; const names = settings.draw?.pack === 'countries' ? countryInfo(place.code)?.names : place.names;
  return { round: null, code: place.code, name: place.name, ...(names ? { names } : {}) };
}

/** What a screen gets of a map round (the server's playView and views): the flag, the two countries, the number asked. */
function mapPart(settings: GeoSettings, prompt: string, picture: boolean): { minigame: Patch; stage: Patch } {
  const place = samplePlace(settings); const play = settings.play ?? 'pin'; const code = place.code || 'DEU'; const minigame: Patch = {}; const stage: Patch = {};
  const still = settings.clue !== 'name' && settings.clue !== 'text' && play === 'pin' && place.round ? stillOf(place.round) : null;
  // Nothing to go on: the place is asked by its name (the server's clueName).
  const bare = play === 'pin' && settings.clue !== 'street' && !still && !picture && isMapGameName(prompt);
  const named = bare || (settings.clue === 'name' && geoRounds(settings).length > 1) || play === 'paint' || play === 'compass' || Boolean(settings.count && settings.draw?.live);
  if (named && place.name) minigame['geoClue'] = { name: place.name, ...(place.names ? { names: place.names } : {}) };
  if (play === 'flag' || play === 'neighbours') minigame['geoFlag'] = flag(code);
  if (play === 'neighbours') minigame['geoCountry'] = code;
  if (play === 'border') { minigame['geoFlag'] = flag(code); minigame['geoBorder'] = [code, place.round?.with ?? (code === 'DEU' ? 'POL' : countryInfo(code)?.neighbours[0] ?? 'POL')]; }
  if (play === 'compass') minigame['geoArrow'] = 215;
  if (settings.count) minigame['geoCount'] = { question: place.round?.number && 'question' in place.round.number ? String(place.round.number.question ?? '') : '', scale: geoScaleOf(settings.count.ask), step: settings.count.step ?? 10 };
  const count = settings.draw?.live ? settings.draw.count : geoRounds(settings).length; if (count > 1) minigame['geoPlace'] = { index: 0, count };
  if (settings.showArea && place.round && place.round.answer.kind !== 'spot') minigame['geoArea'] = place.round.answer;
  if (settings.clue === 'text' && place.round?.text) stage['prompt'] = place.round.text;
  if (still) stage['media'] = { id: place.round!.picture?.id ?? 'still', kind: 'image', url: still, alt: '' };
  return { minigame, stage };
}

/** The settings as a phone gets them: never the answer, the places or the doors' order. */
function publicMap({ answer, places: _places, spares: _spares, draw: _draw, surprise: _surprise, ...settings }: GeoSettings): Patch { return { ...settings, answerKind: answer.kind }; }

/** After how long a game that runs by itself starts over on the screens (they are only looked at). */
export function loopMs(game: MinigameKey, settings: MinigameSettings): number | null {
  if (game === 'brick-rally') return 14_000; if (game === 'clap-beat') return CLAP_END_MS + 600;
  if (game === 'stop-clock') return Math.max(3000, (settings as MinigameSettings<'stop-clock'>).targetMs * 1.2);
  if (game === 'perfect-circle') return (settings as MinigameSettings<'perfect-circle'>).seconds * 1000 - 400;
  if (game === 'relay-drawing') return (settings as MinigameSettings<'relay-drawing'>).secondsPerTurn * 1000 - 400;
  return null;
}

/** Who has already played, as on the boards; nobody in a game where that is not said. */
const DONE: Partial<Record<MinigameKey, number[]>> = { 'lucky-doors': [1, 3], 'stop-clock': [2], 'perfect-circle': [1], 'cut-the-line': [2, 3], 'match-the-angle': [3], 'draw-the-graph': [1], 'heads-or-tails': [1], majority: [1], 'red-or-black-roulette': [1], 'speed-run': [1], 'where-in-the-world': [1, 3] };
/** The example the graph game shows without one of its own. */
const graphOf = (settings: MinigameSettings<'draw-the-graph'>) => { const { hidden: _hidden, ...chart } = settings.graph ?? { ...SAMPLE_GRAPH, hidden: [] }; return { chart, hue: 210 }; };

export function playingRoom({ definition, nodeKey, stage: scene, role, startedAt, shape }: { definition: Definition; nodeKey: string; stage: Stage; role: 'display' | 'player'; startedAt: number; /** The outline of Country shapes, once the map's shapes are there. */ shape?: string | undefined }):
  { state: RoomSnapshot; stage: RoomStage; left: number | null } | null {
  const game = scene['game'] as MinigameKey; const settings = parseMinigameSettings(game, scene['settings']); if (!settings || game === 'draw-together') return null;
  const teams = game === 'relay-drawing' || playsInTeams(definition, nodeKey, scene) ? 2 : 0; const key = Object.keys(KEYS).find(entry => KEYS[entry] === game) ?? 'majority'; const count = game === 'undercover' ? 5 : 4;
  const { state } = sample(key, count, { teams, stageId: `set-up-${role}` }); const stage = state.view.stage as unknown as Patch; const minigame = stage['minigame'] as Patch; const ids = state.players.map(player => player.id); const random = steady(41);
  const seconds = typeof scene.durationMs === 'number' ? scene.durationMs / 1000 : MINIGAMES[game].defaultSeconds; const own = game === 'tap-race' ? (settings as MinigameSettings<'tap-race'>).seconds : game === 'perfect-circle' ? (settings as MinigameSettings<'perfect-circle'>).seconds : seconds; const left = Math.max(1, Math.round(own * .7)) * 1000;
  const done = (DONE[game] ?? []).map(index => ids[index]!); const scoring = minigameScoring(game, scene['scoring'], scene['settings']); const media = SceneMediaSchema.safeParse(scene['media']).data;
  if (teams && stage['teams']) { const names = (stage['teams'] as { teams: Patch[] }).teams; names.forEach((team, index) => { const name = DEFAULT_TEAM_NAMES[index] ?? String(team['name']); team['name'] = name; team['color'] = defaultTeamColor(name, index); }); if (scene['decide'] === 'captain') names.forEach(team => { team['captainId'] = (team['memberIds'] as string[])[0]; }); }
  Object.assign(stage, { kind: 'minigame', status: 'ACTIVE', revealed: false, reveal: null, prompt: scene.prompt ?? '', answeredIds: teams ? [] : done, submittedCount: teams ? 0 : done.length, eligibleCount: count, deadlineAt: null, pausedRemainingMs: null, timerMs: own * 1000,
    ...(media ? { media: { ...media, url: sceneMediaUrl(media.id) } } : {}) });
  Object.assign(minigame, { game, settings, startsAt: new Date(startedAt).toISOString(), goAt: null, ...(scoring ? { scoring } : {}) });
  delete minigame['steps'];
  const sides = (of: (index: number) => Patch) => { const list = teams ? (stage['teams'] as { teams: { teamId: string; name: string; captainId: string | null; memberIds: string[] }[] }).teams.map(team => ({ playerId: null, teamId: team.teamId, name: team.name, captainId: team.captainId })) : ids.map((playerId, index) => ({ playerId, teamId: null, name: state.players[index]!.displayName, captainId: null }));
    minigame['steps'] = { decides: scene['decide'] ?? 'anyone', sides: list.map((side, index) => ({ step: 0, options: null, result: null, voters: [], votes: [], voteEndsAt: null, ...side, ...of(index) })) }; };
  switch (game) {
    case 'cut-the-line': minigame['cutTarget'] = chooseCutTarget(settings as MinigameSettings<'cut-the-line'>, random); break;
    case 'match-the-angle': minigame['angleTarget'] = ANGLE_TARGETS.includes(60 as never) ? 60 : ANGLE_TARGETS[0]; break;
    case 'count-the-dots': minigame['dots'] = { guessAt: '2999-01-01T00:00:00.000Z', pattern: createDotPattern(random, settings as MinigameSettings<'count-the-dots'>) }; break;
    case 'draw-the-graph': minigame['graph'] = graphOf(settings as MinigameSettings<'draw-the-graph'>); break;
    case 'lucky-doors': { const { doorsMilli } = settings as MinigameSettings<'lucky-doors'>; sides(() => ({ options: doorsMilli.map((_, index) => String(index)), view: { picked: null } })); break; }
    case 'majority': sides(() => ({ options: ['left', 'right'], view: { chosen: false } })); break;
    case 'bus': { const card = (rank: number, suit: string) => ({ rank, suit }); sides(() => ({ step: 1, options: ['higher', 'lower'], view: { cards: [card(7, 'hearts')], guesses: ['red'], right: [true], sips: 0, rainbow: false } })); break; }
    case 'speed-run': { const value = settings as MinigameSettings<'speed-run'>; const course = value.maze ? mazeCourse(random) : value.course ?? SPEED_RUN_COURSE; minigame['settings'] = { ...value, course };
      sides(() => ({ options: raceOptions(course, SPEED_RUN_START).map(move => move.direction), view: { cell: SPEED_RUN_START } })); break; }
    case 'hangman': { const value = settings as MinigameSettings<'hangman'>; const words = hangmanWordsFor(value); const word = words.find(entry => entry.length > 4 && entry.length < 9) ?? words[0] ?? 'party';
      const wrong = HANGMAN_ALPHABET.filter(letter => !word.includes(letter)).slice(3, 3 + Math.min(2, value.lives - 1)); const right = [...new Set(word.replace(/[^a-z]/g, ''))].slice(0, 2); const guessed = [...right, ...wrong];
      sides(index => { const tried = index ? [] : guessed; return { step: tried.length, options: HANGMAN_ALPHABET.filter(letter => !tried.includes(letter)), view: hangmanView(word, tried, value.lives), ...(index ? {} : { own: { pattern: hangmanPattern(word, tried), guessed: tried } }) }; }); break; }
    case 'undercover': { const pair = (settings as MinigameSettings<'undercover'>).pairs?.[0] ?? [translate('minigame-kit', 'picture.tea')];
      minigame['undercover'] = { view: { round: 1, order: ids, out: [], phase: 'clues', speakerId: ids[0], voters: [], guesserId: null, last: null, winner: null, tooFew: false, turnEndsAt: null, voteEndsAt: null, guessEndsAt: null }, ...(role === 'player' ? { own: { word: pair[0], vote: null } } : {}) }; break; }
    case 'relay-drawing': { const value = settings as MinigameSettings<'relay-drawing'>; const relay = minigame['relay'] as { teams: Patch[] };
      minigame['relay'] = { ...relay, turns: 2, voteAt: null, ...(value.animation ? { animation: { prompt: 0, targetTeamId: null } } : {}), teams: relay.teams.map((team, index) => ({ ...team, name: (stage['teams'] as { teams: { name: string }[] }).teams[index]?.name ?? team['name'], parts: [] })) }; break; }
    case 'where-in-the-world': { const geo = settings as GeoSettings; const part = mapPart(geo, scene.prompt ?? '', Boolean(scene['media'])); Object.assign(minigame, part.minigame, { settings: publicMap(geo) }, geo.play === 'shape' && shape ? { geoShape: shape } : {}); Object.assign(stage, part.stage); break; }
    default: break;
  }
  Object.assign(state, { role, selfPlayerId: role === 'player' ? ids[0] : null, settings: { showScores: true, chat: false, reactions: true } });
  Object.assign(state.view, { status: 'RUNNING', title: String(definition.title ?? '') });
  return { state, stage: state.view.stage!, left: ['reaction', 'clap-beat'].includes(game) ? null : left };
}
/** The taps of the sample players in a tap race. */
export const sampleTaps = (state: RoomSnapshot) => state.players.map(({ id }, index) => ({ playerId: id, count: [57, 52, 48, 39][index] ?? 30 }));
