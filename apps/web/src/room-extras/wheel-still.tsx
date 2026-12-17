import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * The standing wheel of a wheel scene. Its CSS size (59% of the screen's height) is a cap: on a screen wider than 16:9,
 * or under a long title, that ran off the bottom (owner, 17 Dec 2026). Here it also shrinks to the room left between its
 * top and the bottom of the room, measured in the room's own pixels so the host's scaled preview fits the same way.
 */
export function WheelStill({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = box.current; const room = element?.closest<HTMLElement>('.room'); if (!element || !room) return;
    const fit = () => {
      element.style.removeProperty('max-width');
      const own = element.getBoundingClientRect(); const bottom = Math.min(room.getBoundingClientRect().bottom, window.innerHeight);
      // The room may be scaled (the host's preview): turn screen pixels back into the element's own.
      const scale = element.offsetWidth ? own.width / element.offsetWidth : 1; if (!scale) return;
      const left = (bottom - own.top) / scale - 24;
      if (left > 0 && left < element.offsetWidth) element.style.maxWidth = `${Math.floor(left)}px`;
    };
    fit();
    const watch = new ResizeObserver(fit); watch.observe(room);
    window.addEventListener('resize', fit);
    return () => { watch.disconnect(); window.removeEventListener('resize', fit); };
  }, []);
  return <div ref={box} className="room-wheel-still" aria-hidden="true">{children}</div>;
}
