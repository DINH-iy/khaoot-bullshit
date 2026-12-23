import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * A reveal's map fills the whole shared screen behind the head (board GG: the globe is sized and placed against the
 * full screen). Returns the card's ref, the map's offsets to stretch it there, and the screen's size. Only over a
 * shared screen of its own (the TV, the host's preview of it); anywhere else the map keeps its own box.
 */
export function useScreenBleed() {
  const card = useRef<HTMLElement>(null); const [bleed, setBleed] = useState<CSSProperties>({}); const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = card.current; if (!element) return;
    const screen = element.closest<HTMLElement>('.room.kit-screen') ?? element;
    // Layout offsets, not on-screen boxes: the screen may still be sliding in (a transform) when this runs.
    const measure = () => { const at = offsetIn(element, screen); const width = screen.clientWidth; const height = screen.clientHeight;
      setBleed({ top: -at.top, left: -at.left, right: at.left + element.offsetWidth - width, bottom: at.top + element.offsetHeight - height });
      setBox(previous => previous.width === width && previous.height === height ? previous : { width, height }); };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); observer.observe(screen);
    return () => observer.disconnect();
  }, []);
  return { card, bleed, box };
}

/** Where an element sits inside an ancestor, by layout (transforms left out). */
function offsetIn(element: HTMLElement, ancestor: HTMLElement): { top: number; left: number } {
  let top = 0, left = 0; let at: HTMLElement | null = element;
  while (at && at !== ancestor && ancestor.contains(at)) { top += at.offsetTop; left += at.offsetLeft; at = at.offsetParent as HTMLElement | null; }
  if (at !== ancestor) { const own = element.getBoundingClientRect(); const all = ancestor.getBoundingClientRect(); return { top: own.top - all.top, left: own.left - all.left }; }
  return { top, left };
}
