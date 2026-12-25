// Where everybody stands in the small moments (page 65), in board units (1440 × 810). No DOM: tested with numbers.

/** How much smaller a row of these widths gets to fit beside each other. */
export function rowScale(widths: readonly number[], gap: number, width = 1312): number {
  const wide = widths.reduce((sum, item) => sum + item, 0) + gap * Math.max(0, widths.length - 1);
  return wide > 0 ? Math.min(1, width / wide) : 1;
}

export interface Cell { width: number; height: number; gapX: number; gapY: number }
export interface Grid { scale: number; perRow: number; shown: number; more: number }
/** Everybody in equal cells: as big as fits, up to `most` times the board's cell, never under `least`; what does not fit is counted. */
export function gridOf(count: number, width: number, height: number, cell: Cell, most: number, least: number): Grid {
  const across = (scale: number) => Math.floor((width + 2 + cell.gapX * scale) / ((cell.width + cell.gapX) * scale));
  const down = (scale: number, high = height) => Math.floor((high + 1 + cell.gapY * scale) / ((cell.height + cell.gapY) * scale));
  for (let scale = most; scale >= least; scale = Math.round((scale - .02) * 100) / 100) {
    const perRow = across(scale); if (perRow > 0 && perRow * down(scale) >= count) return { scale, perRow, shown: count, more: 0 };
  }
  // The last line says how many more there are.
  const perRow = Math.max(1, across(least)); const shown = Math.min(count, perRow * Math.max(1, down(least, height - 40)));
  return { scale: least, perRow, shown, more: count - shown };
}

/** So many people stand big beside each other; more stand in rows. */
export const BIG_ROW = { right: 6, points: 6, tie: 6, team: 8 } as const;
/** With fewer people the cells may be bigger than on the board with 21 (right) or 30 (points) players. */
export const roomy = (count: number, onBoard: number, most: number) => Math.min(most, Math.max(1, onBoard / Math.max(1, count)));
/** The dots of how far the game is: with more scenes than this a line that fills. */
export const MOST_DOTS = 12;
/** The answer colour of a second: 3, 2, 1 as on the board (the first, second and fourth), and on from there in a longer count. */
export const countTint = (second: number) => [4, 2, 1, 3][(Math.max(1, second) - 1) % 4]!;
