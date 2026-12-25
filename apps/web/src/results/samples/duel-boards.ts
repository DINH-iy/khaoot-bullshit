const COUNTRIES: Record<string, string> = { cduel: 'FRA', cduelNOR: 'NOR', cduelUSA: 'USA', cduelIDN: 'IDN', cduelNLD: 'NLD', cduelRUS: 'RUS', cduelCHL: 'CHL' };
/** The end of a duel's game; `far` a chess mate from the other side of the board. */
export function duelBoard(game: string, how: string): Record<string, unknown> | null {
  const swap = how === 'swap';
  if (game === 'rps') return { game, firstTo: 2, wins: swap ? [0, 2] : [2, 0], round: 2, picked: [false, false], yourPick: null, last: { picks: swap ? ['scissors', 'rock'] : how === 'paper' ? ['paper', 'rock'] : how === 'scissors' ? ['scissors', 'paper'] : ['rock', 'scissors'], winner: swap ? 1 : 0 } };
  if (game === 'ttt') return how === 'draw' ? { game: 'tictactoe', cells: [0, 1, 0, 0, 1, 1, 1, 0, 0], line: null } : swap ? { game: 'tictactoe', cells: [0, 1, 0, null, 1, 0, null, 1, null], line: [1, 4, 7] } : { game: 'tictactoe', cells: [0, 1, null, 1, 0, null, null, null, 0], line: [0, 4, 8] };
  if (game === 'chess') return { game, check: how !== 'resign', legal: [], moves: 32, ...(how === 'far' ? { fen: '3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', lastMove: { from: 'd1', to: 'd8' } } : { fen: 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', lastMove: { from: 'h5', to: 'f7' } }) };
  if (game === 'creature') return { game: 'creature-duel', teams: [[{ kind: 'emberwing', hp: 15 }], [{ kind: 'reedrunner', hp: 0 }]].slice(0, 2), active: [0, 0], last: 'surge', moves: [], guards: [false, false] };
  if (game === 'pool') return { game: 'eight-ball', balls: [[0, 520, 250], [3, 200, 120], [11, 300, 300], [14, 640, 90]], solids: 0, ballInHand: false, foul: false, shot: 20, eightPocket: 2, ending: how === 'early' ? 'early' : 'clean', motion: [] };
  if (COUNTRIES[game]) return { game: 'country-duel', map: 'europe', country: COUNTRIES[game], firstTo: 3, wins: swap ? [1, 3] : [3, 1], number: 4, question: null, seconds: 20, opensInMs: 0, leftMs: 0, answered: [false, false], yourValue: null, last: null };
  return null;
}
