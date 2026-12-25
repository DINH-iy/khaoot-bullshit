import { useEffect, useRef, useState } from 'react';
import { arrivingMs } from '../next-scene/running.js';
import { AWARD_SECONDS, type RoomSnapshot } from '@party/contracts';

type Settings = Pick<RoomSnapshot['settings'], 'awardAuto' | 'awardSeconds' | 'awardStep'>;

/**
 * Which end award the shared screen shows: the one the host chose, or, moving on by themselves, as many awards on
 * from it as `awardSeconds` fit in the time since (`since`: the server's time). Before the host touched anything,
 * the screen counts from when it showed the first award (`shownAt`). `now` is on the server's clock.
 */
export function awardIndex(settings: Settings, count: number, now: number, shownAt: number): number {
  if (count <= 0) return 0;
  const base = Math.min(settings.awardStep?.at ?? 0, count - 1);
  if (settings.awardAuto === false || count < 2) return base;
  const since = settings.awardStep?.since ? Date.parse(settings.awardStep.since) : shownAt;
  const seconds = settings.awardSeconds ?? AWARD_SECONDS.standard;
  const steps = Math.max(0, Math.floor((now - since) / (seconds * 1000)));
  return (base + steps) % count;
}

/** The award shown now, ticking over by itself while the awards move on (`offset`: server time minus this device's). */
export function useAwardIndex(state: RoomSnapshot, offset: number): number {
  const count = state.view.awards?.length ?? 0;
  // Not under the animation that brings them (page 66).
  const shownAt = useRef(Date.now() + offset + arrivingMs(state.view.nextScene, Date.now() + offset));
  const [now, setNow] = useState(() => Date.now() + offset);
  const auto = state.settings.awardAuto !== false && count > 1;
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(timer);
  }, [auto, offset]);
  return awardIndex(state.settings, count, auto ? now : Date.now() + offset, shownAt.current);
}
