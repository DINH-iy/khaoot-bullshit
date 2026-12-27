// Where everything on the quiz board stands (page 70), in board units of 1440 × 810, for any number of categories, rows
// and players. No pictures and no DOM: tested with numbers.

export interface Box { x: number; y: number; width: number; height: number }
const LEFT = 64; const WIDTH = 1312; const TOP = 210; const HEIGHT = 474;

/** The board from 1 × 1 to 8 × 8: every column and row the same, the numbers as big as the longest one allows. */
export function boardGrid(columns: number, rows: number, digits: number) {
  const gap = Math.max(columns, rows) > 6 ? 10 : 14; const width = (WIDTH - gap * (columns - 1)) / columns; const height = (HEIGHT - gap * (rows - 1)) / rows;
  const x = (column: number) => LEFT + column * (width + gap);
  // `most`: what the number may never pass, also with larger room text.
  const most = Math.min(height * .8, (width - 16) / (digits * .62));
  return { width, height, face: Math.round(Math.min(54, height * .78, width * .6)), number: Math.min(50, height * .6, most), most,
    head: (column: number): Box => ({ x: x(column), y: 104, width, height: 92 }),
    square: (column: number, row: number): Box => ({ x: x(column), y: TOP + row * (height + gap), width, height }) };
}

export type Strip = { kind: 'names' | 'teams' | 'chips'; width: number; gap: number; shown: number; faces: number };
/** The points under the board: up to four players or teams by name, then faces with their points, then “+24 more”. */
export function strip(count: number, teams: boolean): Strip {
  const share = (gap: number) => (WIDTH - gap * (count - 1)) / Math.max(1, count);
  if (teams && count <= 4) return { kind: 'teams', width: share(20), gap: 20, shown: count, faces: count <= 2 ? 4 : 0 };
  if (count <= 4) return { kind: 'names', width: Math.min(646, share(20)), gap: 20, shown: count, faces: 0 };
  if (count <= 7) return { kind: 'chips', width: share(10), gap: 10, shown: count, faces: 0 };
  return { kind: 'chips', width: 180, gap: 10, shown: 6, faces: 0 };
}

/** The cards of the last question: up to six next to each other, else the six around the one that is open. */
export function cardsShown(total: number, at: number) {
  const count = Math.min(6, total); const gap = count > 4 ? 20 : 37;
  return { count, gap, from: Math.max(0, Math.min(at - 4, total - count)), width: Math.min(300, (WIDTH - gap * (count - 1)) / Math.max(1, count)) };
}

/** Everybody's face under a question: big for a few, one row of small ones for 30, two rows for more. */
export function facesRow(count: number) {
  if (count <= 12) return { top: 694, height: 96, size: 84, gap: 26, faded: .28 };
  const gap = count > 20 ? 8 : 14; const rows = count > 30 ? 2 : 1; const each = Math.ceil(count / rows);
  return { top: 704, height: 80, size: Math.min(rows === 2 ? 36 : 72, (WIDTH - gap * (each - 1)) / each), gap, faded: .45 };
}
