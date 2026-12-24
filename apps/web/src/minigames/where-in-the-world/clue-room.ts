import { useLayoutEffect, useRef } from 'react';

/** Where the clue card ends with a one-line question; what floats under it (geo.css) is placed for that. */
const CLUE_BOTTOM = 74;

/** A long question takes more lines: what sits under the clue moves down by as much (`--geo-clue-extra` on the map). */
export function useClueRoom() {
  const clue = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = clue.current; const map = element?.parentElement; if (!element || !map) return;
    const place = () => map.style.setProperty('--geo-clue-extra', `${Math.max(0, element.offsetTop + element.offsetHeight - CLUE_BOTTOM)}px`);
    place(); const resize = new ResizeObserver(place); resize.observe(element);
    return () => { resize.disconnect(); map.style.removeProperty('--geo-clue-extra'); };
  }, []);
  return clue;
}
