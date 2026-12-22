import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { countAt, moves, prefersReducedMotion } from './motion.js';

/** A number that counts up (or down) to `value` over `duration` ms; instant with reduced motion. Use tabular-nums. */
export function useCountUp(value: number, duration = 800): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || prefersReducedMotion()) { from.current = value; setShown(value); return; }
    let frame = 0; const began = performance.now();
    const tick = (now: number) => {
      const next = countAt(start, value, (now - began) / duration);
      from.current = next; setShown(next);
      if (next !== value) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
}
export function CountUp({ value, duration, format = String }: { value: number; duration?: number; format?: (value: number) => string }) {
  return <span className="ui-count">{format(useCountUp(value, duration))}</span>;
}

/**
 * Rows that move to their new place instead of jumping (scores, playlists, scene lists): give each row
 * `data-flip-key`; when `version` changes the rows slide from their old place. New rows slide in (staggered, at
 * most 6). Transform and opacity only; nothing with reduced motion.
 */
export function useListMotion(container: RefObject<HTMLElement | null>, version: unknown) {
  const places = useRef(new Map<string, { left: number; top: number }>());
  useLayoutEffect(() => {
    const root = container.current; if (!root) { places.current = new Map(); return; }
    const rows = [...root.querySelectorAll<HTMLElement>('[data-flip-key]')];
    const now = new Map(rows.map(row => { const box = row.getBoundingClientRect(); return [row.dataset['flipKey']!, { left: box.left, top: box.top }] as const; }));
    if (places.current.size && !prefersReducedMotion()) {
      const moved = moves(places.current, now);
      const duration = parseFloat(getComputedStyle(root).getPropertyValue('--ui-dur-panel')) || 220;
      let entering = 0;
      for (const row of rows) {
        const key = row.dataset['flipKey']!; const delta = moved.get(key);
        if (delta) row.animate([{ transform: `translate(${delta.x}px, ${delta.y}px)` }, { transform: 'none' }], { duration, easing: 'cubic-bezier(.2, .8, .2, 1)' });
        else if (!places.current.has(key) && entering < 6) row.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
          { duration: 180, delay: 30 * entering++, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
      }
    }
    places.current = now;
  }, [container, version]);
}

/**
 * A row of toggle buttons whose selected background slides to the new choice (admin tabs, arcade choices). The
 * container gets `data-seg-slide` and the selected button's box as `--seg-x/y/w/h`; its CSS paints the background
 * as `::before` (see motion.css) and drops the selected button's own. Re-measures when the row resizes.
 */
export function useSlidingChoice(container: RefObject<HTMLElement | null>, value: unknown) {
  useLayoutEffect(() => {
    const root = container.current; if (!root) return;
    const place = () => {
      const on = root.querySelector<HTMLElement>(':scope > :is([aria-pressed=true], [aria-selected=true], [aria-checked=true])');
      if (!on) { delete root.dataset['segSlide']; return; }
      root.style.setProperty('--seg-x', `${on.offsetLeft}px`); root.style.setProperty('--seg-y', `${on.offsetTop}px`);
      root.style.setProperty('--seg-w', `${on.offsetWidth}px`); root.style.setProperty('--seg-h', `${on.offsetHeight}px`);
      root.dataset['segSlide'] = '';
    };
    place();
    const watch = new ResizeObserver(place); watch.observe(root);
    return () => watch.disconnect();
  }, [container, value]);
}
