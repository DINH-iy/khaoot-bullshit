import { useLayoutEffect, type RefObject } from 'react';

/**
 * The screen preview's units in pixels, measured: `--cq` (1 % of the screen's width) and `--qu` (one unit of the
 * 1440-wide board). Container units (`cqw`) would do the same, but Firefox keeps an element's first value when the
 * container grows later (the canvas starts narrow): answers stayed small until hovered. Measured values follow every
 * resize in every browser.
 */
export function useScreenUnits(screen: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = screen.current;
    const container = element?.closest<HTMLElement>('.tv') ?? element;
    if (!element || !container) return;
    const measure = () => {
      const width = container.clientWidth; if (!width) return;
      element.style.setProperty('--cq', `${width / 100}px`);
      element.style.setProperty('--qu', `${width / 1440}px`);
    };
    measure();
    const watch = new ResizeObserver(measure); watch.observe(container);
    return () => watch.disconnect();
  });
}
