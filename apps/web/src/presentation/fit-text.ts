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
 * Boxes inside one `[data-fit-same]` element (the answers of a question) all take the smallest of their sizes, so one
 * long answer does not leave the others at a different size.
 */
export type FitMode = 'line' | 'wrap' | 'break';
// `larger`: a question (owner, 16 Dec 2026, “biggest wins”): one line or wrapped, whichever lets the text be larger, so a
// long question never flips between one small line and two big ones at the edge of the one-line rule.
export interface FitOptions { oneLine?: boolean; min?: number; floor?: number; larger?: boolean }

// A part inside the box that clips its own text (the editor's text field and its mirror) hides its overflow from the
// box, so the box's direct parts are measured too. Widths are strict: a word a fraction too wide is cut off.
const spills = (element: Element) => element.scrollWidth > element.clientWidth
  || (element.scrollHeight > element.clientHeight + 1 && element.scrollHeight > element.clientHeight + 1 + lettersPastLine(element));

// How tall a font's letters stand, as a share of its size (Segoe UI: 1.33).
const letterHeights = new Map<string, number>();
let pen: CanvasRenderingContext2D | null | undefined;
function letterHeight({ fontStyle, fontWeight, fontFamily }: CSSStyleDeclaration): number {
  const font = `${fontStyle} ${fontWeight} 100px ${fontFamily}`;
  let height = letterHeights.get(font);
  if (height === undefined) {
    pen ??= document.createElement('canvas').getContext('2d');
    if (!pen) return 0;
    pen.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText('x');
    letterHeights.set(font, height = (up + down) / 100 || 0);
  }
  return height;
}
/**
 * How far the letters of a part's last line reach under that line. A font taller than its line (Segoe UI on a line of
 * 1.15) always counts as a few pixels of overflow, also for one word in an empty box, and more the bigger the text: that
 * is no text too many (27 Dec 2026: “Test!” was shown at 62 % of its size with the whole slide free).
 */
function lettersPastLine(element: Element): number {
  let past = 0;
  for (const part of [element, ...element.querySelectorAll('span')]) {
    const style = getComputedStyle(part); const line = parseFloat(style.lineHeight);
    if (line) past = Math.max(past, (letterHeight(style) * parseFloat(style.fontSize) - line) / 2);
  }
  return Math.ceil(past);
}
// An answer's mark (A, B…) keeps its own size: a plain letter with a tall font pokes a pixel out of its own line, which
// is no reason to shrink the answer (owner, 14 Dec 2026: the phone's answers went down to the smallest size).
const keepsOwnSize = (part: Element) => part.classList.contains('answer-mark') || part.hasAttribute('data-fit-skip');
const overflows = (box: HTMLElement) => spills(box) || [...box.children].some(part => part.clientWidth > 0 && !keepsOwnSize(part) && spills(part));

/** Fits one box now. Returns the scale it ended at (1 is the box's own size). */
export function fitText(box: HTMLElement, { oneLine = true, min = 0.7, floor = 0.4, larger = false }: FitOptions = {}): number {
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
  if (line !== undefined && (line === 1 || !larger)) { set(line, 'line'); return line; }
  const wrapped = largest(floor, 'wrap');
  if (line !== undefined && (wrapped === undefined || line >= wrapped)) { set(line, 'line'); return line; }
  if (wrapped !== undefined) { set(wrapped, 'wrap'); return wrapped; }
  set(floor, 'break');
  return floor;
}

const optionsOf = (box: HTMLElement): FitOptions => ({ oneLine: box.dataset['fitText'] !== 'wrap', larger: box.dataset['fitLarger'] !== undefined });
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
  // A box's own style holds its size (`--box-scale`, a font): a change there is fitted again, but not the `--fit` this
  // file writes into the same attribute (owner, 16 Dec 2026: a text made larger kept running out of its box).
  const ownStyles = new WeakMap<HTMLElement, string>();
  const ownStyle = (box: HTMLElement) => (box.getAttribute('style') ?? '').replace(/--fit:\s*[^;]*;?/, '').trim();
  const flush = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    // A box of a group is fitted with the whole group: each finds its own size, then they all take the smallest.
    const groups = new Set<HTMLElement>();
    for (const box of dirty) { const group = box.closest<HTMLElement>('[data-fit-same]'); if (group) groups.add(group); }
    for (const group of groups) group.querySelectorAll<HTMLElement>('[data-fit-text]').forEach(box => dirty.add(box));
    const boxes = [...dirty]; dirty.clear();
    const scales = new Map<HTMLElement, number>();
    for (const box of boxes) {
      if (!box.isConnected || !box.hasAttribute('data-fit-text')) continue;
      scales.set(box, fitText(box, optionsOf(box)));
    }
    for (const group of groups) {
      const members = [...group.querySelectorAll<HTMLElement>('[data-fit-text]')].filter(box => scales.has(box) && box.clientWidth > 0);
      if (members.length < 2) continue;
      const smallest = Math.min(...members.map(box => scales.get(box)!));
      for (const box of members) if (scales.get(box)! > smallest) box.style.setProperty('--fit', String(Math.round(smallest * 1000) / 1000));
    }
    for (const box of boxes) if (box.isConnected) { sizes.set(box, sizeOf(box)); ownStyles.set(box, ownStyle(box)); }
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
  // A still copy of a screen (next-scene/copy.ts) keeps the sizes it was copied with: nothing in it is fitted again.
  const frozen = (element: Element) => element.closest('[data-fit-frozen]') !== null;
  const ownerOf = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('[data-fit-text]') ?? null;
  const addOwner = (node: Node) => { const owner = ownerOf(node); if (owner && !frozen(owner)) add(owner); };
  // A part that came in: the box it is in, and the boxes in it.
  const scan = (node: Node) => {
    addOwner(node);
    if (node instanceof HTMLElement && !frozen(node)) node.querySelectorAll<HTMLElement>('[data-fit-text]').forEach(box => { if (!box.closest('[data-fit-frozen]')) add(box); });
  };
  // A class that only marks a scene animation (next-scene/layer.tsx) changes no size.
  const classes = (value: string | null) => (value ?? '').split(/\s+/).filter(name => name && name !== 'ns-moving').sort().join(' ');
  // Text and new boxes are fitted before the page is drawn (mutation callbacks run before painting): no flash of
  // text running out of its box. Only attributes this file does not write are watched, so fitting never loops.
  // Each change refits only the box it is in (or the boxes it added): a class or style on a screen's outer parts does
  // not refit every box in it. A real change of a box's size comes in through the ResizeObserver.
  const mutations = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target as HTMLElement;
      if (record.type === 'childList') { addOwner(target); record.addedNodes.forEach(scan); continue; }
      if (record.type === 'characterData') { addOwner(target); continue; }
      if (record.attributeName === 'class' && classes(record.oldValue) === classes(target.getAttribute('class'))) continue;
      if (record.attributeName === 'style' && target.hasAttribute?.('data-fit-text')) {
        const now = ownStyle(target); if (ownStyles.get(target) === now) continue;
        ownStyles.set(target, now); if (!frozen(target)) add(target); continue;
      }
      // No longer fitted: what was set for it goes too.
      if (record.attributeName === 'data-fit-text' && !target.hasAttribute('data-fit-text')) { target.removeAttribute('data-fit'); target.style.removeProperty('--fit'); continue; }
      // A group that starts or stops: all its boxes.
      if (record.attributeName === 'data-fit-same') { scan(target); continue; }
      addOwner(target);
    }
    flush();
  });
  mutations.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'data-text', 'data-fit-text', 'data-fit-same', 'value', 'style'] });
  scan(root); flush();
  const refitAll = () => { letterHeights.clear(); root.querySelectorAll<HTMLElement>('[data-fit-text]').forEach(box => { if (!frozen(box)) add(box); }); flush(); };
  document.fonts?.addEventListener?.('loadingdone', refitAll);
  return () => { mutations.disconnect(); resize.disconnect(); document.fonts?.removeEventListener?.('loadingdone', refitAll); if (frame) cancelAnimationFrame(frame); };
}
