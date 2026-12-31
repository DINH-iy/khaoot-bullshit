import { useLayoutEffect, type RefObject } from 'react';

/** How small a line may get: never cut off, but still read across a room. */
const SMALLEST = 0.4;
/** The same for a text that may never be cut off, whatever is typed (`data-fit-break`). */
const SMALLEST_BROKEN = 0.2;
/** The largest share of its size at which every line of a group stays within its box. */
function shareFor(lines: HTMLElement[]) {
  const fits = (line: HTMLElement) => line.scrollWidth <= line.clientWidth + 1
    && (line.dataset['fitBox'] === undefined || line.offsetHeight <= line.parentElement!.clientHeight + 2)
    && (!line.dataset['fitLines'] || line.offsetHeight <= Number(line.dataset['fitLines']) * parseFloat(getComputedStyle(line).lineHeight) + 2);
  // A question that only just wraps is better a little smaller on fewer lines (`data-fit-short`).
  const short = lines.length === 1 && lines[0]!.dataset['fitShort'] !== undefined ? lines[0]! : null;
  if (short) { if (short.dataset['fitBreak'] !== undefined) short.style.overflowWrap = 'normal'; const rows = () => Math.round(short.offsetHeight / parseFloat(getComputedStyle(short).lineHeight)); short.style.setProperty('--fit', '1'); const most = rows();
    if (most > 1) for (let share = .98; share >= .82; share -= .02) { short.style.setProperty('--fit', String(share)); if (rows() < most && fits(short)) return; } }
  const shrink = (least: number) => {
    for (let share = 1; share > least; share -= 0.02) {
      for (const line of lines) line.style.setProperty('--fit', String(share));
      if (lines.every(fits)) return true;
    }
    return false;
  };
  // Whole words first; a word too long for its box even at the smallest size is broken (`data-fit-break`), as big as that allows.
  const breaks = lines.filter(line => line.dataset['fitBreak'] !== undefined);
  for (const line of breaks) line.style.overflowWrap = 'normal';
  if (shrink(SMALLEST) || !breaks.length) return;
  for (const line of breaks) line.style.overflowWrap = 'anywhere';
  shrink(SMALLEST_BROKEN);
}

/**
 * Makes the texts marked `data-fit="<group>"` smaller until they fit (page 58: a step is always one line, never cut off;
 * a name at most `data-fit-lines`, a question no higher than the box around it with `data-fit-box`; `data-fit-break` may break a word as the last resort). A group shares one size, so the three steps stay alike. The CSS multiplies by --fit.
 */
export function useFit(root: RefObject<HTMLElement | null>, words: string) {
  useLayoutEffect(() => {
    const element = root.current; if (!element) return;
    const fit = () => {
      const groups = new Map<string, HTMLElement[]>();
      for (const line of element.querySelectorAll<HTMLElement>('[data-fit]')) groups.set(line.dataset['fit']!, [...groups.get(line.dataset['fit']!) ?? [], line]);
      for (const lines of groups.values()) shareFor(lines);
    };
    fit(); let on = true;
    // The game's own font may arrive later than the words, with wider letters.
    void document.fonts?.ready.then(() => { if (on) fit(); });
    const again = () => fit(); document.fonts?.addEventListener('loadingdone', again);
    const observer = new ResizeObserver(fit); observer.observe(element);
    return () => { on = false; observer.disconnect(); document.fonts?.removeEventListener('loadingdone', again); };
  }, [root, words]);
}
