// Where everybody stands before the results (page 63), in board units (1440 × 810). No DOM: tested with numbers.

export interface Crowd { face: number; gap: number; /** The letters of the names; null when they would get too small to read. */ name: number | null; perRow: number; shown: number; more: number }
const SMALLEST_NAMED = 56; const SMALLEST = 40;
/** Everybody in a box: as big as the board draws them (`face`, `gap`, `name`), smaller in rows as there are more, and without names in the end. */
export function crowd(count: number, width: number, height: number, look: { face: number; gap: number; name: number }): Crowd {
  for (let face = look.face; face >= SMALLEST_NAMED; face -= 1) {
    const share = face / look.face; const name = Math.max(16, look.name * share); const tall = face + 8 * share + name * 1.15;
    for (let rows = 1; rows <= count; rows++) {
      if (rows * tall + (rows - 1) * 10 > height + 1) break; const perRow = Math.ceil(count / rows); const gap = perRow > 1 ? Math.min(look.gap * share, (width - perRow * face) / (perRow - 1)) : look.gap;
      if (gap >= Math.min(look.gap * share, Math.max(10, face * .18))) return { face, gap, name, perRow, shown: count, more: 0 };
    }
  }
  const gap = 8; const holds = (face: number, high = height) => Math.floor((width + gap) / (face + gap)) * Math.floor((high + gap) / (face + gap));
  let face = Math.min(look.face, 72); while (face > SMALLEST && holds(face) < count) face -= 1;
  const shown = holds(face) >= count ? count : holds(face, height - 34);
  return { face, gap, name: null, perRow: Math.floor((width + gap) / (face + gap)), shown, more: count - shown };
}

/** Closed cards for a room that is too big for a row each: ten across with 30 players, as on the board. */
export function closedCards(count: number) {
  const area = { width: 1312, height: 556 }; let best = { across: 1, scale: 0 };
  for (let across = 1; across <= count; across++) { const scale = Math.min(1.5, (area.width + 10) / (across * 131), area.height / (Math.ceil(count / across) * 185)); if (scale > best.scale + .001) best = { across, scale }; }
  // A face is never smaller than on the result with many players.
  const scale = Math.max(best.scale, SMALLEST / 70); const across = best.scale < scale ? Math.floor((area.width + 10) / (131 * scale)) : best.across; const holds = across * Math.floor(area.height / (185 * scale)); const shown = count <= Math.max(holds, best.scale < scale ? 0 : count) ? count : holds - 1;
  const rows = Math.ceil(shown / across); const top = 196 + Math.max(0, (554 - rows * 185 * scale) / 2);
  return { scale, shown, more: count - shown, places: Array.from({ length: shown }, (_, index) => { const row = Math.floor(index / across); const inRow = Math.min(across, shown - row * across); return { x: 720 - (inRow * 131 - 10) * scale / 2 + index % across * 131 * scale, y: top + row * 185 * scale }; }) };
}
/** Up to so many players a lane, a row or a card each. */
export const ONE_EACH = 6;
/** Columns of one width around the middle (cards, doors). */
export function columnsOf(count: number, width: number, step: number, most = 1312) { const scale = Math.min(1, most / (count * step - (step - width))); const left = 720 - (count * step - (step - width)) * scale / 2; return { scale, width: width * scale, lefts: Array.from({ length: count }, (_, index) => left + index * step * scale) }; }
/** Lanes under each other from `top`, lower ones when more than fit. */
export function lanesOf(count: number, height: number, step: number, top: number, bottom = 748) { const scale = Math.min(1, (bottom - top) / (count * step - (step - height))); return { scale, height: height * scale, tops: Array.from({ length: count }, (_, index) => top + index * step * scale) }; }
