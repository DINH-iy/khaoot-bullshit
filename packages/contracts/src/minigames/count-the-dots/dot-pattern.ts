import { z } from 'zod';
import { chooseNumber, numberChoiceSchema } from '../shared/number-choice.js';
import { RevealEasingSchema } from '../shared/reveal-easing.js';

export const DOT_WIDTH = 800;
export const DOT_HEIGHT = 500;
export const DOT_RADIUS = 11;
export const DOT_VIEW_MIN_SECONDS = 1;
export const DOT_VIEW_MAX_SECONDS = 30;
export const MAX_DOT_GUESS = 999;
// Without an author's count: 20–120 dots, loose enough to read at a glance (owner, 14 Dec 2026; was 50–500).
export const DOT_RANDOM_MIN = 20;
export const DOT_RANDOM_MAX = 120;
export const DOT_COUNT_MAX = 500;
export const DotSettingsSchema = z.strictObject({
  viewSeconds: z.number().int().min(DOT_VIEW_MIN_SECONDS).max(DOT_VIEW_MAX_SECONDS),
  count: numberChoiceSchema(1, DOT_COUNT_MAX).optional(),
  allowOverlap: z.boolean().optional(),
  revealEasing: RevealEasingSchema.optional(),
});
const CELL_SIZE = 100;
const COLUMNS = DOT_WIDTH / CELL_SIZE;
const CELLS = COLUMNS * DOT_HEIGHT / CELL_SIZE;
// The largest dot's radius; dots are drawn at mixed sizes up to it (owner, 14 Dec 2026).
const LARGEST_RADIUS = 15;

/** The grid a dense pattern (more dots than CELLS) is placed on: extra cells leave irregular gaps even at 500 dots. */
function denseGrid(count: number) {
  const slots = Math.ceil(count * 1.25);
  const columns = Math.ceil(Math.sqrt(slots * DOT_WIDTH / DOT_HEIGHT));
  const rows = Math.ceil(slots / columns);
  return { columns, rows, width: DOT_WIDTH / columns, height: DOT_HEIGHT / rows };
}

/**
 * The largest dot of a pattern of `count` dots, as a radius: every dot keeps this far from its cell's edges, so no two
 * dots touch. Full size while the dots have room; smaller in dense patterns, never below DOT_RADIUS. Screens draw dots
 * at mixed sizes up to it.
 */
export function dotRadius(count: number): number {
  if (count <= CELLS) return LARGEST_RADIUS;
  const { width, height } = denseGrid(count);
  return Math.max(DOT_RADIUS, Math.min(LARGEST_RADIUS, Math.floor(Math.min(width, height) / 2) - 1));
}

export const DotPatternSchema = z.array(z.tuple([
  z.number().int().min(DOT_RADIUS).max(DOT_WIDTH - DOT_RADIUS),
  z.number().int().min(DOT_RADIUS).max(DOT_HEIGHT - DOT_RADIUS),
])).min(1).max(DOT_COUNT_MAX);
export type DotPattern = z.infer<typeof DotPatternSchema>;
export const DotGuessSchema = z.number().int().min(0).max(MAX_DOT_GUESS);

function densePattern(count: number, random: (max: number) => number, allowOverlap?: boolean): DotPattern {
  const { columns, rows, width, height } = denseGrid(count);
  const cells = Array.from({ length: columns * rows }, (_, index) => index);
  const dots: DotPattern = []; const radius = dotRadius(count);
  const coordinate = (index: number, size: number) => {
    const low = Math.ceil(index * size + radius);
    const high = Math.floor((index + 1) * size - radius);
    return low + random(high - low + 1);
  };
  while (dots.length < count) {
    const cell = cells.splice(random(cells.length), 1)[0]!;
    const col = cell % columns;
    const y = coordinate(Math.floor(cell / columns), height);
    // A pair shares a boundary between two reserved cells and overlaps by only two units.
    const neighbor = col === columns - 1 ? cell - 1 : cell + 1;
    const pair = allowOverlap && count - dots.length >= 2 && (dots.length === 0 || random(3) === 0)
      ? cells.indexOf(neighbor) : -1;
    if (pair >= 0) {
      cells.splice(pair, 1);
      const x = Math.round(Math.max(col, neighbor % columns) * width);
      dots.push([x - radius + 1, y], [x + radius - 1, y]);
    } else dots.push([coordinate(col, width), y]);
  }
  return dots;
}

/** Unique cells keep groups well apart. A paired cell can overlap by only two units. */
export function createDotPattern(random: (max: number) => number, settings: Pick<z.infer<typeof DotSettingsSchema>, 'count' | 'allowOverlap'> = {}): DotPattern {
  const count = settings.count ? chooseNumber(settings.count, random) : DOT_RANDOM_MIN + random(DOT_RANDOM_MAX - DOT_RANDOM_MIN + 1);
  if (count > CELLS) return densePattern(count, random, settings.allowOverlap);
  const cells = Array.from({ length: CELLS }, (_, index) => index);
  const dots: DotPattern = [];
  while (dots.length < count) {
    const cell = cells.splice(random(cells.length), 1)[0]!;
    // 29–71 within the cell: a pair (two largest dots overlapping by two units) still keeps clear of the next cell.
    const x = (cell % COLUMNS) * CELL_SIZE + 29 + random(43);
    const y = Math.floor(cell / COLUMNS) * CELL_SIZE + 29 + random(43);
    if (settings.allowOverlap && count - dots.length >= 2 && (dots.length === 0 || random(3) === 0)) {
      const horizontal = random(2) === 0; const half = LARGEST_RADIUS - 1;
      dots.push(horizontal ? [x - half, y] : [x, y - half], horizontal ? [x + half, y] : [x, y + half]);
    } else {
      dots.push([x, y]);
    }
  }
  return dots;
}
