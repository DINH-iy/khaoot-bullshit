import { describe, expect, it } from 'vitest';
import { quickPicks } from '../../src/side-games/side-history.js';

const GAMES = ['slots', 'blackjack', 'roulette', 'coin'] as const;

describe('the lobby’s quick picks', () => {
  it('starts with the games in their usual order when nothing was played', () => {
    expect(quickPicks(GAMES, {}).map(pick => [pick.game, pick.reason])).toEqual([['slots', 'new'], ['blackjack', 'new'], ['roulette', 'new']]);
  });

  it('puts the last played first, then the most played of the rest, then the next most played', () => {
    const history = { slots: { count: 14, last: 100 }, blackjack: { count: 6, last: 50 }, roulette: { count: 2, last: 300 }, coin: { count: 1, last: 10 } };
    expect(quickPicks(GAMES, history).map(pick => [pick.game, pick.reason, pick.count])).toEqual([['roulette', 'last', 2], ['slots', 'most', 14], ['blackjack', 'count', 6]]);
  });

  it('never shows a game twice and fills up with games not played yet', () => {
    const history = { coin: { count: 3, last: 5 } };
    expect(quickPicks(GAMES, history).map(pick => pick.game)).toEqual(['coin', 'slots', 'blackjack']);
  });

  it('ignores games that are no longer offered', () => {
    expect(quickPicks(['slots'] as const, { packs: { count: 9, last: 9 } }).map(pick => pick.game)).toEqual(['slots']);
  });
});
