import { MIN_SCENE_TEXT_SCALE, type SceneTextStyle } from '@party/contracts';
import { SMALL_FIT } from '../small-texts.js';
import { slidePercent } from '../../../presentation/slide-object.js';
import type { TextChange } from './text-gesture.js';
import { frameOn, lettersOn, measureText, runsOffSlide, shownFit, slideOf, type Slide } from './text-measure.js';
import { scaledFormat } from './text-resize.js';

/** The free part of the slide around a text, in the slide's pixels: from its top down, as wide as nothing is in the way. */
export interface Room { left: number; right: number; top: number; bottom: number }
interface Rect { left: number; right: number; top: number; bottom: number }

const EDGE = .03;

/** `around`: the other things on the slide. What stands beside the text limits its width, what is under it its height. */
export function roomFor(own: Rect, around: readonly Rect[], slide: { width: number; height: number }): Room {
  const gap = slide.width * .012;
  let left = Math.min(own.left, slide.width * EDGE); let right = Math.max(own.right, slide.width * (1 - EDGE));
  for (const other of around) {
    if (other.bottom <= own.top || other.top >= own.bottom) continue;
    if (other.right <= own.left + gap) left = Math.max(left, Math.min(own.left, other.right + gap));
    else if (other.left >= own.right - gap) right = Math.min(right, Math.max(own.right, other.left - gap));
  }
  let bottom = Math.max(own.bottom, slide.height * (1 - EDGE));
  for (const other of around) if (other.top >= own.bottom - gap && other.right > left && other.left < right) bottom = Math.min(bottom, Math.max(own.bottom, other.top - gap));
  return { left, right, top: own.top, bottom };
}

/** How far up a room could begin: the lowest thing above it, or the slide's top edge. */
export function roomAbove(room: Room, around: readonly Rect[], slide: { width: number; height: number }): number {
  const gap = slide.width * .012;
  const above = around.filter(other => other.bottom <= room.top + gap && other.right > room.left && other.left < room.right).map(other => other.bottom + gap);
  return Math.min(room.top, Math.max(slide.height * EDGE, ...above));
}

/** How far to move something so it lies on the slide, clear of its edges; undefined when it is too big for that. */
export function moveOntoSlide(own: Rect, slide: { width: number; height: number }): { x: number; y: number } | undefined {
  const shift = (from: number, to: number, size: number) => to - from > size * (1 - 2 * EDGE) ? undefined
    : from < 0 ? size * EDGE - from : to > size ? size * (1 - EDGE) - to : 0;
  const x = shift(own.left, own.right, slide.width); const y = shift(own.top, own.bottom, slide.height);
  return x === undefined || y === undefined ? undefined : { x, y };
}

/** The largest size from `low` to `high` percent that `fits`, to the percent; undefined when not even the smallest does. */
export function largestSize(low: number, high: number, fits: (scale: number) => boolean): number | undefined {
  if (!fits(low)) return undefined;
  while (high > low) { const middle = Math.ceil((low + high) / 2); if (fits(middle)) low = middle; else high = middle - 1; }
  return low;
}

const PARTS = '.canvas-box-frame, [data-canvas-answer-key], .canvas-answer, .composition-media, .timer, .scene-slide-image, .scoreboard, .canvas-seats, .q-score-strip, [data-chip]';
// (The dashed place for a picture is the editor's only: the room does not show it.)
function partsAround(slide: Slide, frame: HTMLElement): Rect[] {
  return [...slide.slide.querySelectorAll<HTMLElement>(PARTS)].filter(part => part !== frame && !part.contains(frame) && !frame.contains(part) && !part.closest('[data-spacer], .canvas-media-drop-wrap') && !part.querySelector('.canvas-media-drop')).flatMap(part => {
    const box = part.getBoundingClientRect(); if (!box.width || !box.height) return [];
    const at = (value: number, from: number) => (value - from) / slide.zoom;
    return [{ left: at(box.left, slide.board.left), right: at(box.right, slide.board.left), top: at(box.top, slide.board.top), bottom: at(box.bottom, slide.board.top) }];
  });
}

export type TextFit = { step: 'fitLines' | 'fitWider' | 'fitMoved' | 'fitSmaller'; change: Partial<TextChange>; fits: boolean };

/**
 * Suggest a fit for a text that gets small (27 Dec 2026): worked out at once from the free room around it, in one step,
 * never by trying things on the author's slide or by swapping their font. A text kept on one line may wrap, when that is
 * enough; else its box takes the free room and the text the largest size, up to its own, that fits there. A text that
 * runs off the slide is moved back onto it, or made to fit where it would then lie over something else.
 */
export function fitTextToRoom(frame: HTMLElement, format: SceneTextStyle): TextFit | undefined {
  const slide = slideOf(frame); if (!slide) return undefined;
  const own = format.scale ?? 100; const shown = own * shownFit(frame);
  const box = frameOn(slide, frame);
  const at = (width: number, height: number) => (scale: number) => { const text = measureText(frame, { width, scale, unwrap: true }); return !text.cut && text.height <= height + 1; };
  const low = Math.max(1, Math.floor(shown));
  const parts = partsAround(slide, frame); const letters = runsOffSlide(frame) ? lettersOn(slide, frame) : undefined;
  if (format.wrap === 'none' && !letters) {
    // The place the game gives a question is at most this high (scene.css).
    const limit = parseFloat(getComputedStyle(frame.querySelector('.canvas-text-box')!).maxHeight) || box.height;
    const size = largestSize(low, own, at(box.width, Math.max(limit, box.height)));
    if (size && size >= own * SMALL_FIT) return { step: 'fitLines', change: { format: { wrap: undefined } }, fits: true };
  }
  const around = { left: box.x - box.width / 2, right: box.x + box.width / 2, top: box.y - box.height / 2, bottom: box.y + box.height / 2 };
  const move = letters && moveOntoSlide(letters, slide);
  const moved: TextFit | undefined = move && { step: 'fitMoved', fits: true, change: { placement: { x: slidePercent((box.x + move.x) * 100 / slide.width), y: slidePercent((box.y + move.y) * 100 / slide.height), width: slidePercent(box.width * 100 / slide.width, 2) } } };
  if (letters) {
    const over = (at: Rect, other: Rect) => at.left < other.right && other.left < at.right && at.top < other.bottom && other.top < at.bottom;
    const there = move && { left: letters.left + move.x, right: letters.right + move.x, top: letters.top + move.y, bottom: letters.bottom + move.y };
    if (moved && !parts.some(part => over(there!, part) && !over(letters, part))) return moved;
    // The part of its place that is on the slide, from its top: what it now lies over further down is in its way.
    const inside = (value: number, size: number) => Math.min(size * (1 - EDGE), Math.max(size * EDGE, value));
    around.left = inside(around.left, slide.width); around.right = inside(around.right, slide.width); around.top = inside(around.top, slide.height); around.bottom = around.top;
  }
  const room = roomFor(around, parts, slide);
  // One off the slide's bottom may go up too, as far as it needs.
  const top = letters ? roomAbove(room, parts, slide) : room.top;
  const width = room.right - room.left; const height = room.bottom - top;
  const size = largestSize(MIN_SCENE_TEXT_SCALE, Math.max(own, MIN_SCENE_TEXT_SCALE), at(width, height));
  // Larger than now, or whole where it is cut off now (fit-text.ts `break`).
  const cutOff = frame.querySelector('.canvas-text-box')?.getAttribute('data-fit') === 'break';
  if (!size || (!cutOff && !letters && size < shown * 1.05)) return moved;
  const text = measureText(frame, { width, scale: size, unwrap: true });
  const percent = (value: number, whole: number) => Math.round(value * 1000 / whole) / 10;
  return { step: size < Math.floor(shown) ? 'fitSmaller' : 'fitWider', fits: size >= own * SMALL_FIT, change: {
    placement: { x: percent((room.left + room.right) / 2, slide.width), y: percent(Math.max(top, Math.min(room.top, room.bottom - text.height)) + text.height / 2, slide.height), width: Math.floor(width * 1000 / slide.width) / 10 },
    format: { ...scaledFormat(format, size), lines: undefined, wrap: undefined } } };
}
