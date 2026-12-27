import type { CSSProperties } from 'react';
import type { FillTarget, TextField } from './store.js';

/** How far the cursor is from the left of a text field on the screen (a hidden copy of the field measures the text before it). */
function caretX(field: TextField, at: number) {
  const style = getComputedStyle(field); const mirror = document.createElement('div');
  for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'padding', 'boxSizing', 'textTransform', 'textAlign', 'wordSpacing', 'textIndent'] as const) mirror.style[name] = style[name];
  const area = field instanceof HTMLTextAreaElement;
  Object.assign(mirror.style, { position: 'fixed', visibility: 'hidden', top: '0', left: '0', width: `${field.clientWidth}px`, whiteSpace: area ? 'pre-wrap' : 'pre', overflowWrap: 'anywhere' });
  const caret = document.createElement('span'); caret.textContent = '\u200b';
  mirror.append(field.value.slice(0, at), caret, field.value.slice(at));
  document.body.appendChild(mirror);
  const x = caret.getBoundingClientRect().left - field.scrollLeft; mirror.remove();
  // A canvas text may be drawn smaller or larger than it is.
  const box = field.getBoundingClientRect(); const zoom = box.width / (field.offsetWidth || 1) || 1;
  return Math.max(0, Math.min(x * zoom, box.width));
}

const EDGE = 8; const GAP = 8;
/** The menu's width and how high its tallest tab is: the side it opens to is chosen for that, so it never changes sides. */
export const MENU_WIDTH = 412; const MENU_HEIGHT = 470;

export interface Spot { up: boolean; offset: number }
/** Which side of the text the menu opens to, and where along it: at the cursor, or at the button that opened it. */
export function chooseSpot({ field, start, by }: FillTarget): Spot {
  const box = textBox(field); const below = window.innerHeight - box.bottom; const above = box.top;
  const button = by?.getBoundingClientRect();
  const x = button ? button.left + button.width / 2 - 254 : field.getBoundingClientRect().left + caretX(field, start) - 45;
  return { up: below < MENU_HEIGHT + GAP + EDGE && above > below, offset: x - field.getBoundingClientRect().left };
}

/** The frame of the text on the canvas, else the field itself. */
const textBox = (field: TextField) => (field.closest('.canvas-box-frame') ?? field).getBoundingClientRect();

/** Where the menu stands now: under the text (or above it), inside the window; what does not fit scrolls inside it. */
export function placeMenu({ field }: FillTarget, { up, offset }: Spot): CSSProperties {
  const box = textBox(field); const { innerWidth, innerHeight } = window;
  const left = Math.max(EDGE, Math.min(field.getBoundingClientRect().left + offset, innerWidth - MENU_WIDTH - EDGE));
  // A text taller than the window leaves no room on either side: then the menu lies over its end; on a low window it gets lower instead.
  const room = Math.min(150, innerHeight - 2 * EDGE);
  const origin = `${Math.round(Math.max(20, Math.min(MENU_WIDTH - 20, field.getBoundingClientRect().left + offset + 60 - left)))}px ${up ? '100%' : '0'}`;
  if (up) { const bottom = Math.max(EDGE, Math.min(innerHeight - box.top + GAP, innerHeight - EDGE - room)); return { left, bottom, maxHeight: innerHeight - bottom - EDGE, transformOrigin: origin }; }
  const top = Math.max(EDGE, Math.min(box.bottom + GAP, innerHeight - EDGE - room)); return { left, top, maxHeight: innerHeight - top - EDGE, transformOrigin: origin };
}

/** On a phone: a sheet on the bottom edge, above the keyboard, leaving the top of the screen for the text. */
export function placeSheet(): CSSProperties {
  const view = window.visualViewport; const height = view?.height ?? window.innerHeight; const top = view?.offsetTop ?? 0;
  return { bottom: Math.max(0, window.innerHeight - top - height), maxHeight: Math.max(220, height - 110) };
}
