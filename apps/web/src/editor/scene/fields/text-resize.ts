import { MAX_SCENE_TEXT_LINES, MAX_SCENE_TEXT_SCALE, MIN_SCENE_TEXT_SCALE, type SceneTextStyle } from '@party/contracts';
import { GRIP_SIGNS, type CanvasGrip } from './canvas-object-handle.js';

/**
 * How a text on the canvas is sized (27 Dec 2026), as in the design tools authors know (Figma, Canva, tldraw):
 * - a corner makes the text itself larger or smaller, its box along with it;
 * - a side sets the width: the text wraps again at the same size and the height follows;
 * - the bottom sets a least height (`lines`), for a text in the middle or at the bottom of its box. Dragged back
 *   onto the text the box follows its text again.
 * No drag, no typing and no new font ever shrinks the text to fit: the box grows.
 */
export interface TextFrame {
  /** Its centre and size in pixels of the slide's own layout. */
  x: number; y: number; width: number; height: number;
  /** The size the text is shown at, in percent (its own size times what the game shrank it). */
  scale: number;
  lines: number | undefined;
  /** In degrees. */
  rotation: number;
  verticalAlign: SceneTextStyle['verticalAlign'];
  slideWidth: number;
}
export interface TextMeasure { height: number; lineHeight: number; lines: number }
/** The text at a width and a size in percent. */
export type MeasureText = (width: number, scale: number) => TextMeasure;
export interface TextSize { x: number; y: number; width: number; height: number; scale: number; lines: number | undefined }

/** Which edge stays when a box's height follows its text: 1 the top, 0 the middle, -1 the bottom. */
export const growthOf = (align: SceneTextStyle['verticalAlign']) => align === 'middle' ? 0 : align === 'bottom' ? -1 : 1;
export const clampScale = (scale: number) => Math.min(MAX_SCENE_TEXT_SCALE, Math.max(MIN_SCENE_TEXT_SCALE, Math.round(scale)));
const MIN_WIDTH = .02;

/** `growX`, `growY`: how far the grip was pulled outwards, along the box's own sides. */
export function resizeText(start: TextFrame, grip: CanvasGrip, growX: number, growY: number, measure: MeasureText): TextSize {
  const [sideX, sideY] = GRIP_SIGNS[grip];
  const fitWidth = (width: number) => Math.min(Math.max(start.slideWidth, start.width), Math.max(start.slideWidth * MIN_WIDTH, width));
  let { width, scale, lines } = start;
  if (sideX && sideY) {
    // The corner follows the pointer on the side it was pulled furthest, in proportion.
    const across = Math.max(.01, (start.width + growX) / start.width); const down = Math.max(.01, (start.height + growY) / start.height);
    scale = clampScale(start.scale * (Math.abs(Math.log(across)) > Math.abs(Math.log(down)) ? across : down));
    // Past the slide's edge the box stops there and the text goes on growing, wrapped.
    const free = start.rotation ? start.slideWidth : sideX > 0 ? start.slideWidth - (start.x - start.width / 2) : start.x + start.width / 2;
    width = Math.min(fitWidth(start.width * scale / start.scale), Math.max(start.width, free));
  } else if (sideX) width = fitWidth(start.width + growX);
  const text = measure(width, scale);
  if (sideY && !sideX) {
    const rows = Math.round((start.height + growY) / text.lineHeight);
    lines = rows > text.lines ? Math.min(MAX_SCENE_TEXT_LINES, rows) : undefined;
  } else if (lines !== undefined) lines = Math.min(MAX_SCENE_TEXT_LINES, Math.max(lines, text.lines));
  const height = lines === undefined ? text.height : lines * text.lineHeight;
  // The side opposite the grip stays where it is; a side grip keeps the edge the text hangs from.
  const shiftX = sideX * (width - start.width) / 2;
  const shiftY = (sideY || growthOf(start.verticalAlign)) * (height - start.height) / 2;
  const angle = start.rotation * Math.PI / 180;
  return { width, height, scale, lines,
    x: start.x + shiftX * Math.cos(angle) - shiftY * Math.sin(angle),
    y: start.y + shiftX * Math.sin(angle) + shiftY * Math.cos(angle) };
}

/** The text at another size: words with a size of their own keep their share of it. */
export function scaledFormat(format: SceneTextStyle, scale: number): SceneTextStyle {
  const before = format.scale ?? 100;
  if (scale === before) return {};
  return { scale, ...(format.marks?.some(mark => mark.scale !== undefined) ? { marks: format.marks.map(mark =>
    mark.scale === undefined ? mark : { ...mark, scale: clampScale(mark.scale * scale / before) }) } : {}) };
}
