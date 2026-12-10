import './fit-text.css';

/**
 * A text always fits its box (owner, 10 Dec 2026): never out of its box, never over another part. One rule for the
 * question, the answer cards, the clock and the media box, on the shared screen, on the phones and on the editor's
 * canvas, so the editor shows what the room sees.
 *
 * Mark an element with `data-fit-text`:
 * - `line`: on one line, shrunk down to 70 % of its size; if that is still too long, wrapped at words and shrunk as
 *   far as its box needs (down to 40 %); at that size long words break and what is left over is cut off.
 * - `wrap`: wrapped as written, only shrunk when it does not fit its box (a box the author sized by hand).
 * The element is the box: it needs a size of its own (a height, a max-height or a grid cell) for the height rule to
 * matter. Its font size in CSS is multiplied by `var(--fit)`, set here; `data-fit` says how it fitted.
 */
export type FitMode = 'line' | 'wrap' | 'break';
export interface FitOptions { oneLine?: boolean; min?: number; floor?: number }

// A part inside the box that clips its own text (the editor's text field and its mirror) hides its overflow from the
// box, so the box's direct parts are measured too. Widths are strict: a word a fraction too wide is cut off.
const spills = (element: Element) => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth;
const overflows = (box: HTMLElement) => spills(box) || [...box.children].some(part => part.clientWidth > 0 && spills(part));

/** Fits one box now. Returns the scale it ended at (1 is the box's own size). */
export function fitText(box: HTMLElement, { oneLine = true, min = 0.7, floor = 0.4 }: FitOptions = {}): number {
  const set = (scale: number, mode: FitMode) => {
    box.style.setProperty('--fit', String(Math.round(scale * 1000) / 1000));
    if (box.dataset['fit'] !== mode) box.dataset['fit'] = mode;
  };
  // A box that is not drawn (hidden, not on the page yet) has nothing to fit into.
  if (!box.isConnected || !box.clientWidth) { set(1, oneLine ? 'line' : 'wrap'); return 1; }
  const largest = (low: number, mode: FitMode) => {
    set(1, mode);
    if (!overflows(box)) return 1;
    set(low, mode);
    if (overflows(box)) return undefined;
    let high = 1;
    for (let step = 0; step < 6; step++) {
      const middle = (low + high) / 2;
      set(middle, mode);
      if (overflows(box)) high = middle; else low = middle;
    }
    return low;
  };
  const line = oneLine ? largest(min, 'line') : undefined;
  if (line !== undefined) { set(line, 'line'); return line; }
  const wrapped = largest(floor, 'wrap');
  if (wrapped !== undefined) { set(wrapped, 'wrap'); return wrapped; }
  set(floor, 'break');
  return floor;
}

const optionsOf = (box: HTMLElement): FitOptions => ({ oneLine: box.dataset['fitText'] !== 'wrap' });
const sizeOf = (box: HTMLElement) => `${box.clientWidth}x${box.clientHeight}`;

/**
 * Keeps every `[data-fit-text]` box on the page fitted: when it appears, when its text, class or size changes and
 * when fonts finish loading. Installed once for the whole app (main.tsx).
 */
export function installTextFitting(root: HTMLElement = document.body) {
  if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const watched = new WeakSet<HTMLElement>();
  const sizes = new WeakMap<HTMLElement, string>();
  const dirty = new Set<HTMLElement>();
  let frame = 0;
  const flush = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const boxes = [...dirty]; dirty.clear();
    for (const box of boxes) {
      if (!box.isConnected || !box.hasAttribute('data-fit-text')) continue;
      fitText(box, optionsOf(box));
      sizes.set(box, sizeOf(box));
    }
  };
  // Size changes are fitted on the next frame: fitting inside the observer's own callback can resize again.
  const resize = new ResizeObserver(entries => {
    for (const entry of entries) {
      const box = entry.target as HTMLElement;
      if (sizes.get(box) !== sizeOf(box)) dirty.add(box);
    }
    if (dirty.size && !frame) frame = requestAnimationFrame(() => { frame = 0; flush(); });
  });
  const add = (box: HTMLElement) => {
    if (!watched.has(box)) { watched.add(box); resize.observe(box); }
    dirty.add(box);
  };
  const scan = (node: Node) => {
    if (!(node instanceof HTMLElement)) { const parent = node.parentElement?.closest<HTMLElement>('[data-fit-text]'); if (parent) add(parent); return; }
    const own = node.closest<HTMLElement>('[data-fit-text]');
    if (own) add(own);
    node.querySelectorAll<HTMLElement>('[data-fit-text]').forEach(add);
  };
  // Text and new boxes are fitted before the page is drawn (mutation callbacks run before painting): no flash of
  // text running out of its box. Only attributes this file does not write are watched, so fitting never loops.
  const mutations = new MutationObserver(records => {
    for (const record of records) {
      scan(record.target);
      record.addedNodes.forEach(scan);
    }
    flush();
  });
  mutations.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-text', 'data-fit-text', 'value'] });
  scan(root); flush();
  const refitAll = () => { root.querySelectorAll<HTMLElement>('[data-fit-text]').forEach(add); flush(); };
  document.fonts?.addEventListener?.('loadingdone', refitAll);
  return () => { mutations.disconnect(); resize.disconnect(); document.fonts?.removeEventListener?.('loadingdone', refitAll); if (frame) cancelAnimationFrame(frame); };
}
