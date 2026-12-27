import type { TextFrame, TextMeasure } from './text-resize.js';
import type { SceneTextStyle } from '@party/contracts';

/** The canvas frame of a text (its `data-text-box-key`). */
export const textFrame = (root: HTMLElement | null | undefined, key: string) =>
  root?.querySelector<HTMLElement>(`.tv-screen [data-text-box-key="${CSS.escape(key)}"]`) ?? undefined;

/** How much the canvas shrinks a text now to fit the place the game gives it (1: not at all). */
export const shownFit = (frame: Element) =>
  Number(frame.querySelector<HTMLElement>('.canvas-text-box')?.style.getPropertyValue('--fit') || 1) || 1;

/** The slide a frame lies on, and how its layout pixels relate to the screen's. */
export function slideOf(frame: HTMLElement) {
  const slide = frame.closest<HTMLElement>('.tv-screen');
  const layer = slide?.querySelector<HTMLElement>(':scope > .scene-slide-text-layer');
  if (!slide || !layer?.offsetWidth || !layer.offsetHeight) return undefined;
  const board = layer.getBoundingClientRect();
  return { slide, layer, board, zoom: board.width / layer.offsetWidth, width: layer.offsetWidth, height: layer.offsetHeight };
}
export type Slide = NonNullable<ReturnType<typeof slideOf>>;

/** Where a frame is now, in the slide's own pixels. */
export function frameOn(slide: Slide, frame: HTMLElement) {
  const box = frame.getBoundingClientRect();
  return { x: (box.left + box.width / 2 - slide.board.left) / slide.zoom, y: (box.top + box.height / 2 - slide.board.top) / slide.zoom,
    width: frame.offsetWidth, height: frame.offsetHeight };
}

export function readTextFrame(frame: HTMLElement, slide: Slide, format: SceneTextStyle, rotation: number): TextFrame {
  return { ...frameOn(slide, frame), scale: (format.scale ?? 100) * shownFit(frame), lines: format.lines, rotation, verticalAlign: format.verticalAlign, slideWidth: slide.width };
}

/**
 * Where the letters of a text are, in the slide's pixels, whatever the size of its box: undefined without any. A line's
 * box reaches a little past its letters above and below; what a clipping box hides does not count.
 */
export function lettersOn(slide: Slide, frame: HTMLElement) {
  const box = frame.querySelector<HTMLElement>('.canvas-text-box');
  const text = box?.querySelector<HTMLElement>(':scope > .canvas-text-reading') ?? box?.querySelector<HTMLElement>(':scope > .canvas-text-anchor');
  if (!box || !text) return undefined;
  const range = document.createRange(); range.selectNodeContents(text);
  const hides = (box.style.getPropertyValue('--box-overflow') || 'visible') !== 'visible'; const edge = frame.getBoundingClientRect();
  let found: { left: number; right: number; top: number; bottom: number } | undefined;
  for (const line of range.getClientRects()) {
    if (line.width < 1) continue;
    const spare = line.height * .15; let { left, right } = line; let top = line.top + spare; let bottom = line.bottom - spare;
    if (hides) { left = Math.max(left, edge.left); right = Math.min(right, edge.right); top = Math.max(top, edge.top); bottom = Math.min(bottom, edge.bottom); if (left >= right || top >= bottom) continue; }
    found = found ? { left: Math.min(found.left, left), right: Math.max(found.right, right), top: Math.min(found.top, top), bottom: Math.max(found.bottom, bottom) } : { left, right, top, bottom };
  }
  return found && { left: (found.left - slide.board.left) / slide.zoom, right: (found.right - slide.board.left) / slide.zoom,
    top: (found.top - slide.board.top) / slide.zoom, bottom: (found.bottom - slide.board.top) / slide.zoom };
}
/** Whether letters of a text (or an answer) lie past the slide's edge, where the room's screen cuts them off. */
export function runsOffSlide(frame: HTMLElement): boolean {
  const slide = slideOf(frame); const letters = slide && lettersOn(slide, frame);
  return Boolean(slide && letters && (letters.left < -2 || letters.top < -2 || letters.right > slide.width + 2 || letters.bottom > slide.height + 2));
}

/**
 * The text laid out by the browser itself, in an unseen copy inside the same frame (so every style applies): `scale`
 * in percent, at a width in the slide's pixels; without a width as wide as its longest line. With its words'
 * own sizes and fonts. `cut`: a word is wider than the box.
 */
export function measureText(frame: HTMLElement, { width, scale, unwrap = false }: { width?: number | undefined; scale: number; unwrap?: boolean }): TextMeasure & { width: number; cut: boolean } {
  const box = frame.querySelector<HTMLElement>('.canvas-text-box');
  if (!box) return { height: frame.offsetHeight, lineHeight: frame.offsetHeight || 1, lines: 1, width: frame.offsetWidth, cut: false };
  const copy = box.cloneNode(true) as HTMLElement;
  const text = copy.querySelector<HTMLElement>(':scope > .canvas-text-reading') ?? copy.querySelector<HTMLElement>(':scope > .canvas-text-anchor')!;
  copy.replaceChildren(text);
  for (const name of ['data-fit-text', 'data-fit', 'data-fit-larger']) copy.removeAttribute(name);
  copy.setAttribute('data-fixed', ''); copy.setAttribute('aria-hidden', 'true');
  copy.style.removeProperty('--box-height');
  // Said outright, not on top of the box's own: that one changes while it is dragged.
  copy.style.setProperty('--box-scale', String(scale / 100));
  if (unwrap) copy.style.setProperty('--box-white-space', 'pre-wrap');
  const size = width === undefined ? 'max-content' : `${width}px`;
  for (const part of [copy, text]) { part.style.setProperty('--fit', '1'); part.style.maxHeight = 'none'; }
  Object.assign(copy.style, { position: 'absolute', left: '0', top: '0', width: size, height: 'auto', visibility: 'hidden' });
  Object.assign(text.style, { position: 'static', width: size, height: 'auto', overflow: 'visible' });
  frame.append(copy);
  const lineHeight = parseFloat(getComputedStyle(text).lineHeight) || 20;
  const height = text.offsetHeight;
  const result = { height, lineHeight, lines: Math.max(1, Math.ceil((height - 2) / lineHeight)),
    width: text.offsetWidth + 1, cut: text.scrollWidth > text.clientWidth + 1 };
  copy.remove();
  return result;
}
