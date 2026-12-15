import { useEffect, useSyncExternalStore } from 'react';
import { sceneMediaUrl } from '@party/contracts';

/*
 * A library song's length (the library does not store it): read from the file's header in the browser, three files at
 * a time, each given up after 15 s, and kept for the page's life. A file that can't be read has no length (NaN).
 */
const LIMIT = 3;
const GIVE_UP_MS = 15_000;
const known = new Map<string, number>();
const waiting: string[] = [];
const asked = new Set<string>();
const listeners = new Set<() => void>();
let running = 0;
let version = 0;

function pump() {
  while (running < LIMIT && waiting.length) {
    const id = waiting.shift()!;
    running++;
    const audio = new Audio(); audio.preload = 'metadata';
    let settled = false;
    const done = (seconds: number) => {
      if (settled) return; settled = true; clearTimeout(timer);
      audio.removeAttribute('src'); audio.load();
      known.set(id, seconds); running--; version++;
      for (const listener of listeners) listener();
      pump();
    };
    const timer = setTimeout(() => done(Number.NaN), GIVE_UP_MS);
    audio.addEventListener('loadedmetadata', () => done(Number.isFinite(audio.duration) ? audio.duration : Number.NaN));
    audio.addEventListener('error', () => done(Number.NaN));
    audio.src = sceneMediaUrl(id);
  }
}

function ask(ids: readonly string[]) {
  for (const id of ids) if (!asked.has(id)) { asked.add(id); waiting.push(id); }
  pump();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The lengths in seconds of these songs that are known so far; the rest are read in the background. */
export function useSongLengths(ids: readonly string[]): ReadonlyMap<string, number> {
  const key = ids.join(',');
  useEffect(() => { if (key) ask(key.split(',')); }, [key]);
  useSyncExternalStore(subscribe, () => version);
  return known;
}

/** “3:50”, or nothing when the length is not known (yet). */
export const songClock = (seconds: number | undefined) => seconds === undefined || !Number.isFinite(seconds) ? ''
  : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
