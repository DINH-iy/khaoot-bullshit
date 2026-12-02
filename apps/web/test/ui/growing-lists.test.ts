import { describe, expect, it } from 'vitest';
import { answeredSeats, filterPlayers, lobbyLayout, scoreboardLayout } from '../../src/ui/growing-lists.js';

describe('lobby seats grow with the room', () => {
  it('keeps big seats with a few empty ones up to 12 players, as before', () => {
    expect(lobbyLayout(0)).toEqual({ kind: 'seats', size: 'large', columns: null, empty: 8 });
    expect(lobbyLayout(1)).toEqual({ kind: 'seats', size: 'large', columns: null, empty: 7 });
    expect(lobbyLayout(9)).toMatchObject({ size: 'large', empty: 3 });
    expect(lobbyLayout(12)).toMatchObject({ size: 'large', empty: 4 });
  });
  it('shrinks the seats to 5 and then 6 a row, filling the last row', () => {
    expect(lobbyLayout(13)).toEqual({ kind: 'seats', size: 'medium', columns: 5, empty: 2 });
    expect(lobbyLayout(20)).toEqual({ kind: 'seats', size: 'medium', columns: 5, empty: 0 });
    expect(lobbyLayout(21)).toEqual({ kind: 'seats', size: 'small', columns: 6, empty: 3 });
    expect(lobbyLayout(30)).toEqual({ kind: 'seats', size: 'small', columns: 6, empty: 0 });
  });
  it('turns into a wall of 48 names past 30, with no upper limit', () => {
    expect(lobbyLayout(31)).toEqual({ kind: 'wall', shown: 31, more: 0 });
    expect(lobbyLayout(48)).toEqual({ kind: 'wall', shown: 48, more: 0 });
    expect(lobbyLayout(49)).toEqual({ kind: 'wall', shown: 48, more: 1 });
    expect(lobbyLayout(10_000)).toEqual({ kind: 'wall', shown: 48, more: 9952 });
  });
});

describe('scoreboard and who answered on the shared screen', () => {
  it('shows everyone up to 12, then two columns of 8 and “and N more”; the host always sees everyone', () => {
    expect(scoreboardLayout(12, true)).toEqual({ columns: 1, shown: 12, more: 0 });
    expect(scoreboardLayout(13, true)).toEqual({ columns: 2, shown: 13, more: 0 });
    expect(scoreboardLayout(16, true)).toEqual({ columns: 2, shown: 16, more: 0 });
    expect(scoreboardLayout(40, true)).toEqual({ columns: 2, shown: 16, more: 24 });
    expect(scoreboardLayout(40, false)).toEqual({ columns: 1, shown: 40, more: 0 });
  });
  it('shows up to 18 answer seats, then 17 and a “+N more” seat', () => {
    expect(answeredSeats(18)).toEqual({ shown: 18, more: 0 });
    expect(answeredSeats(19)).toEqual({ shown: 17, more: 2 });
    expect(answeredSeats(40)).toEqual({ shown: 17, more: 23 });
  });
});

describe('finding a player in the host list', () => {
  const players = [{ displayName: 'Nóor', connected: true }, { displayName: 'Bram', connected: false }, { displayName: 'Noah', connected: false }];
  it('matches names without minding case or accents, and can show only those reconnecting', () => {
    expect(filterPlayers(players, 'noor', 'all').map(player => player.displayName)).toEqual(['Nóor']);
    expect(filterPlayers(players, ' NO ', 'all').map(player => player.displayName)).toEqual(['Nóor', 'Noah']);
    expect(filterPlayers(players, '', 'away').map(player => player.displayName)).toEqual(['Bram', 'Noah']);
    expect(filterPlayers(players, 'no', 'away').map(player => player.displayName)).toEqual(['Noah']);
  });
});
