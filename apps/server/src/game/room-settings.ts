import { GAME_LOCKED_SETTINGS, paperTone, withPaperTone, type PaperTone, type Theme, type MinigameKey, type MinigameSettings, type WordGame } from '@party/contracts';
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
  return (['hangman', 'undercover', 'draw-together'] as const).filter(game => games.has(game));
}
/** Whether the game has a map round (Where in the world?, also one a draw can land on, or Territory): the lobby then preloads the map. */
export function hasMapRound(definition: GameDefinition): boolean {
  if (definition.territory) return true;
  return allStages(definition).some(({ stage }) => stage.kind === 'minigame' && (stage.game === 'where-in-the-world' || (stage.draw ?? []).some(entry => entry.game === 'where-in-the-world')));
}
/**
 * The uploaded fonts of the game's look and of every scene's own look (their ids, at most 40): every screen loads them
 * in the lobby, so a scene with its own font does not arrive in a stand-in font. Fonts are public files; ids say nothing.
 */
export function gameFontsOf(definition: GameDefinition): string[] {
  const ids = new Set<string>();
  const fontsIn = (theme: Theme | undefined) => {
    for (const font of [theme?.font, theme?.headingFont, ...Object.values(theme?.textTypes ?? {}).map(type => type?.font)]) if (font && typeof font !== 'string') ids.add(font.id);
  };
  fontsIn(definition.presentation?.theme);
  for (const { stage } of allStages(definition)) fontsIn(stage.presentation?.theme);
  return [...ids].slice(0, 40);
}
// A room's game version never changes, so what it uses (its word games, a map round, Paper, its fonts) is read once per room.
interface GameUses { wordGames: WordGame[]; mapRound: boolean; paper: PaperTone | null; fonts: string[] }
const usesBySession = new Map<string, GameUses>();
export async function readGameUses(client: PrismaClient, sessionId: string): Promise<GameUses> {
  const known = usesBySession.get(sessionId); if (known) return known;
  const session = await client.gameSession.findUnique({ where: { id: sessionId }, select: { gameVersion: { select: { definition: true } } } });
  const parsed = session ? GameDefinitionSchema.safeParse(session.gameVersion.definition) : null;
  const uses = parsed?.success ? { wordGames: wordGamesOf(parsed.data), mapRound: hasMapRound(parsed.data), paper: paperTone(parsed.data.presentation?.theme), fonts: gameFontsOf(parsed.data) } : { wordGames: [], mapRound: false, paper: null, fonts: [] };
  if (usesBySession.size >= 1000) usesBySession.clear();
  usesBySession.set(sessionId, uses);
  return uses;
}

/**
 * The look's layers (the game's first, then the scene's) with the host's Light or Dark for this room: only a game whose
 * style is Paper has the choice, and a scene with colours of its own keeps them.
 */
export function withRoomTone<T>(themes: T[], paper: PaperTone | null, chosen: PaperTone | undefined): (T | Theme)[] {
  if (!paper || !chosen || chosen === paper) return themes;
  return themes.map((theme, index) => index === 0 ? withPaperTone(theme as Theme, chosen) : theme);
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
