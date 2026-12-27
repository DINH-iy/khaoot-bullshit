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
