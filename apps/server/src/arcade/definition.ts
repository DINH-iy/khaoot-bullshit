import { ARCADE_TERRITORY, ARCADE_TERRITORY_DEFAULTS, ARCADE_TERRITORY_QUESTION_SECONDS, ArcadeTerritorySchema, arcadeSettings, HEAD_TO_HEAD_GAMES, MINIGAMES, SOLO_MINIGAMES, TEAM_MINIGAMES, isHeadToHeadKey,
  type ArcadeGame, type ArcadeTeams, type ArcadeTerritory, type GraphData, type PackArea, type TerritoryMapKey } from '@party/contracts';
import { parseDefinition, type GameDefinition } from '../game/definition.js';

// The room's standard texts speak of a host; in the arcade the leader runs the round.
const LEADER_TEXTS = {
  'explain.waiting': 'Waiting for the leader to start…',
  'wait.forming': 'Answers open once the leader starts the round with these teams.',
  'minigame.paused': 'Paused. Waiting for the leader to continue…',
};

/** Whether the requested team mode fits the game. */
export const arcadeRoundFits = (game: ArcadeGame, teams: ArcadeTeams | null) => isHeadToHeadKey(game) ? teams === null
  : game === ARCADE_TERRITORY ? true
  : SOLO_MINIGAMES.includes(game) ? teams === null : teams !== null || !TEAM_MINIGAMES.includes(game);

/** Each Territory map's part of the world for the turn questions' places. */
const AREA_OF: Record<TerritoryMapKey, PackArea> = { europe: 'europe', asia: 'asia', africa: 'africa', 'north-america': 'americas', 'south-america': 'americas', oceania: 'oceania', world: 'world' };
/** The short map question of each turn: all kinds in turn (flag, place, shape), or one kind. */
const TURN_PLAYS = { all: ['flag', 'pin', 'shape'], flag: ['flag'], pin: ['pin'], shape: ['shape'] } as const;
const turnQuestion = (settings: ArcadeTerritory, turn: number) => {
  const plays = TURN_PLAYS[settings.questions]; const play = plays[turn % plays.length]!;
  const area = AREA_OF[settings.map];
  return arcadeSettings('where-in-the-world', { values: { play, draw: { pack: play === 'pin' ? 'capitals' : 'countries', ...(area === 'world' ? {} : { area }), level: 'medium', count: 1 } } })!.values;
};

/**
 * Territory as one game (page 49, boards 16–22): a number of turns, each one short map question played in teams that
 * stay for the whole game (made in the first turn), then Territory's step: the best team picks a country, taking turns
 * within the team; someone else's country is a battle. Alone, every player is a team of their own (`alone`: the
 * players' names as the teams' names). Nothing waits for a host: the reveal comes when everyone has answered, and the
 * arcade moves the steps on (rounds.moveOn). `explain`: How Territory works before the first turn (not when it is played again).
 */
export function territoryDefinition(values: Record<string, unknown>, teams: ArcadeTeams | null, alone: string[] | null, explain = true): GameDefinition {
  const settings = ArcadeTerritorySchema.parse({ ...ARCADE_TERRITORY_DEFAULTS, ...values });
  const form = alone ? { split: { kind: 'count' as const, teams: alone.length }, formation: 'host' as const, names: alone } : { split: { kind: 'count' as const, teams: teams?.count ?? 2 }, formation: teams?.formation ?? 'random' };
  const key = (turn: number) => `turn-${turn + 1}`;
  return parseDefinition({
    formatVersion: 2, title: 'Arcade: Territory', startNodeKey: key(0), presentation: { texts: LEADER_TEXTS }, autoRevealSeconds: 0,
    territory: { map: settings.map, picks: 'turns', ...(settings.battles ? {} : { battles: false }), battleSeconds: settings.seconds, ...(explain ? { ready: true as const } : {}) },
    nodes: Array.from({ length: settings.turns }, (_, turn) => ({ key: key(turn), stages: [{
      key: 'play', kind: 'minigame', prompt: 'Territory', game: 'where-in-the-world', durationMs: ARCADE_TERRITORY_QUESTION_SECONDS * 1000,
      ready: false, settings: turnQuestion(settings, turn),
      play: { kind: 'teams', lineup: turn === 0 ? { kind: 'reform', form, carryover: 'keep' } : { kind: 'game' }, answers: 'everyone', points: 'members' },
      after: { territory: { seconds: settings.seconds } },
    }] })),
    edges: Array.from({ length: settings.turns - 1 }, (_, turn) => ({ key: `next-${turn + 1}`, from: key(turn), to: key(turn + 1) })),
  });
}

/**
 * An arcade minigame uses standard settings and
 * "how to play" (the round waits until the leader starts it, so every phone has
 * arrived and read it), alone or in teams made for this round. A round played again skips "how to play": everyone
 * just played the same game. `chosen`: the leader's settings for the game (arcadeSettings; the standard ones by default).
 */
export function arcadeDefinition(game: ArcadeGame, teams: ArcadeTeams | null, chart?: { graph?: GraphData; question: string }, explain = true,
  chosen: { seconds: number | null; values: Record<string, unknown> } | null = arcadeSettings(game)): GameDefinition {
  if (isHeadToHeadKey(game)) {
    const name = HEAD_TO_HEAD_GAMES[game].name;
    return parseDefinition({
      formatVersion: 2, title: `Arcade: ${name}`, startNodeKey: 'play', edges: [],
      nodes: [{ key: 'play', stages: [{
        key: 'play', kind: 'duel', prompt: name, pick: 'random', contest: { kind: 'game', game, ...(chosen && Object.keys(chosen.values).length ? { settings: chosen.values } : {}) },
        // How it works before the betting, the first time (not when it is played again).
        ...(explain ? { ready: true } : {}), durationMs: 15_000, betMilli: '1000',
      }] }],
    });
  }
  if (game === ARCADE_TERRITORY) return territoryDefinition(chosen?.values ?? {}, teams, null, explain);
  const info = MINIGAMES[game];
  return parseDefinition({
    formatVersion: 2, title: `Arcade: ${info.name}`, startNodeKey: 'play', presentation: { texts: LEADER_TEXTS },
    // A map round has no host to show the answer (page 49): it shows as soon as everyone locked in or time is up.
    ...(game === 'where-in-the-world' ? { autoRevealSeconds: 0 } : {}),
    nodes: [{ key: 'play', stages: [{
      // Draw the Graph: a chart of the graph library (its own question); the stock sample has none of its own.
      key: 'play', kind: 'minigame', prompt: chart?.graph ? chart.question : info.name, game, durationMs: (chosen?.seconds ?? info.defaultSeconds) * 1000, ...(explain ? { explain: {} } : { ready: false }), // the arcade keeps the leader's start (until 8.3)
      settings: { ...(chosen?.values ?? info.defaults), ...(chart?.graph ? { graph: chart.graph } : {}) },
      ...(game === 'bus' ? { decide: 'vote', voteSeconds: 20 } : {}),
      ...(teams ? { play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: teams.count }, formation: teams.formation } }, answers: 'everyone', points: 'members' } } : {}),
    }] }],
    edges: [],
  });
}
