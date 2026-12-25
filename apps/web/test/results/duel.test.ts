import { describe, expect, it } from 'vitest';
import type { HeadToHeadView } from '@party/contracts';
import { mapTitle } from '../../src/minigames/where-in-the-world/reveal-title.js';
import { lastMoveMs } from '../../src/results/duel-hold.js';
import type { Stage } from '../../src/results/model.js';
import { outlinePath } from '../../src/results/rounds/duel-pictures.js';
import { duelOver, duelTitle } from '../../src/results/rounds/duel.js';
import { waitingFor } from '../../src/results/waiting.js';

const names = ['Mila', 'Joris'] as const; const pair = ['a', 'b'];
type Duel = NonNullable<Stage['duel']>;
const played = (board: object | null, outcome: HeadToHeadView['outcome'], more: object = {}) => ({ duelistIds: pair, winnerId: outcome?.kind === 'win' ? pair[outcome.seat] : null, contest: board ? { kind: 'game', view: { outcome, board } } : { kind: 'host' }, ...more }) as unknown as Duel;
const win = (seat: 0 | 1, reason: 'played' | 'resigned' = 'played') => ({ kind: 'win', seat, reason }) as const;
const stage = (duel: Duel) => ({ kind: 'duel', duel }) as unknown as Stage;
const pool = (ending: string, frames = 0) => ({ game: 'eight-ball', ending, motion: Array(frames).fill([]) });

describe('what a duel\'s result says', () => {
  it('tells how the game was won', () => {
    expect(duelTitle(played({ game: 'rps', last: { picks: ['scissors', 'paper'] } }, win(0)), names, 0)).toBe('Scissors beat paper!');
    expect(duelTitle(played({ game: 'tictactoe', line: [0, 1, 2] }, win(1)), names, 1)).toBe('Three in a row!');
    expect(duelTitle(played({ game: 'chess' }, win(1)), names, 1)).toBe('Checkmate!');
    expect(duelTitle(played({ game: 'country-duel', country: 'ITA' }, win(0)), names, 0)).toBe('Mila knows Italy');
  });
  it('never says the 8 went down or checkmate when that did not happen', () => {
    expect(duelTitle(played(pool('early'), win(1)), names, 1)).toBe('Joris wins');
    expect(duelTitle(played({ game: 'chess' }, win(0, 'resigned')), names, 0)).toBe('Joris gives up');
    // The host named the winner of a match that ran out of time, or of a drawn one.
    expect(duelTitle(played(pool('clean'), null), names, 0)).toBe('Mila wins');
    expect(duelTitle(played({ game: 'chess' }, { kind: 'draw' }), names, 1)).toBe('Joris wins');
  });
  it('calls a draw a draw', () => expect(duelTitle(played(null, null), names, null)).toBe('A draw!'));
});

describe('when a duel is over', () => {
  it('waits for the host after a pool match that ran out of time', () => {
    expect(duelOver(stage(played(pool('clean'), { kind: 'draw' }, { poolTie: true })))).toBe(false);
    expect(duelOver(stage(played(pool('clean'), { kind: 'draw' }, { poolTie: true, tie: true })))).toBe(true);
  });
  it('is not over for a tryout or without a pair', () => {
    expect(duelOver(stage(played(null, null, { winnerId: 'a', practicePlayerId: 'a' })))).toBe(false);
    expect(duelOver(stage(played(null, null, { duelistIds: null, winnerId: 'a' })))).toBe(false);
  });
  it('lets the last shot roll out first, and goes on at once when somebody gave up', () => {
    expect(lastMoveMs(stage(played(pool('clean', 181), win(0))))).toBeGreaterThan(4600);
    expect(lastMoveMs(stage(played({ game: 'chess' }, win(0, 'resigned'))))).toBe(0);
    expect(lastMoveMs(stage(played(null, null, { winnerId: 'a' })))).toBe(0);
  });
});

it('draws a country with the land next to it, without far islands', () => {
  const square = (x: number, y: number, size: number) => [[[x, y], [x + size, y], [x + size, y + size], [x, y + size]]];
  const path = (rings: number[][][][]) => outlinePath(rings.map(ring => ring[0]!)).split('M').length - 1;
  expect(path([square(0, 0, 10), square(11, 0, 5)])).toBe(2);
  expect(path([square(0, 0, 10), square(60, 40, 5)])).toBe(1);
});

describe('waiting', () => {
  const game = (minigame: object, more: object = {}) => waitingFor({ kind: 'minigame', minigame, ...more } as unknown as Stage);
  it('asks for players only when the game has too few', () => {
    expect(game({ game: 'undercover', undercover: { view: { tooFew: true } } })).toBe('players');
    expect(game({ game: 'undercover', undercover: { view: { tooFew: false } } })).toBe(null);
    expect(game({ game: 'tap-race' })).toBe(null);
  });
  it('shows the teams until Pass the pencil starts', () => {
    expect(game({ game: 'relay-drawing', startsAt: null }, { teams: { forming: false } })).toBe('host');
    expect(game({ game: 'relay-drawing', startsAt: null }, { teams: { forming: true } })).toBe(null);
    expect(game({ game: 'relay-drawing', startsAt: '2026-01-01T00:00:00Z' }, { teams: { forming: false } })).toBe(null);
  });
});

it('says who was closest on the map', () => {
  const rows = (...ranks: (number | null)[]) => ranks.map((rank, index) => ({ name: ['Mila', 'Joris', 'Sam', 'Noor'][index]!, rank }));
  expect(mapTitle(rows(5, 9, null), false)).toBe('Mila was closest');
  expect(mapTitle(rows(0, 0, 0, 4), true)).toBe('Three of you were spot on');
  expect(mapTitle(rows(5, 5), false)).toBe('A tie!');
  expect(mapTitle(rows(null), false)).toBe('Nobody guessed');
});
