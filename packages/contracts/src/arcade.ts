import { z } from 'zod';
import { GameIdSchema } from './game.js';
import { MINIGAME_KEYS, MINIGAMES, MinigameSettingsSchemas, isMinigameKey, type MinigameKey } from './minigames/shared/catalog.js';
import { HEAD_TO_HEAD_KEYS, isHeadToHeadKey, parseHeadToHeadSettings, type HeadToHeadKey } from './head-to-head.js';
import { PlayerLookSchema } from './players.js';
import { BRICK_MAX_SECONDS } from './minigames/brick-rally/brick-rally.js';
import { GraphLibraryEntrySchema, GraphLibraryIdSchema } from './minigames/draw-the-graph/graph.js';
import { GEO_DEFAULT_SETTINGS } from './minigames/where-in-the-world/geo.js';
import { GEO_ASKS, OSM_THINGS } from './minigames/where-in-the-world/modes.js';
import { PACK_AREAS, PACK_LEVELS, type PlacePackKey } from './geo/packs.js';
import { TERRITORY_MAPS, TERRITORY_SECONDS } from './geo/territory.js';

/**
 * The arcade: lobbies anyone opens to play minigames and duels together, outside a game.
 * A lobby keeps its members, its leader and a running total across rounds; each
 * round is a room with one scene that the lobby's members are seated in.
 */
const MinigameKeySchema = z.enum(MINIGAME_KEYS as [MinigameKey, ...MinigameKey[]]);
/** Territory as one game (page 49, boards 16–22): a game of turns of its own, only in the arcade (in a hosted game it is a team mode). */
export const ARCADE_TERRITORY = 'territory' as const;
export type ArcadeGame = MinigameKey | HeadToHeadKey | typeof ARCADE_TERRITORY;
export const ArcadeGameSchema = z.enum([...HEAD_TO_HEAD_KEYS, ...MINIGAME_KEYS, ARCADE_TERRITORY] as const);
/**
 * The owner's picture as a game's cover (Admin › Minigames, board Adm_covers): a media library picture and the point
 * that stays in view when it is cut to 16:10 (0–100 % across and down). A game without one keeps its drawn cover.
 */
export const MinigameCoverSchema = z.object({ mediaId: z.uuid(), x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).strict();
export type MinigameCover = z.infer<typeof MinigameCoverSchema>;
export const MinigameCoversSchema = z.partialRecord(ArcadeGameSchema, MinigameCoverSchema);
export type MinigameCovers = z.infer<typeof MinigameCoversSchema>;
/** Setting one game's cover; null goes back to the drawn one. */
export const SetMinigameCoverSchema = z.object({ game: ArcadeGameSchema, cover: MinigameCoverSchema.nullable() }).strict();
export const isArcadeGame = (value: unknown): value is ArcadeGame => typeof value === 'string' && (isMinigameKey(value) || isHeadToHeadKey(value) || value === ARCADE_TERRITORY);
export const ARCADE_PASSWORD_MIN = 4;
export const ARCADE_PASSWORD_MAX = 64;
const PasswordSchema = z.string().min(ARCADE_PASSWORD_MIN).max(ARCADE_PASSWORD_MAX).refine(password => password.trim().length > 0);
const NameSchema = z.string().trim().min(1).max(40);
const MilliSchema = z.string().regex(/^(0|[1-9][0-9]*)$/);
export const ARCADE_MAX_MEMBERS = 24;
export const ARCADE_MAX_TEAMS = 6;

/** Teams for a round: how many, and whether the server splits at random or the players pick (the leader confirms). */
export const ArcadeTeamsSchema = z.object({ count: z.number().int().min(2).max(ARCADE_MAX_TEAMS), formation: z.enum(['random', 'players']) }).strict();
export type ArcadeTeams = z.infer<typeof ArcadeTeamsSchema>;

// Requests. Ids are made by the browser, so a retried request is the same lobby or round.
// `solo`: Play alone. A lobby only its opener is in: locked, and not listed under the open lobbies.
export const CreateArcadeSchema = z.object({ lobbyId: GameIdSchema, title: z.string().trim().min(1).max(60).optional(), displayName: NameSchema, look: PlayerLookSchema.optional(), password: PasswordSchema.optional(),
  solo: z.literal(true).optional() }).strict();
export const JoinArcadeSchema = z.object({ displayName: NameSchema, look: PlayerLookSchema.optional(), password: z.string().max(ARCADE_PASSWORD_MAX).optional() }).strict();
export const ArcadePasswordUpdateSchema = z.object({ password: PasswordSchema.nullable() }).strict();
export const ArcadeLockSchema = z.object({ locked: z.boolean() }).strict();
/**
 * A game's own settings for arcade rounds, chosen by the leader: `seconds`, how long a minigame round runs, and
 * `values`, the game's settings (as a game's scene has them; left out: the standard ones). Kept per game in the
 * lobby's pick, so they stay for Play again and when the leader comes back to that game.
 */
export const ARCADE_SECONDS_MIN = 5;
export const ARCADE_SECONDS_MAX = 600;
export const ArcadeGameSettingsSchema = z.object({
  seconds: z.number().int().min(ARCADE_SECONDS_MIN).max(ARCADE_SECONDS_MAX).optional(), values: z.record(z.string().max(40), z.json()).optional(),
}).strict();
export type ArcadeGameSettings = z.infer<typeof ArcadeGameSettingsSchema>;
// Picked in the game's own way, never from the settings sheet: the graph library's chart, a drawn speed-run course.
// Galgje's own words and Undercover's word pairs stay out: the lobby shows the leader's choices to everyone, and one of them would be the answer.
const NOT_IN_ARCADE = ['graph', 'course', 'words', 'pairs'];
/**
 * The map games in the arcade (page 49): Where in the world? played nine ways. Street view is not among them: its
 * streets are looked up in the editor only (owner, 23 Dec 2026), and an arcade round has no editor.
 */
export const ARCADE_GEO_PLAYS = ['pin', 'flag', 'shape', 'compass', 'neighbours', 'hot-cold', 'paint', 'border', 'count'] as const;
export type ArcadeGeoPlay = typeof ARCADE_GEO_PLAYS[number];
/** The packs each map game can draw from in the arcade; the first is its standard one. */
export const ARCADE_GEO_PACKS: Record<ArcadeGeoPlay, readonly PlacePackKey[]> = {
  pin: ['world-cities', 'capitals', 'landmarks', 'islands', 'mountains', 'stadiums', 'netherlands'], count: ['world-cities', 'capitals'],
  compass: ['world-cities', 'capitals', 'landmarks'], 'hot-cold': ['capitals', 'world-cities', 'landmarks'],
  flag: ['countries'], shape: ['countries'], neighbours: ['countries'], border: ['countries'], paint: ['areas'],
};
/** How many places an arcade map round plays (page 49: standard 5; a game of slow places 3). */
export const ARCADE_GEO_PLACES = { min: 1, max: 10 } as const;
export const arcadeGeoStandardCount = (play: ArcadeGeoPlay) => play === 'neighbours' || play === 'hot-cold' || play === 'paint' || play === 'border' ? 3 : 5;
/** Which of the map games these settings are (the plain pin when nothing says otherwise). */
export function arcadeGeoPlay(values: Record<string, unknown> | undefined): ArcadeGeoPlay {
  const play = values?.['play'];
  if (typeof play === 'string' && play !== 'pin' && (ARCADE_GEO_PLAYS as readonly string[]).includes(play)) return play as ArcadeGeoPlay;
  return values?.['count'] ? 'count' : 'pin';
}
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
/**
 * A map round without a host (page 49, “nobody may know the answers”): the leader plays along, so the places are
 * always drawn live by the server from a pack, an area and a level; places picked by hand, players' photos, spare
 * places, own numbers and street view are left out, and the clue is the place's name, shown only once it starts.
 */
function arcadeGeo(values: Record<string, unknown>): Record<string, unknown> {
  const play = arcadeGeoPlay(values); const draw = record(values['draw']); const packs = ARCADE_GEO_PACKS[play];
  const pack = packs.includes(draw['pack'] as PlacePackKey) ? draw['pack'] as PlacePackKey : packs[0]!;
  const area = (PACK_AREAS as readonly unknown[]).includes(draw['area']) && draw['area'] !== 'world' ? { area: draw['area'] } : {};
  const level = (PACK_LEVELS as readonly unknown[]).includes(draw['level']) ? draw['level'] : 'medium';
  const count = Number.isInteger(draw['count']) ? Math.min(ARCADE_GEO_PLACES.max, Math.max(ARCADE_GEO_PLACES.min, draw['count'] as number)) : arcadeGeoStandardCount(play);
  const asked = record(values['count']); const ask = (GEO_ASKS as readonly unknown[]).includes(asked['ask']) && asked['ask'] !== 'own' && (asked['ask'] !== 'osm' || (OSM_THINGS as readonly unknown[]).includes(asked['osm'])) ? asked['ask'] : 'people';
  return {
    answer: GEO_DEFAULT_SETTINGS.answer, clue: 'name', draw: { pack, ...area, level, count, live: true },
    ...(play === 'pin' || play === 'count' ? {} : { play }),
    ...(play === 'count' ? { count: { ...asked, ask, ...(ask === 'osm' ? {} : { osm: undefined }) } } : {}),
    ...(play === 'compass' ? { start: values['start'] ?? { at: { lat: 52.3676, lon: 4.9041 }, name: 'Amsterdam' } } : {}),
    ...Object.fromEntries(['map', 'rules', 'view', 'reveal', 'inside', 'showCountry'].filter(key => values[key] !== undefined).map(key => [key, values[key]])),
  };
}
/**
 * Territory as one game (board 17): the map, how many turns, battles on or off, the time to pick, and which short map
 * question each turn plays (all kinds in turn, or only flags, places or shapes). Alone (2 to 6 players) everyone is a team of one.
 */
export const ARCADE_TERRITORY_QUESTIONS = ['all', 'flag', 'pin', 'shape'] as const;
export type ArcadeTerritoryQuestions = typeof ARCADE_TERRITORY_QUESTIONS[number];
export const ARCADE_TERRITORY_TURNS = { min: 3, max: 20 } as const;
export const ARCADE_TERRITORY_QUESTION_SECONDS = 20;
export const ArcadeTerritorySchema = z.strictObject({
  map: z.enum(TERRITORY_MAPS), turns: z.number().int().min(ARCADE_TERRITORY_TURNS.min).max(ARCADE_TERRITORY_TURNS.max), battles: z.boolean(),
  seconds: z.number().int().min(TERRITORY_SECONDS.min).max(TERRITORY_SECONDS.max), questions: z.enum(ARCADE_TERRITORY_QUESTIONS),
});
export type ArcadeTerritory = z.infer<typeof ArcadeTerritorySchema>;
export const ARCADE_TERRITORY_DEFAULTS: ArcadeTerritory = { map: 'europe', turns: 10, battles: true, seconds: TERRITORY_SECONDS.standard, questions: 'all' };
/** About how long a game of Territory takes: a turn is a question, its answer, a pick and now and then a battle (board 16: “10 turns · 15 min”). */
export const arcadeTerritoryMinutes = (turns: number) => Math.round(turns * 1.5);
/** What a round of this game plays with (the standard settings filled in), or null when the chosen ones do not fit the game. */
export function arcadeSettings(game: ArcadeGame, chosen?: ArcadeGameSettings): { seconds: number | null; values: Record<string, unknown> } | null {
  const values = Object.fromEntries(Object.entries(chosen?.values ?? {}).filter(([key]) => !NOT_IN_ARCADE.includes(key)));
  if (game === ARCADE_TERRITORY) {
    const parsed = ArcadeTerritorySchema.safeParse({ ...ARCADE_TERRITORY_DEFAULTS, ...values });
    return parsed.success && chosen?.seconds === undefined ? { seconds: null, values: parsed.data } : null;
  }
  if (isHeadToHeadKey(game)) {
    const parsed = parseHeadToHeadSettings(game, values);
    return parsed && chosen?.seconds === undefined ? { seconds: null, values: parsed } : null;
  }
  const parsed = MinigameSettingsSchemas[game].safeParse(game === 'where-in-the-world' ? JSON.parse(JSON.stringify(arcadeGeo(values))) : { ...MINIGAMES[game].defaults, ...values });
  const seconds = chosen?.seconds ?? MINIGAMES[game].defaultSeconds;
  return parsed.success ? { seconds: game === 'brick-rally' ? Math.min(seconds, BRICK_MAX_SECONDS) : seconds, values: parsed.data as Record<string, unknown> } : null;
}

/** What the leader has chosen so far for the next round; everyone else watches it (read-only) until the round starts. */
export const ArcadePickSchema = z.object({ game: ArcadeGameSchema, teams: ArcadeTeamsSchema.nullable(), graph: GraphLibraryIdSchema.optional(),
  settings: z.record(z.string().max(32), ArcadeGameSettingsSchema).refine(settings => Object.keys(settings).every(isArcadeGame), 'Settings only for arcade games').optional() }).strict();
export type ArcadePick = z.infer<typeof ArcadePickSchema>;
// `graph`: for Draw the Graph, one chart of the graph library; left out, a random one.
export const StartArcadeRoundSchema = z.object({ roundId: GameIdSchema, game: ArcadeGameSchema, teams: ArcadeTeamsSchema.nullable(), graph: GraphLibraryIdSchema.optional(), settings: ArcadeGameSettingsSchema.optional() }).strict();
/** Play the round just played again (same game and teams), with new values: another graph, new dots, a new target. */
export const ArcadeAgainSchema = z.object({ roundId: GameIdSchema }).strict();
export const ArcadeGraphsSchema = z.object({ graphs: z.array(GraphLibraryEntrySchema) }).strict();
/** What the leader does in a round's room. `stageRunId` binds the action to the round step the leader saw. */
// `next`: a map round's next place now (it moves on by itself a few seconds after the answer); `another`: Another place,
// the place being played replaced for everyone (its points dropped).
export const ARCADE_ACTIONS = ['begin', 'resume', 'confirm-teams', 'shuffle-teams', 'start', 'close', 'reveal', 'end', 'next', 'another'] as const;
export type ArcadeAction = typeof ARCADE_ACTIONS[number];
export const ArcadeActSchema = z.object({ action: z.enum(ARCADE_ACTIONS), stageRunId: GameIdSchema.nullable() }).strict();

// Views.
export const ArcadeLobbyCardSchema = z.object({
  id: GameIdSchema, title: z.string(), locked: z.boolean(), protected: z.boolean().default(false), players: z.number().int().min(0),
  leaderName: z.string().nullable(), playing: ArcadeGameSchema.nullable(), member: z.boolean(),
}).strict();
export const ArcadeListSchema = z.object({ lobbies: z.array(ArcadeLobbyCardSchema) }).strict();
export type ArcadeList = z.infer<typeof ArcadeListSchema>;

// `totalMilli`: the player's lobby total after this round (this round's points included), to see it grow round by round.
const ResultRowSchema = z.object({ memberId: GameIdSchema, displayName: z.string(), look: PlayerLookSchema, place: z.number().int().min(1).nullable(), pointsMilli: MilliSchema, totalMilli: MilliSchema.optional(), value: z.number().int().nullable() }).strict();
/** How many finished rounds a lobby shows to look back through. */
export const ARCADE_ROUND_HISTORY = 20;
const RoundResultsSchema = z.object({ number: z.number().int().min(1), game: ArcadeGameSchema, teams: z.number().int().nullable(), results: z.array(ResultRowSchema) }).strict();
export const ArcadeLobbyViewSchema = z.object({
  id: GameIdSchema, title: z.string(), locked: z.boolean(), protected: z.boolean().default(false), closed: z.boolean(),
  // Null: this browser is not a member (it sees the join form).
  me: z.object({ memberId: GameIdSchema, leader: z.boolean() }).strict().nullable(),
  members: z.array(z.object({ id: GameIdSchema, displayName: z.string(), look: PlayerLookSchema, connected: z.boolean(), leader: z.boolean(), playing: z.boolean() }).strict()),
  // The round being played, if any; `seated`: this browser plays in it (and can enter its room).
  round: z.object({ number: z.number().int().min(1), game: ArcadeGameSchema, teams: z.number().int().nullable(), seated: z.boolean() }).strict().nullable(),
  // The running total of this lobby: everyone who played a round here.
  totals: z.array(z.object({ memberId: GameIdSchema, displayName: z.string(), look: PlayerLookSchema, pointsMilli: MilliSchema, wins: z.number().int().min(0), rounds: z.number().int().min(0) }).strict()),
  lastRound: RoundResultsSchema.nullable(),
  // Earlier rounds too, newest first (the last ARCADE_ROUND_HISTORY), to look back through how the lobby went.
  rounds: z.array(RoundResultsSchema).max(ARCADE_ROUND_HISTORY).default([]),
  // The leader's choice for the next round so far (null until they change it).
  pick: ArcadePickSchema.nullable().default(null),
}).strict();
export type ArcadeLobbyView = z.infer<typeof ArcadeLobbyViewSchema>;

/** All-time leaderboards, for people (personal keys) only: the best result per minigame (played alone) and wins over all. */
// `look`: the person's own face; `you`: the person signed in on this browser.
const BoardPersonSchema = { name: z.string(), look: PlayerLookSchema, you: z.literal(true).optional() };
export const ArcadeLeaderboardSchema = z.object({
  best: z.array(z.object({ game: MinigameKeySchema, rows: z.array(z.object({ ...BoardPersonSchema, value: z.number().int() }).strict()) }).strict()),
  wins: z.array(z.object({ ...BoardPersonSchema, wins: z.number().int().min(0), rounds: z.number().int().min(0), pointsMilli: MilliSchema }).strict()),
}).strict();
export type ArcadeLeaderboard = z.infer<typeof ArcadeLeaderboardSchema>;

/**
 * A round's result screen (board Arc_result): the lobby it belongs to (as its bar shows it), the round's number and
 * each seat's lobby total before this round, by the room's player id. Fetched once, when the results show.
 */
export const ArcadeRoundSummarySchema = z.object({
  title: z.string(), locked: z.boolean(), protected: z.boolean(), number: z.number().int().min(1), leaderName: z.string().nullable(),
  members: z.array(z.object({ displayName: z.string(), look: PlayerLookSchema }).strict()),
  totals: z.array(z.object({ playerId: GameIdSchema, totalMilli: MilliSchema }).strict()),
  // A map round (page 49, board 11): its places once they are revealed, in order, each with every seat's points and
  // (a pin) how far off in tenths of a km; `max`: the most a place could score, for “4,120 of 5,000”.
  places: z.array(z.object({ name: z.string().max(200), rows: z.array(z.object({ playerId: GameIdSchema, pointsMilli: MilliSchema, value: z.number().int().min(0).nullable() }).strict()) }).strict()).max(20).default([]),
  maxMilli: MilliSchema.nullable().default(null),
}).strict();
export type ArcadeRoundSummary = z.infer<typeof ArcadeRoundSummarySchema>;

/** In a round's room: which lobby it belongs to, whether this phone is the leader who runs it, and the round's game. */
export const ArcadeLinkSchema = z.object({ lobbyId: GameIdSchema, leader: z.boolean(), game: ArcadeGameSchema.optional() }).strict();
export type ArcadeLink = z.infer<typeof ArcadeLinkSchema>;
