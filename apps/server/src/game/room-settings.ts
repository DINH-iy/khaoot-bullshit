import { GAME_LOCKED_SETTINGS, type MinigameKey, type MinigameSettings, type WordGame } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { GameDefinitionSchema, type GameDefinition } from './definition.js';
import { allStages } from './graph.js';

// A game's own room settings (`room` in its definition): the values a new room of it starts with,
// and which of them the host can no longer change once the game has started.

export type LockedSetting = typeof GAME_LOCKED_SETTINGS[number];

/**
 * What a new room of this game starts with, on top of the room's standard settings, and `gameLocks`:
 * the round-closing rule, when the game sets it, stays as the game set it once the game has started
 * (the owner's decision of 25 November 2026). A game that leaves it out locks nothing.
 */
export function startingRoomSettings(definition: Pick<GameDefinition, 'room'>) {
  const room = Object.fromEntries(Object.entries(definition.room ?? {}).filter(([, value]) => value !== undefined));
  const gameLocks: LockedSetting[] = GAME_LOCKED_SETTINGS.some(key => key in room) ? [...GAME_LOCKED_SETTINGS] : [];
  return { ...room, gameLocks };
}

/** The settings the host cannot change now: none in the lobby, the game's locks from the start on. */
export const lockedRoomSettings = (state: { gameLocks: readonly LockedSetting[] }, status: string): LockedSetting[] =>
  status === 'LOBBY' ? [] : [...state.gameLocks];

/** Which word games the game can play (a minigame scene, or one a minigame draw can land on): the host's *Your words* is offered for these only. */
export function wordGamesOf(definition: GameDefinition): WordGame[] {
  const games = new Set<string>();
  for (const { stage } of allStages(definition)) if (stage.kind === 'minigame') { games.add(stage.game); for (const entry of stage.draw ?? []) games.add(entry.game); }
  return (['hangman', 'undercover'] as const).filter(game => games.has(game));
}
// A room's game version never changes, so its word games are read once per room.
const wordGamesBySession = new Map<string, WordGame[]>();
export async function readWordGames(client: PrismaClient, sessionId: string): Promise<WordGame[]> {
  const known = wordGamesBySession.get(sessionId); if (known) return known;
  const session = await client.gameSession.findUnique({ where: { id: sessionId }, select: { gameVersion: { select: { definition: true } } } });
  const parsed = session ? GameDefinitionSchema.safeParse(session.gameVersion.definition) : null;
  const games = parsed?.success ? wordGamesOf(parsed.data) : [];
  if (wordGamesBySession.size >= 1000) wordGamesBySession.clear();
  wordGamesBySession.set(sessionId, games);
  return games;
}

/**
 * A minigame's settings with the host's own words for this room (stored with the room's state, rooms/reclaim.ts):
 * Galgje plays the host's words, Undercover the host's pairs, instead of the scene's. Other games are unchanged.
 */
export function withRoomWords(game: MinigameKey, settings: MinigameSettings, roomState: unknown): MinigameSettings {
  const own = (roomState as { ownWords?: { words?: unknown; pairs?: unknown } } | null)?.ownWords;
  const words = Array.isArray(own?.words) ? own.words.filter((word): word is string => typeof word === 'string') : [];
  const pairs = Array.isArray(own?.pairs) ? own.pairs.filter((pair): pair is [string, string] => Array.isArray(pair) && pair.length === 2) : [];
  if (game === 'hangman' && words.length) return { ...settings, words } as MinigameSettings;
  if (game === 'undercover' && pairs.length) return { ...settings, pairs } as MinigameSettings;
  return settings;
}
