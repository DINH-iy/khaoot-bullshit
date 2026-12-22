/**
 * Big groups (page 48): pins that would touch on the screen become one circle with a number, and split again as the
 * map zooms in. Worked out on screen positions, so the same pins group differently at every zoom. The group holding
 * the pin `open` names (the one nearest the answer, on the reveal) is never closed into a circle.
 */
export interface ScreenPin { id: string; x: number; y: number }
export interface PinGroup { ids: string[]; x: number; y: number }

export function groupPins(pins: readonly ScreenPin[], touch: number, open: string | null = null): PinGroup[] {
  const groups: (PinGroup & { sx: number; sy: number })[] = [];
  // Greedy: each pin joins the first group whose middle is within `touch`, else starts its own. Pins come in their
  // given order (the closest first on the reveal), so the groups do not jump about while the map moves.
  for (const pin of pins) {
    const group = groups.find(entry => Math.hypot(entry.x - pin.x, entry.y - pin.y) < touch);
    if (group) { group.ids.push(pin.id); group.sx += pin.x; group.sy += pin.y; group.x = group.sx / group.ids.length; group.y = group.sy / group.ids.length; }
    else groups.push({ ids: [pin.id], x: pin.x, y: pin.y, sx: pin.x, sy: pin.y });
  }
  const result: PinGroup[] = [];
  for (const { ids, x, y } of groups) {
    if (ids.length > 1 && open && ids.includes(open)) for (const id of ids) { const pin = pins.find(entry => entry.id === id)!; result.push({ ids: [id], x: pin.x, y: pin.y }); }
    else result.push({ ids, x, y });
  }
  return result;
}

/** A circle's size: bigger for more pins, as on the boards (40 + √n × 11 on the shared screen, 28 + √n × 7 on a phone). */
export const groupSize = (count: number, big: boolean) => Math.round((big ? 40 : 28) + Math.sqrt(count) * (big ? 11 : 7));
