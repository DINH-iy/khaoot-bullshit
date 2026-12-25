import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// When the poster gives way to the steps (page 58). The movement itself is CSS (how-it-works.css); this says which part
// is on, so what isn't on the screen doesn't run, and a paused room stops where it is.

/** The poster stays until here, then fades while the steps come up. */
export const POSTER_MS = 3100;
/** The poster is gone. */
export const FADED_MS = 3600;
/** A screen that joins later than this goes straight to the steps. */
export const LATE_MS = 1000;
/** A Ready moment shorter than this has no poster. */
export const POSTER_READY_MS = 8000;

export type HowPhase = 'poster' | 'change' | 'steps';

const QUERY = '(prefers-reduced-motion: reduce)';
const watch = (listener: () => void) => { const query = matchMedia(QUERY); query.addEventListener('change', listener); return () => query.removeEventListener('change', listener); };
export const useReducedMotion = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => false);

/** The part that is on at `ms` into the moment, and when the next one starts. */
export const phaseAt = (ms: number): HowPhase => ms < POSTER_MS ? 'poster' : ms < FADED_MS ? 'change' : 'steps';
/** Whether a screen that opens now shows the poster: there is time for one, and the screen is not late. */
export const opensWithPoster = (elapsed: number, readyMs: number | undefined) => elapsed < LATE_MS && (readyMs === undefined || readyMs >= POSTER_READY_MS);

/**
 * Plays the poster once, from where the moment is (`elapsed`, worked out from the server's time when this screen opened).
 * Its own stopwatch then runs on, and stands still while the room is paused. `late`: straight to the steps, no movement.
 */
export function useHowTimeline(elapsed: number, readyMs: number | undefined, paused: boolean): { phase: HowPhase; late: boolean } {
  const [late] = useState(() => !opensWithPoster(elapsed, readyMs));
  const [phase, setPhase] = useState<HowPhase>(late ? 'steps' : 'poster');
  const at = useRef(elapsed);
  useEffect(() => {
    if (paused || phase === 'steps') return;
    const next = phase === 'poster' ? POSTER_MS : FADED_MS; const from = performance.now(); const start = at.current;
    const timer = setTimeout(() => { at.current = next; setPhase(phaseAt(next)); }, Math.max(0, next - start));
    return () => { clearTimeout(timer); at.current = Math.max(at.current, Math.min(next, start + performance.now() - from)); };
  }, [phase, paused]);
  return { phase, late };
}
