import { useEffect, useRef } from 'react';

/** Smaller differences between the bar and the clock are left alone: a late tick says nothing about the time. */
const CLOSE_MS = 250;
/** Up to here the bar goes on from where it is and only changes its speed; beyond it (time added or taken away) it moves to the new place. */
const NUDGE_MS = 1500;
const MOVE_MS = 250;
const at = (share: number) => `translateX(${((share - 1) * 100).toFixed(3)}%)`;

/**
 * The coloured part of a time bar. Once the clock ticks it runs to the end as one movement of the browser, so a busy
 * page can't make it stutter, and a small correction of the clock never makes it jump. Its parent hides what sticks out.
 */
export function TimeFill({ share, left, running, className }: { share: number; left: number; running: boolean; className?: string }) {
  const root = useRef<HTMLSpanElement>(null); const run = useRef<Animation>(undefined); const before = useRef(left);
  useEffect(() => {
    const element = root.current; const ticked = before.current !== left; before.current = left;
    if (!element) return;
    if (!running || left <= 0) { run.current?.cancel(); run.current = undefined; return; }
    // A picture of a round (the editor) has a time that never changes: it stands still.
    if (!ticked || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const old = run.current; const off = old ? Math.abs(Number(old.effect!.getTiming().duration) - Number(old.currentTime ?? 0) - left) : 0;
    if (old && off <= CLOSE_MS) return;
    const shown = element.offsetWidth ? 1 + new DOMMatrix(getComputedStyle(element).transform).m41 / element.offsetWidth : share;
    const frames: Keyframe[] = [{ transform: at(shown) }, { transform: at(0) }];
    if (off > NUDGE_MS && left > MOVE_MS) frames.splice(1, 0, { transform: at(share * (1 - MOVE_MS / left)), offset: MOVE_MS / left });
    run.current = element.animate(frames, { duration: left, fill: 'forwards' });
    old?.cancel();
  }, [left, running, share]);
  useEffect(() => () => { run.current?.cancel(); run.current = undefined; }, []);
  return <span ref={root} className={className} style={{ transform: at(share) }} />;
}
