// Who stands where while people play (canvas page 64), in board units (1440 × 810). No DOM: tested with numbers.

/** Up to so many players everybody stands at the top; with more, only who is still busy, up to `BUSY` of them, behind the count. */
export const EVERYBODY = 16; export const BUSY = 12;
export interface Seated { key: string; done: boolean }
/** The players at the top: everybody with a tick, or “18 of 30” with some of who is still busy. */
export function seats<T extends Seated>(people: readonly T[]): { shown: T[]; count: { done: number; total: number } | null } {
  if (people.length <= EVERYBODY) return { shown: [...people], count: null };
  return { shown: people.filter(person => !person.done).slice(0, BUSY), count: { done: people.filter(person => person.done).length, total: people.length } };
}
/** The most room the players at the top take. */
export const TOP_WIDTH = 760;
/** The faces at the top: 58 with 12 between them, smaller when they would not fit. */
export function topRow(count: number, width = TOP_WIDTH): { face: number; step: number; width: number } {
  const step = Math.min(70, width / (Math.max(1, count) - 12 / 70)); const face = step * 58 / 70;
  return { face, step, width: Math.max(0, count * step - (step - face)) };
}
/** Team pills at the top, all as wide as they need: how much smaller they are, and whether they still have room for faces. */
export function teamPills(teams: readonly { name: string; members: number }[], width = TOP_WIDTH): { scale: number; faces: boolean } {
  const wide = (faces: boolean) => teams.reduce((sum, team) => sum + 28 + (faces ? Math.min(4, team.members) * 62 : 0) + Math.min(200, team.name.length * 15), 0) + 16 * (teams.length - 1);
  const whole = Math.min(1, width / Math.max(1, wide(true))); return whole >= .6 ? { scale: whole, faces: true } : { scale: Math.min(1, width / Math.max(1, wide(false))), faces: false };
}

export interface Place { x: number; y: number; width: number; height: number }
export interface Tiles { places: Place[]; mark: number; label: number; /** The mark over the answer instead of beside it. */ tall: boolean }
/** Answers in a box: two under each other in pairs, three beside each other, five or six in threes, more in fours. A list keeps one or two columns. */
export function answerTiles(count: number, box: Place, { gap = 22, columns, mark, label }: { gap?: number; columns: number; mark: number; label: number }): Tiles {
  const rows = Math.ceil(count / columns); const width = (box.width - gap * (columns - 1)) / columns; const height = (box.height - gap * (rows - 1)) / rows; const s = Math.min(1, height / (label * 1.5));
  return { tall: false, mark: mark * s, label: label * s, places: Array.from({ length: count }, (_, index) => {
    // An odd last answer stands in the middle.
    const row = Math.floor(index / columns); const inRow = Math.min(columns, count - row * columns); const left = box.x + (box.width - inRow * width - (inRow - 1) * gap) / 2;
    return { x: left + index % columns * (width + gap), y: box.y + row * (height + gap), width, height }; }) };
}
/** The answers of a question without a picture or a song, on the whole screen under it. */
export function choiceTiles(count: number): Tiles & { ask: { top: number; height: number; size: number } } {
  const ask = { top: 118, height: 170, size: count <= 3 ? 76 : 90 };
  if (count <= 3) { const gap = 24 + (count === 3 ? 2 : 0); const width = count === 3 ? 420 : count === 2 ? 644 : 1312;
    return { ask, tall: true, mark: 90, label: 72, places: Array.from({ length: count }, (_, index) => ({ x: 64 + index * (width + gap), y: 310, width, height: 440 })) }; }
  if (count === 4) return { ask, ...answerTiles(4, { x: 64, y: 310, width: 1312, height: 442 }, { columns: 2, mark: 43, label: 60 }) };
  const small = { top: 110, height: 120, size: 68 };
  if (count <= 6) return { ask: small, ...answerTiles(count, { x: 64, y: 252, width: 1312, height: 498 }, { columns: 3, mark: 36, label: 50 }) };
  return { ask: small, ...answerTiles(count, { x: 64, y: 252, width: 1312, height: 498 }, { gap: 18, columns: count > 12 ? 5 : count > 9 || count < 9 ? 4 : 3, mark: 30, label: 40 }) };
}
/** Beside a picture (`left` for the picture), the answers under each other; more than six in pairs. */
export const besidePicture = (count: number, left = 624): Tiles => answerTiles(count, { x: left, y: 220, width: 1376 - left, height: 528 }, { gap: count > 6 ? 14 : 20, columns: count > 6 ? 2 : 1, mark: 35, label: count > 6 ? 36 : 48 });
/** Under a song. */
export const underMusic = (count: number): Tiles => answerTiles(count, { x: 64, y: 444, width: 1312, height: 306 }, { columns: count === 3 ? 3 : count <= 4 ? 2 : count <= 6 ? 3 : 4, mark: 39, label: count > 6 ? 40 : 54 });

/** The drawings of a vote: two half the screen each with their team left under them, three or four beside each other, more in rows. */
export function voteSheets(count: number): { sheets: Place[]; /** Under a drawing: how high, and its letters and tile. */ under: number; letters: number; left: boolean } {
  if (count === 2) return { sheets: [64, 732].map(x => ({ x, y: 220, width: 644, height: 430 })), under: 94, letters: 34, left: true };
  const across = count <= 4 ? Math.max(1, count) : count <= 6 ? 3 : count <= 8 ? 4 : Math.ceil(count / Math.ceil(count / 6)); const rows = Math.ceil(count / across); const gap = rows > 1 ? 18 : 24;
  const width = Math.min(644, (1312 - gap * (across - 1)) / across); const under = rows > 2 ? 44 : rows > 1 ? 58 : 110; const top = rows > 1 ? 208 : 250;
  const height = rows > 1 ? (764 - top - gap * (rows - 1)) / rows - under : count === 4 ? 330 : Math.min(400, width);
  return { under, letters: rows > 2 ? 22 : rows > 1 ? 28 : 32, left: false, sheets: Array.from({ length: count }, (_, index) => { const row = Math.floor(index / across); const inRow = Math.min(across, count - row * across);
    return { x: 720 - (inRow * width + (inRow - 1) * gap) / 2 + index % across * (width + gap), y: top + row * (height + under + gap), width, height }; }) };
}
/** Fields beside each other between two heights, in rows when there are many: the teams of Draw together, the sides of one bus. */
export function fieldPlaces(count: number, top: number, bottom: number, across: number, gap = 24): Place[] {
  const rows = Math.max(1, Math.ceil(count / across)); const inRow = Math.ceil(count / rows); const width = (1312 - gap * (inRow - 1)) / inRow; const height = (bottom - top - gap * (rows - 1)) / rows;
  return Array.from({ length: count }, (_, index) => { const row = Math.floor(index / inRow); const here = Math.min(inRow, count - row * inRow); return { x: 720 - (here * width + (here - 1) * gap) / 2 + index % inRow * (width + gap), y: top + row * (height + gap), width, height }; });
}
