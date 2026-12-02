/**
 * Motion the app shares (docs/design/style.md › Motion): where a popover grows from, numbers that count up, rows
 * that move to their new place. Timings come from the --ui-dur-* tokens; with reduced motion nothing moves.
 */

/** True when the device asks for less motion. */
export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Box = { left: number; top: number; width: number; height: number };
/**
 * The transform-origin for a popover that opened from `trigger`: the point of the popover's edge nearest the
 * trigger's corner, so a menu under a button grows down from that button, one above it grows up.
 */
export function popoverOrigin(trigger: Box, popover: Box): string {
  const below = popover.top >= trigger.top + trigger.height / 2;
  const triggerX = popover.left + popover.width / 2 < trigger.left + trigger.width / 2 ? trigger.left + trigger.width : trigger.left;
  const x = Math.min(popover.width, Math.max(0, triggerX - popover.left));
  return `${Math.round(x)}px ${below ? 0 : Math.round(popover.height)}px`;
}

/** The point of a dialog (its own box) where the button that opened it sits, so the dialog grows out of that button. */
export function openerOrigin(opener: Box | null, dialog: Box): string {
  if (!opener) return '50% 50%';
  const x = opener.left + opener.width / 2 - dialog.left; const y = opener.top + opener.height / 2 - dialog.top;
  return `${Math.round(Math.min(dialog.width, Math.max(0, x)))}px ${Math.round(Math.min(dialog.height, Math.max(0, y)))}px`;
}

/** Ease-out for counting: fast at first, settling on the value. */
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** The number shown at `progress` (0–1) of a count from `from` to `to`, whole numbers on the way. */
export function countAt(from: number, to: number, progress: number): number {
  if (progress >= 1) return to;
  return Math.round(from + (to - from) * easeOut(Math.max(0, progress)));
}

/** How far each row moved (old place minus new place), for rows that are in both layouts and moved at least a pixel. */
export function moves(before: ReadonlyMap<string, { left: number; top: number }>, after: ReadonlyMap<string, { left: number; top: number }>) {
  const result = new Map<string, { x: number; y: number }>();
  for (const [key, next] of after) {
    const previous = before.get(key); if (!previous) continue;
    const x = previous.left - next.left; const y = previous.top - next.top;
    if (Math.abs(x) >= 1 || Math.abs(y) >= 1) result.set(key, { x, y });
  }
  return result;
}

/** Whether a dragged phone sheet closes on release: past a third of its height, or a quick downward flick. */
export const sheetCloses = (dragged: number, height: number, velocity = 0) => dragged > height / 3 || (dragged > 24 && velocity > .8);
