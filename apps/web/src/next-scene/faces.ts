/** Where the players stand along the bottom, in board units: one row up to 12, then two and three smaller rows. */
export const FACES_BOX = { left: 64, top: 630, width: 1312, height: 150 } as const;
export interface Place { left: number; top: number; size: number }
export function facePlaces(count: number): Place[] {
  if (count <= 0) return [];
  const rows = count <= 12 ? 1 : count <= 24 ? 2 : 3; const most = Math.ceil(count / rows);
  // A face takes 120 of every 190; closer together (and smaller) only when the row would not fit.
  const size = Math.min(120, (FACES_BOX.width / most) * 120 / 190 * (rows > 1 ? 1.2 : 1.06), rows === 1 ? 120 : (FACES_BOX.height - 6 * (rows - 1)) / rows);
  const pitch = Math.min(size * 190 / 120, (FACES_BOX.width - size) / Math.max(1, most - 1));
  const height = rows * size + (rows - 1) * 6; const top = FACES_BOX.top + (FACES_BOX.height - height) / 2;
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / most); const inRow = Math.min(most, count - row * most); const width = size + (inRow - 1) * pitch;
    return { left: 720 - width / 2 + (index % most) * pitch, top: top + row * (size + 6), size };
  });
}
export const middle = (place: Place | undefined): readonly [number, number] => place ? [place.left + place.size / 2, place.top + place.size / 2] : [720, 405];
