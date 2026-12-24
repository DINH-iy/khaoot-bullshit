import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../src/game/definition.js';
import { hasMapRound, wordGamesOf } from '../../src/game/room-settings.js';

const game = (stages: object[]) => parseDefinition({ formatVersion: 2, title: 'Words', startNodeKey: 'n0', edges: stages.slice(1).map((_, index) => ({ key: `e${index}`, from: `n${index}`, to: `n${index + 1}` })),
  nodes: stages.map((stage, index) => ({ key: `n${index}`, stages: [{ key: 'main', durationMs: 60_000, ...stage }] })) });

// The host's *Your words for this room* is offered only when the game can play Hangman or Undercover (owner, 21 Dec 2026).
describe('which word games a game can play', () => {
  it('finds Hangman and Undercover as scenes, and as games a minigame draw can land on', () => {
    expect(wordGamesOf(game([{ kind: 'minigame', prompt: 'Guess it', game: 'hangman' }]))).toEqual(['hangman']);
    expect(wordGamesOf(game([{ kind: 'minigame', prompt: 'Draw one', game: 'tap-race', draw: [{ game: 'tap-race' }, { game: 'undercover' }] }]))).toEqual(['undercover']);
    expect(wordGamesOf(game([{ kind: 'minigame', prompt: 'A', game: 'undercover' }, { kind: 'minigame', prompt: 'B', game: 'hangman' }]))).toEqual(['hangman', 'undercover']);
  });
  it('finds none in a game without them', () => {
    expect(wordGamesOf(game([{ kind: 'minigame', prompt: 'Tap!', game: 'tap-race' }]))).toEqual([]);
  });
});

// Every screen preloads the map in the lobby when the game has a map round; other games never fetch it.
describe('whether a game has a map round', () => {
  it('finds Where in the world? as a scene and as a game a draw can land on', () => {
    expect(hasMapRound(game([{ kind: 'minigame', prompt: 'Where?', game: 'where-in-the-world' }]))).toBe(true);
    expect(hasMapRound(game([{ kind: 'minigame', prompt: 'Draw one', game: 'tap-race', draw: [{ game: 'tap-race' }, { game: 'where-in-the-world' }] }]))).toBe(true);
  });
  it('finds none in a game without one', () => {
    expect(hasMapRound(game([{ kind: 'minigame', prompt: 'Tap!', game: 'tap-race' }]))).toBe(false);
  });
});
