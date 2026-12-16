import { useSyncExternalStore } from 'react';

/**
 * The background music dips while the end screen's drumroll and fanfare play (owner, 16 Dec 2026), then comes back. The
 * end screen's sounds set it (event-sounds.tsx); the music player plays quieter while it lasts.
 */
let until = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = () => { for (const listener of listeners) listener(); };

/** Lowers the music for `seconds` from now (a later dip extends it). */
export function dipMusic(seconds: number) {
  until = Math.max(until, Date.now() + seconds * 1000);
  clearTimeout(timer);
  timer = setTimeout(() => { until = 0; tell(); }, until - Date.now());
  tell();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const dipped = () => until > Date.now();
/** Whether the music is dipped now. */
export const useMusicDip = () => useSyncExternalStore(subscribe, dipped, () => false);
