import { describe, expect, it } from 'vitest';
import { largestSize, moveOntoSlide, roomAbove, roomFor } from '../../src/editor/scene/fields/text-room.js';
import { resizeText, scaledFormat, type MeasureText, type TextFrame } from '../../src/editor/scene/fields/text-resize.js';
import { textOfField } from '../../src/editor/scene/fields/text-settle.js';

// A text of 1000 px on one line at 100 %, on lines of 40 px.
const measure: MeasureText = (width, scale) => { const lines = Math.max(1, Math.ceil(1000 * scale / 100 / width - 1e-9)); const lineHeight = 40 * scale / 100; return { lines, lineHeight, height: lines * lineHeight }; };
const frame = (patch: Partial<TextFrame> = {}): TextFrame => ({ x: 500, y: 300, width: 500, height: 80, scale: 100, lines: undefined, rotation: 0, verticalAlign: undefined, slideWidth: 1600, ...patch });
const edges = (box: { x: number; y: number; width: number; height: number }) => ({ left: box.x - box.width / 2, right: box.x + box.width / 2, top: box.y - box.height / 2, bottom: box.y + box.height / 2 });

describe('sizing a text on the canvas', () => {
  it('scales the text with its box from a corner, the opposite corner in place', () => {
    const next = resizeText(frame(), 'se', 250, 40, measure);
    expect(next).toMatchObject({ scale: 150, width: 750, height: 120, lines: undefined });
    expect(edges(next)).toMatchObject({ left: 250, top: 260 });
    expect(edges(resizeText(frame(), 'nw', 250, 40, measure))).toMatchObject({ right: 750, bottom: 340 });
  });
  it('stops the box at the edge of the slide while the text goes on growing', () => {
    const next = resizeText(frame({ x: 1200 }), 'se', 0, 160, measure);
    expect(next.scale).toBe(300); expect(edges(next).right).toBe(1600);
  });
  it('wraps the text at the same size from a side, hanging from the edge it is aligned to', () => {
    const next = resizeText(frame(), 'e', -250, 0, measure);
    expect(next).toMatchObject({ scale: 100, width: 250, height: 160 }); expect(edges(next)).toMatchObject({ left: 250, top: 260 });
    expect(edges(resizeText(frame({ verticalAlign: 'bottom' }), 'e', -250, 0, measure)).bottom).toBe(340);
    expect(resizeText(frame({ verticalAlign: 'middle' }), 'w', -250, 0, measure).y).toBe(300);
  });
  it('never leaves a box lower than its text needs', () => {
    expect(resizeText(frame({ lines: 2 }), 'e', -250, 0, measure).lines).toBe(4);
    expect(resizeText(frame(), 's', 0, 80, measure)).toMatchObject({ lines: 4, scale: 100, height: 160 });
    expect(resizeText(frame({ lines: 4, height: 160 }), 's', 0, -140, measure)).toMatchObject({ lines: undefined, height: 80 });
  });
  it('keeps the opposite side of a turned box in place', () => {
    const next = resizeText(frame({ rotation: 90 }), 'e', 500, 0, measure);
    // Its own left side points up: that side stays, the box grows down the slide (and the shorter text moves its middle).
    expect(next.y).toBeCloseTo(550); expect(next.x).toBeCloseTo(520);
  });
  it('scales words with a size of their own along with the text', () => {
    expect(scaledFormat({ marks: [{ start: 0, end: 2, scale: 150 }, { start: 3, end: 4, bold: false }] }, 200)).toEqual({ scale: 200, marks: [{ start: 0, end: 2, scale: 300 }, { start: 3, end: 4, bold: false }] });
    expect(scaledFormat({ scale: 120 }, 120)).toEqual({});
  });
});

describe('the free room around a text', () => {
  const slide = { width: 1000, height: 600 };
  it('goes down to what is under it and sideways to what is beside it', () => {
    const own = { left: 300, right: 700, top: 100, bottom: 150 };
    const room = roomFor(own, [{ left: 0, right: 1000, top: 400, bottom: 500 }, { left: 800, right: 950, top: 90, bottom: 300 }], slide);
    expect(room).toEqual({ left: 30, right: 788, top: 100, bottom: 388 });
  });
  it('is never smaller than the text has now', () => {
    const own = { left: 10, right: 990, top: 100, bottom: 420 };
    expect(roomFor(own, [{ left: 0, right: 1000, top: 415, bottom: 500 }], slide)).toMatchObject({ left: 10, right: 990, bottom: 420 });
  });
  it('moves a text back onto the slide, clear of the edge it ran off, unless it is too big', () => {
    expect(moveOntoSlide({ left: 800, right: 1100, top: 100, bottom: 200 }, slide)).toEqual({ x: -130, y: 0 });
    expect(moveOntoSlide({ left: -40, right: 200, top: 500, bottom: 640 }, slide)).toEqual({ x: 70, y: -58 });
    expect(moveOntoSlide({ left: 100, right: 1200, top: 100, bottom: 200 }, slide)).toBeUndefined();
  });
  it('goes up to what is above it, for a text off the bottom', () => {
    const room = { left: 100, right: 900, top: 500, bottom: 582 };
    expect(roomAbove(room, [{ left: 0, right: 500, top: 100, bottom: 200 }, { left: 920, right: 990, top: 100, bottom: 400 }], slide)).toBe(212);
    expect(roomAbove(room, [], slide)).toBe(18);
  });
  it('finds the largest size that fits', () => {
    expect(largestSize(50, 200, scale => scale <= 137)).toBe(137);
    expect(largestSize(50, 200, () => true)).toBe(200);
    expect(largestSize(50, 200, () => false)).toBeUndefined();
  });
});

describe('which text an edit changes', () => {
  it('reads it from the field, and leaves drags alone', () => {
    expect(textOfField('prompt')).toEqual({ target: 'promptStyle', typed: true });
    expect(textOfField('format-box:text-2')).toEqual({ target: 'box:text-2', typed: true });
    expect(textOfField('textBox-text-2-text')).toEqual({ target: 'box:text-2', typed: true });
    expect(textOfField('layout-text-2')).toEqual({ target: 'box:text-2', typed: false });
    for (const field of ['layout-text-2:1766', 'prompt-placement:1766', 'timer', 'option-a']) expect(textOfField(field)).toBeUndefined();
  });
});
