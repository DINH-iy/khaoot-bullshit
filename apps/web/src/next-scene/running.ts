import { useEffect, useState } from 'react';
import type { NextSceneView } from '@party/contracts';

/** Milliseconds (server clock) until the animation to this scene is over; 0 without one, after it, and once skipped. */
export const arrivingMs = (view: NextSceneView | undefined, now: number) => !view || view.skipped ? 0 : Math.max(0, Date.parse(view.until) - now);

/** Whether the room is on its way to the next scene; changes by itself when the animation is over. */
export function useArriving(view: NextSceneView | undefined, offset: number): boolean {
  const [, tick] = useState(0); const left = arrivingMs(view, Date.now() + offset);
  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => tick(value => value + 1), left + 20); return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.at, view?.skipped, offset]);
  return left > 0;
}
/**
 * The scene's own time as the screens show it: it starts once the animation is over (the server gave the clock that much
 * more), so until then it stands at the whole of it.
 */
export const heldTime = (remaining: number | null, view: NextSceneView | undefined, offset: number) => remaining === null ? null : Math.max(0, remaining - arrivingMs(view, Date.now() + offset));
