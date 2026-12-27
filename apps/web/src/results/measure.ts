// Every size on a result screen (page 60) is worked out here, in board units (1440 × 810), from the number of players and
// the room there is. No pictures and no DOM: tested with numbers (test/results/measure.test.ts).

export const BOARD = { width: 1440, height: 810, left: 64, right: 1376, bottom: 760 } as const;
/** A face is never smaller than this. */
export const SMALLEST_FACE = 40;
/** Up to so many players a line, lanes, cards and rows still name everyone. */
export const FEW = { line: 12, lanes: 5, works: 4, rows: 5, angle: 5, graph: 4, roulette: 4 } as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Places things of one width along a line: each as near its own spot as it can, `gap` apart at least, between `min` and
 * `max`. Things that would touch become one group around the middle of their spots. `spots` in rising order.
 */
export function spread(spots: readonly number[], gap: number, min: number, max: number): number[] {
  if (!spots.length) return [];
  const step = spots.length > 1 ? Math.min(gap, (max - min) / (spots.length - 1)) : gap;
  const groups: { sum: number; count: number }[] = [];
  const start = (group: { sum: number; count: number }) => clamp(group.sum / group.count - (group.count - 1) * step / 2, min, max - (group.count - 1) * step);
  for (const spot of spots) {
    groups.push({ sum: spot, count: 1 });
    while (groups.length > 1 && start(groups.at(-2)!) + groups.at(-2)!.count * step > start(groups.at(-1)!)) { const last = groups.pop()!; groups.at(-1)!.sum += last.sum; groups.at(-1)!.count += last.count; }
  }
  return groups.flatMap(group => Array.from({ length: group.count }, (_, index) => start(group) + index * step));
}

const NICE = [1, 2, 2.5, 5, 10];
/** The round number nearest above a tenth of `span`: what a scale is rounded to. */
function niceStep(span: number) { const power = 10 ** Math.floor(Math.log10(span / 10)); return NICE.find(nice => nice * power >= span / 10)! * power; }

export interface Scale { from: number; to: number }
/**
 * The scale of a line: the right spot and at least the closest 80% of the answers, with some room beside them and round
 * ends. An answer far outside (more than three times as far off as those) stands at the end instead of squeezing the rest.
 */
export function scaleFor(values: readonly number[], target: number, floor = -Infinity): Scale {
  const off = values.map(value => Math.abs(value - target)).sort((a, b) => a - b);
  const most = off[Math.max(0, Math.ceil(off.length * .8) - 1)] ?? 0;
  const kept = values.filter(value => Math.abs(value - target) <= Math.max(most * 3, 0));
  const low = Math.min(target, ...kept); const high = Math.max(target, ...kept);
  const span = high - low || Math.abs(target) * .2 || 1; const step = niceStep(span);
  const from = Math.max(floor, Math.round((low - span * .22) / step) * step); const to = Math.round((high + span * .22) / step) * step;
  return { from: Math.min(from, low), to: Math.max(to, high) };
}
/** The same on both sides of the right spot, which stands in the middle (Stop the clock): how far the scale reaches. */
export function reachFor(values: readonly number[], target: number, least: number): number {
  const off = values.map(value => Math.abs(value - target)).sort((a, b) => a - b); const most = off[Math.max(0, Math.ceil(off.length * .8) - 1)] ?? 0;
  return Math.max(least, 1.82 * Math.max(0, ...off.filter(value => value <= most * 3)));
}
export const along = (value: number, scale: Scale, from: number, to: number) => from + clamp((value - scale.from) / (scale.to - scale.from || 1), 0, 1) * (to - from);

/** The people hanging above a line: how far apart and how big, 200 units apart up to six, 99 with twelve. */
export function hanging(count: number) {
  const gap = Math.min(200, 1089 / Math.max(1, count - 1)); const share = clamp((gap - 99) / 61, 0, 1);
  const size = (small: number, large: number) => Math.round(small + (large - small) * share);
  return { gap, face: size(76, 108), winner: size(95, 135), name: size(19, 26), value: size(17, 23), pill: size(24, 33) };
}

/** Faces in a box, as big as they fit: rows wrap; what does not fit at the smallest size is counted (`more`). */
export function fitFaces(count: number, width: number, height: number, { largest = 88, gap = 8, smallest = SMALLEST_FACE }: { largest?: number; gap?: number; smallest?: number } = {}) {
  const holds = (size: number) => Math.max(0, Math.floor((width + gap) / (size + gap))) * Math.max(0, Math.floor((height + gap) / (size + gap)));
  let size = largest; while (size > smallest && holds(size) < count) size -= 1;
  // The line “and 12 more” takes a row of its own.
  const shown = holds(size) >= count ? count : Math.max(0, holds2(size, width, height - 34, gap));
  return { size, shown, more: count - shown, perRow: Math.max(1, Math.floor((width + gap) / (size + gap))) };
}
const holds2 = (size: number, width: number, height: number, gap: number) => Math.floor((width + gap) / (size + gap)) * Math.max(1, Math.floor((height + gap) / (size + gap)));

/** Named people in a side: 150 with one or two, smaller as it fills; null when only faces fit. */
export function fitNamed(count: number, width: number, height: number, withPoints: boolean, largest = 150) {
  for (const { face, gap, name, pill } of [...(largest > 150 ? [{ face: largest, gap: 34, name: 28, pill: 36 }] : largest < 150 ? [{ face: largest, gap: 18, name: 26, pill: 30 }] : []), { face: 150, gap: 34, name: 28, pill: 36 }, { face: 112, gap: 18, name: 22, pill: 28 }, { face: 92, gap: 16, name: 20, pill: 26 }].filter(size => size.face <= Math.max(largest, 92))) {
    const perRow = Math.floor((width + gap) / (face + gap)); const tall = face + 6 + name * 1.15 + (withPoints ? 4 + pill : 0);
    if (perRow > 0 && (face < 150 || count <= 2) && Math.ceil(count / perRow) * (tall + 18) - 18 <= height) return { face, gap, name, pill };
  }
  return null;
}

/** Under a line, with many players: columns of small faces under their spots. A full column spills into the one beside it. */
export const PILE = { left: 306, right: 1384, top: 538, face: 46, column: 48, rows: 6 } as const;
export function pilesUnder(spots: readonly number[]): { places: { x: number; y: number }[]; more: number } {
  const columns = Math.floor((PILE.right - PILE.left) / PILE.column); const filled = Array<number>(columns).fill(0);
  const at = spots.map(spot => {
    const own = clamp(Math.floor((spot - PILE.left) / PILE.column), 0, columns - 1);
    for (let away = 0; away < columns; away++) for (const column of away ? [own - away, own + away] : [own]) {
      if (column >= 0 && column < columns && filled[column]! < PILE.rows) return { column, row: filled[column]!++ };
    }
    return null;
  });
  const tallest = Math.max(1, ...filled); const step = Math.min(PILE.face, (BOARD.bottom - PILE.top - PILE.face) / Math.max(1, tallest - 1));
  const places = at.flatMap(spot => spot ? [{ x: PILE.left + 1 + spot.column * PILE.column, y: PILE.top + spot.row * step }] : []);
  return { places, more: at.length - places.length };
}

/** Lanes: up to five of one height around the same middle; with more players five thin ones and the others in one box. */
/** With `foot` the lanes stay clear of a row of faces under them (teams on top, every player below). */
export function lanes(count: number, teams = false, foot = false) {
  const many = !teams && count > FEW.lanes; const shown = many ? FEW.lanes : count;
  if (many) { const two = count - shown > 26; const height = two ? 72 : 76; const step = two ? 86 : 94;
    return { shown, height, tops: Array.from({ length: shown }, (_, index) => (two ? 232 : 240) + index * step), base: 50, longest: 940, rest: two ? { top: 664, height: 96 } : { top: 694, height: 66 } }; }
  const gap = teams ? (count > 2 ? 18 : 26) : 18; const height = teams ? Math.min(150, (foot ? 440 : 526) / Math.max(1, count) - gap + gap / Math.max(1, count)) : Math.min(116, 540 / Math.max(1, count) - gap);
  const top = (foot ? 440 : 496) - (count * height + (count - 1) * gap) / 2;
  return { shown, height, tops: Array.from({ length: shown }, (_, index) => top + index * (height + gap)), base: teams ? 175 : 89, longest: teams ? 1012 : 971, rest: foot ? { top: 684, height: 76 } : null };
}
/** A lane's bar: always long enough for the name and the face on it. */
export const barLength = (share: number, lane: { base: number; longest: number; height: number }) => Math.round(Math.max(lane.height * 3.2, lane.base + (lane.longest - lane.base) * clamp(share, 0, 1)));

/**
 * A team's bar with its players on it: a short bar (no result) grows until the name and the faces fit beside each other,
 * up to 60% of the longest; faces that still do not fit are counted.
 */
export function teamLane(bar: number, longest: number, members: number, face: number, name: { letters: number; size: number }) {
  const words = 30 + Math.max(80, Math.min(name.letters, 14) * name.size * .62) + 16; const wide = (shown: number) => Math.max(0, shown - 1) * (face - 16) + (shown ? face : 0) + (members > shown ? 60 : 0);
  let shown = Math.min(8, members); const grown = Math.ceil(Math.max(bar, Math.min(words + wide(shown) + 18, longest * .6)));
  while (shown > 1 && words + wide(shown) + 18 > grown) shown -= 1;
  return { bar: grown, shown, more: members - shown, wide: wide(shown) };
}

/** Your own work: up to four cards, the winner's biggest. The same place has the same size. */
export function works(places: readonly number[], hangman = false) {
  const table = hangman ? { sizes: [330, 270, 250, 230], gaps: [70, 56, 54], bottom: 620, lefts: [100, 500, 826, 1130] } : { sizes: [380, 290, 260, 230], gaps: [56, 46, 46], bottom: 600, lefts: [64, 500, 836, 1142] };
  const sizes = places.map(place => table.sizes[clamp(place, 1, 4) - 1]!); const gaps = places.slice(1).map((_, index) => table.gaps[index] ?? 46);
  const gapSum = gaps.reduce((sum, gap) => sum + gap, 0); const share = Math.min(1, (BOARD.right - BOARD.left - gapSum) / sizes.reduce((sum, size) => sum + size, 0));
  const whole = sizes.reduce((sum, size) => sum + size * share, gapSum);
  const exact = places.length === 4 && places.every((place, index) => place === index + 1);
  let left = 720 - whole / 2;
  return sizes.map((size, index) => { const x = exact ? table.lefts[index]! : left; const scaled = size * share; left += scaled + (gaps[index] ?? 0); return { x, y: table.bottom - scaled, size: scaled }; });
}
/** The wall with everyone's work beside the first three. */
export function wall(count: number) {
  const area = { left: 752, top: 206, width: 636, height: 554 };
  for (let columns = 4; columns <= 10; columns++) {
    const step = area.width / columns; const rows = Math.floor((area.height + step * .13) / step);
    if (rows * columns >= count || columns === 10) { const shown = rows * columns >= count ? count : rows * columns - 1;
      return { ...area, columns, step, card: Math.round(step * .868), face: Math.max(SMALLEST_FACE, Math.round(step * .396)), shown, more: count - shown }; }
  }
  throw new Error('unreachable');
}

/** Rows (Clap the beat, Drive the bus): up to five, around the same middle. */
export function rows(count: number) {
  const height = Math.min(123, (540 - 16 * (count - 1)) / Math.max(1, count)); const top = 486 - (count * height + (count - 1) * 16) / 2;
  return { height, scale: height / 123, tops: Array.from({ length: count }, (_, index) => top + index * (height + 16)) };
}

/** Piles: at most six columns, each with everyone who had the same. All faces the same size, so a pile's height says how many. */
export function piles(counts: readonly number[], top = 206) {
  const width = (BOARD.right - BOARD.left) / Math.max(1, counts.length); const height = 640 - top;
  const fits = counts.map(count => fitFaces(count, width - 24, height, { largest: 80, gap: 4 })); const size = Math.min(80, ...fits.map(fit => fit.size));
  const perRow = Math.max(1, Math.floor((width - 24 + 4) / (size + 4))); const most = perRow * Math.floor((height - 34 + 4) / (size + 4)); const all = perRow * Math.floor((height + 4) / (size + 4));
  return { size, width, top, height, columns: counts.map((count, index) => ({ x: BOARD.left + index * width, shown: count <= all ? count : most, more: count <= all ? 0 : count - most })) };
}
/**
 * Which values share a pile: every value that earned points on its own, the others in equal steps, at most `most` piles.
 * `values`: the different results, best first; whole numbers.
 */
export function pileRanges(values: readonly number[], alone: (value: number) => boolean, most = 6): { from: number; to: number }[] {
  if (values.length <= most) return values.map(value => ({ from: value, to: value }));
  const single = values.filter(alone).slice(0, most - 2); const rest = values.slice(values.indexOf(single.at(-1)!) + 1);
  const heads = values.slice(0, values.length - rest.length).slice(0, most - 2); const tail = values.slice(heads.length);
  const left = most - heads.length; const low = Math.min(...tail); const high = Math.max(...tail); const step = Math.ceil((high - low + 1) / left);
  const up = tail[0]! < tail.at(-1)!;
  // The last pile stops at the last result there is: never “-1–0”.
  const ranges = Array.from({ length: left }, (_, index) => up ? { from: low + index * step, to: Math.min(high, low + index * step + step - 1) } : { from: Math.max(low, high - index * step - step + 1), to: high - index * step });
  return [...heads.map(value => ({ from: value, to: value })), ...ranges.filter(range => tail.some(value => value >= range.from && value <= range.to))];
}

/** Lucky doors: the doors side by side, narrower as there are more. */
export function doors(count: number, crowded: boolean) {
  const gap = crowded ? 22 : 40; const width = Math.min(crowded ? 300 : 278, (1312 - gap * (count - 1)) / count);
  const left = 720 - (count * width + (count - 1) * gap) / 2;
  return { width, lefts: Array.from({ length: count }, (_, index) => left + index * (width + gap)), top: crowded ? 206 : 220, height: crowded ? 380 : 360, edge: Math.min(crowded ? 40 : 44, width * .16), number: Math.min(crowded ? 104 : 120, width * .42) };
}

/** Match the Angle: people around the half circle at their own angle, pushed apart; small faces inside it, inwards along theirs. */
export function around(angles: readonly number[]): { x: number; y: number }[] {
  const order = angles.map((angle, index) => ({ angle: clamp(angle, 0, 180), index })).sort((a, b) => a.angle - b.angle);
  // Up to three on the right stay clear of the title, which stands at the top left.
  const right = order.filter(entry => entry.angle < 95).map(entry => entry.angle); const left = order.slice(right.length).map(entry => entry.angle);
  const spots = right.length <= 3 && left.length <= 2 ? [...spread(right, 27, 14, 82.4), ...spread(left, 27, 109.4, 160)] : spread(order.map(entry => entry.angle), 27, 14, 160); const result: { x: number; y: number }[] = [];
  order.forEach((entry, at) => { const turn = spots[at]! * Math.PI / 180; const x = 720 + 555 * Math.cos(turn); const y = 716 - 524 * Math.sin(turn);
    // The title stands at the top left.
    result[entry.index] = { x, y: x < 690 ? Math.max(y, 268) : y }; });
  return result;
}
export function insideArc(angles: readonly number[]): { places: { x: number; y: number }[]; more: number } {
  const turn = 7.2; const columns = 25; const rows = 5; const filled = Array<number>(columns).fill(0);
  const at = angles.map(angle => { const own = clamp(Math.floor(angle / turn), 0, columns - 1);
    for (let away = 0; away < columns; away++) for (const column of away ? [own - away, own + away] : [own]) if (column >= 1 && column < columns - 1 && filled[column]! < rows) return { column, row: filled[column]!++ };
    return null; });
  const places = at.flatMap(spot => { if (!spot) return []; const angle = (spot.column + .5) * turn * Math.PI / 180; const radius = 366 - spot.row * 50; return [{ x: 720 + radius * Math.cos(angle), y: 740 - radius * Math.sin(angle) }]; });
  return { places, more: at.length - places.length };
}

/** Match the Angle past 180°: the whole circle, with the named people in a column on the side of their angle. */
export const DIAL = { x: 720, y: 448, r: 225, left: 412, right: 1028, top: 260, bottom: 690 } as const;
export function besideDial(angles: readonly number[]): { x: number; y: number }[] {
  const all = angles.map((angle, index) => ({ index, across: Math.cos(angle * Math.PI / 180), y: DIAL.y - DIAL.r * 1.2 * Math.sin(angle * Math.PI / 180) })); const result: { x: number; y: number }[] = [];
  for (const x of [DIAL.left, DIAL.right]) { const side = all.filter(entry => entry.across < 0 === (x === DIAL.left)).sort((a, b) => a.y - b.y); spread(side.map(entry => entry.y), 107, DIAL.top, DIAL.bottom).forEach((y, at) => { result[side[at]!.index] = { x, y }; }); }
  return result;
}
/** Everyone else as small faces inside the circle, as near their own angle as there is room. */
export function insideDial(angles: readonly number[]): { places: { x: number; y: number }[]; more: number } {
  const places: { x: number; y: number }[] = [];
  const free = (angle: number) => { for (let turn = 0; turn <= 180; turn += 4) for (const way of turn ? [turn, -turn] : [0]) for (const radius of [195, 148, 101]) {
    const spot = { x: DIAL.x + radius * Math.cos((angle + way) * Math.PI / 180), y: DIAL.y - radius * Math.sin((angle + way) * Math.PI / 180) };
    if (places.every(place => Math.hypot(place.x - spot.x, place.y - spot.y) >= 46)) return spot; } return null; };
  for (const angle of angles) { const spot = free(angle); if (spot) places.push(spot); }
  return { places, more: angles.length - places.length };
}

/** When each person comes in, in seconds: from last to first, the winner at the end; never longer than 2.5 seconds in all. */
export function arrival(rank: number, count: number, from = .4): number {
  const step = Math.min(count > 12 ? .03 : .16, 1.6 / Math.max(1, count)); return Math.round((from + (count - 1 - rank) * step) * 1000) / 1000;
}

/** Columns of one width side by side, at most `largest` wide, around the middle. */
export function columns(count: number, gap: number, largest: number) {
  const width = Math.min(largest, (BOARD.right - BOARD.left - gap * (count - 1)) / Math.max(1, count)); const left = 720 - (count * width + (count - 1) * gap) / 2;
  return { width, lefts: Array.from({ length: count }, (_, index) => left + index * (width + gap)) };
}

/** Named people standing on an answer, as big as they fit; null when only faces do. */
export function standing(count: number, width: number, height: number) {
  for (const size of [{ face: 150, gap: 38, name: 28, pill: 36 }, { face: 110, gap: 30, name: 24, pill: 30 }, { face: 92, gap: 24, name: 20, pill: 24 }]) {
    const perRow = Math.max(1, Math.floor((width + size.gap) / (size.face + size.gap))); const tall = size.face + 6 + size.name * 1.15 + 4 + size.pill;
    if (Math.ceil(count / perRow) * (tall + 18) - 18 <= height) return size;
  }
  return null;
}

/** How big the letters of a text of any length can be in its box: guessed from the average width of a letter, never under `smallest`. */
export function fitText(words: string, width: number, height: number, largest: number, smallest = 16): number {
  const { length } = words; const longest = Math.max(1, ...words.split(/[\s-]+/).map(word => word.length)); largest = Math.max(smallest, Math.min(largest, width / (longest * .62)));
  for (let size = largest; size > smallest; size -= 1) { const line = Math.max(1, Math.floor(width / (size * .54))); if (Math.ceil(length * 1.08 / line) * size * 1.2 <= height) return size; }
  return smallest;
}

/** Equal cards over the whole screen (nobody won): `shape` is how much wider than high a card should be. What does not fit is counted. */
export function cards(count: number, shape: number, least = 120, area = { left: 64, top: 206, width: 1312, height: 544 }) {
  const gap = count > 12 ? 12 : count > 6 ? 18 : 26; let best = { columns: 1, rows: 1, width: 0, height: 0 };
  for (let across = 1; across <= Math.max(1, count); across++) {
    const down = Math.ceil(count / across); const wide = (area.width - gap * (across - 1)) / across; const high = (area.height - gap * (down - 1)) / down;
    const width = Math.min(wide, high * shape); if (width > best.width) best = { columns: across, rows: down, width, height: width / shape };
  }
  if (best.width < least) { const across = Math.floor((area.width + gap) / (least + gap)); const down = Math.floor((area.height + gap) / (least / shape + gap)); best = { columns: across, rows: down, width: least, height: least / shape }; }
  const holds = best.columns * best.rows; const shown = count <= holds ? count : holds - 1; const used = Math.ceil(shown / best.columns); const top = area.top + (area.height - used * best.height - (used - 1) * gap) / 2;
  return { ...best, shown, more: count - shown, places: Array.from({ length: shown }, (_, index) => { const row = Math.floor(index / best.columns); const inRow = Math.min(best.columns, shown - row * best.columns);
    return { x: 720 - (inRow * best.width + (inRow - 1) * gap) / 2 + index % best.columns * (best.width + gap), y: top + row * (best.height + gap) }; }) };
}
