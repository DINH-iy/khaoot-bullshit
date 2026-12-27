import type { SceneTextBoxPlacement, SceneTextStyle } from '@party/contracts';
import { slidePercent } from '../../../presentation/slide-object.js';
import type { CanvasGrip } from './canvas-object-handle.js';
import { frameOn, measureText, readTextFrame, slideOf, type Slide } from './text-measure.js';
import { resizeText, scaledFormat, type TextSize } from './text-resize.js';

/** What a drag on a text changed: its place, and the parts of its style that go with it. */
export interface TextChange { placement: SceneTextBoxPlacement; format: SceneTextStyle }

/**
 * A text while it is dragged on the canvas: the text itself moves, wraps and grows under the pointer, on the real slide.
 * Only styles are touched, and `restore` puts every one of them back before the change is saved, so React finds the
 * page as it left it.
 */
export function liveText(frame: HTMLElement, slide: Slide, placed: boolean) {
  const box = frame.querySelector<HTMLElement>('.canvas-text-box')!;
  const holder = placed ? frame.parentElement! : undefined;
  const parts = [frame, box, ...(holder ? [holder] : [])].map(part => [part, part.style.cssText] as const);
  const attributes = ['data-fit-text', 'data-fit', 'data-fixed'].map(name => [name, box.getAttribute(name)] as const);
  const height = frame.offsetHeight;
  return {
    show(size: TextSize) {
      frame.setAttribute('data-sizing', '');
      box.removeAttribute('data-fit-text'); box.removeAttribute('data-fit');
      box.style.setProperty('--fit', '1'); box.style.setProperty('--box-scale', String(size.scale / 100));
      box.toggleAttribute('data-fixed', size.lines !== undefined);
      if (size.lines === undefined) box.style.removeProperty('--box-height'); else box.style.setProperty('--box-height', `${size.lines}lh`);
      if (holder) {
        holder.style.left = `${size.x * 100 / slide.width}%`; holder.style.top = `${size.y * 100 / slide.height}%`; holder.style.width = `${size.width}px`;
        holder.style.setProperty('--slide-y', String(size.y * 100 / slide.height));
        return;
      }
      // Still in the game's own layout: it keeps its room there (nothing else on the slide moves), drawn where it is dragged.
      Object.assign(frame.style, { width: `${size.width}px`, maxWidth: 'none', translate: 'none', marginBottom: '0px' });
      frame.style.marginBottom = `${height - frame.offsetHeight}px`;
      const now = frameOn(slide, frame);
      frame.style.translate = `${size.x - now.x}px ${size.y - now.y}px`;
    },
    restore() {
      frame.removeAttribute('data-sizing');
      for (const [part, style] of parts) part.style.cssText = style;
      for (const [name, value] of attributes) if (value === null) box.removeAttribute(name); else box.setAttribute(name, value);
    },
  };
}

/** The saved form of a size: percent of the slide. Its width is rounded up, so a line that just fits never wraps. */
export function textChange(slide: Slide, size: TextSize, format: SceneTextStyle, unwrap: boolean): TextChange {
  return { placement: { x: slidePercent(size.x * 100 / slide.width), y: slidePercent(size.y * 100 / slide.height),
    width: slidePercent(Math.ceil(size.width * 1000 / slide.width - .01) / 10, 2) },
  format: { ...scaledFormat(format, Math.round(size.scale)), ...(size.lines === format.lines ? {} : { lines: size.lines }),
    ...(unwrap && format.wrap === 'none' ? { wrap: undefined } : {}) } };
}

/** A resize of a text from here on; undefined when it is not on a slide. */
export function textResize(frame: HTMLElement, format: SceneTextStyle, rotation: number, grip: CanvasGrip) {
  const slide = slideOf(frame); if (!slide) return undefined;
  const start = readTextFrame(frame, slide, format, rotation);
  // A side sets where the text wraps, so a text kept on one line starts to wrap.
  const unwrap = grip === 'e' || grip === 'w';
  const size = (growX: number, growY: number) => resizeText(start, grip, growX / slide.zoom, growY / slide.zoom,
    (width, scale) => measureText(frame, { width, scale, unwrap }));
  return { slide, size, change: (next: TextSize) => textChange(slide, next, format, unwrap) };
}

/** The box as wide as its longest line (a double click on a side), its middle or aligned side kept in place. */
export function hugText(frame: HTMLElement, format: SceneTextStyle, rotation: number): TextChange | undefined {
  const slide = slideOf(frame); if (!slide) return undefined;
  const start = readTextFrame(frame, slide, format, rotation);
  const width = Math.min(slide.width * .94, measureText(frame, { scale: start.scale }).width);
  const side = format.align === 'left' ? 1 : format.align === 'right' ? -1 : 0;
  const grown = resizeText(start, 'e', width - start.width, 0, (at, scale) => measureText(frame, { width: at, scale }));
  // `resizeText` kept the left side; the aligned side (or the middle) stays instead.
  const back = (side - 1) * (grown.width - start.width) / 2; const angle = rotation * Math.PI / 180;
  return textChange(slide, { ...grown, x: grown.x + back * Math.cos(angle), y: grown.y + back * Math.sin(angle) }, format, false);
}
