import { useLayoutEffect, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';

/**
 * The cursor in a text whose words have sizes or fonts of their own. A text field draws all its letters alike, so its own
 * cursor and clicks land beside the words as they are shown. Here they follow the formatted copy the author sees; the
 * field still holds the text, the selection and the keyboard.
 */
export interface Caret { left: number; top: number; height: number }

/** The letters of the shown copy, text node by text node; undefined when it does not show the field's own text. */
function letters(copy: HTMLElement, value: string) {
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT); const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes.map(node => node.data).join('') === value ? nodes : undefined;
}
function rectAt(nodes: readonly Text[], from: number, to: number): DOMRect | undefined {
  let start = 0;
  for (const node of nodes) {
    if (from < start + node.length || (from === to && from === start + node.length && node === nodes.at(-1))) {
      const range = document.createRange(); range.setStart(node, from - start); range.setEnd(node, Math.min(node.length, to - start));
      return [...range.getClientRects()].at(-1);
    }
    start += node.length;
  }
  return undefined;
}

/** Where the cursor stands before letter `at`, on the screen. */
function caretOnScreen(copy: HTMLElement, value: string, at: number): Caret | undefined {
  const nodes = letters(copy, value); if (!nodes) return undefined;
  const next = at < value.length && value[at] !== '\n' ? rectAt(nodes, at, at + 1) : undefined;
  if (next) return { left: next.left, top: next.top, height: next.height };
  const before = at > 0 && value[at - 1] !== '\n' ? rectAt(nodes, at - 1, at) : undefined;
  if (before) return { left: before.right, top: before.top, height: before.height };
  return undefined;
}

/** The letter under a point of the screen. */
function letterAt(field: HTMLElement, copy: HTMLElement, value: string, x: number, y: number): number | undefined {
  const nodes = letters(copy, value); if (!nodes) return undefined;
  const [fieldEvents, copyEvents] = [field.style.pointerEvents, copy.style.pointerEvents];
  field.style.pointerEvents = 'none'; copy.style.pointerEvents = 'auto';
  const spot = 'caretPositionFromPoint' in document ? document.caretPositionFromPoint(x, y) : null;
  field.style.pointerEvents = fieldEvents; copy.style.pointerEvents = copyEvents;
  const index = spot ? nodes.indexOf(spot.offsetNode as Text) : -1;
  return index < 0 ? undefined : nodes.slice(0, index).reduce((sum, node) => sum + node.length, 0) + spot!.offset;
}

export function useMarkedCaret(field: RefObject<HTMLTextAreaElement | null>, copy: RefObject<HTMLDivElement | null>, on: boolean, focused: boolean, value: string) {
  const [caret, setCaret] = useState<Caret>();
  const place = () => {
    const area = field.current; const shown = copy.current; const frame = area?.closest<HTMLElement>('.canvas-box-frame');
    if (!on || !focused || !area || !shown || area.selectionStart !== area.selectionEnd) { setCaret(undefined); return; }
    // Measured straight: a turned box gives the letters' outer corners.
    const turn = frame?.style.rotate ?? ''; if (frame) frame.style.rotate = 'none';
    const at = caretOnScreen(shown, area.value, area.selectionStart); const box = area.parentElement!.getBoundingClientRect(); const zoom = box.width / (area.parentElement!.offsetWidth || 1) || 1;
    if (frame) frame.style.rotate = turn;
    const next = at && { left: (at.left - box.left) / zoom, top: (at.top - box.top) / zoom, height: at.height / zoom };
    setCaret(now => now && next && now.left === next.left && now.top === next.top && now.height === next.height ? now : next);
  };
  useLayoutEffect(place, [on, focused, value]);
  useLayoutEffect(() => {
    if (!on || !focused || !copy.current) return;
    const changed = () => { if (document.activeElement === field.current) place(); };
    document.addEventListener('selectionchange', changed);
    const watch = new ResizeObserver(changed); watch.observe(copy.current);
    return () => { document.removeEventListener('selectionchange', changed); watch.disconnect(); };
  });
  const hit = (x: number, y: number) => field.current && copy.current ? letterAt(field.current, copy.current, field.current.value, x, y) : undefined;
  return { caret,
    /** A press puts the cursor at the letter under the pointer; dragged, it selects from there. Double clicks stay the browser's. */
    onPointerDown: (event: PointerEvent<HTMLTextAreaElement>) => {
      if (!on || event.button !== 0 || event.detail > 1) return;
      const area = event.currentTarget; const { clientX, clientY, shiftKey, pointerId } = event;
      const at = hit(clientX, clientY); if (at === undefined) return;
      const from = shiftKey ? area.selectionStart : at;
      const select = (to: number) => area.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? 'backward' : 'forward');
      // After the browser has put its own cursor down.
      requestAnimationFrame(() => { if (document.activeElement === area) select(at); });
      const move = (now: globalThis.PointerEvent) => { if (now.pointerId !== pointerId) return; const to = hit(now.clientX, now.clientY); if (to !== undefined) requestAnimationFrame(() => select(to)); };
      const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    },
    /** Up and down go by the lines as shown. */
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
      const area = event.currentTarget;
      if (!on || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || !copy.current) return;
      const at = caretOnScreen(copy.current, area.value, area.selectionStart); if (!at) return;
      const to = hit(at.left + .5, event.key === 'ArrowUp' ? at.top - at.height * .4 : at.top + at.height * 1.4);
      if (to === undefined) return;
      event.preventDefault(); area.setSelectionRange(to, to);
    } };
}
