import { useEffect, useState } from 'react';
import type { GameMediaFile, MediaReady } from '@party/contracts';

/**
 * Loading the whole game ahead (owner, 1 Jan 2027: everything, videos too): the host's screen and the shared screen fetch
 * every library file the game uses (the room's `gameMedia`) into the browser's cache while the lobby is open, so no scene
 * waits for its pictures, songs or videos over the wifi. The files are served as immutable, so a cached one is used as is.
 * A signal only: Start never waits for it, and a file that fails simply loads when its scene comes, as before.
 */

// Across remounts and rooms of this page: a file fetched once is in the cache.
const loaded = new Set<string>(); const failed = new Set<string>();
const listeners = new Set<() => void>();
let queue: GameMediaFile[] = []; let running = 0; let limit = 3;

function pump() {
  while (running < limit && queue.length) {
    const file = queue.shift()!;
    if (loaded.has(file.url) || failed.has(file.url)) continue;
    running++;
    void fetchInto(file.url).then(() => loaded.add(file.url), () => failed.add(file.url)).finally(() => {
      running--; listeners.forEach(listener => listener()); pump();
    });
  }
}

/** Reads the whole file, chunk by chunk without keeping it, so the browser's cache holds it and this page does not. */
async function fetchInto(url: string) {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok || !response.body) throw new Error(String(response.status));
  const reader = response.body.getReader();
  while (!(await reader.read()).done) { /* only the cache keeps it */ }
}

/**
 * Loads `files` (pictures first, the server's order) and says how far it is. `busy`: a game is playing, so one file at a
 * time, never in the way of the scene on show; in the lobby three at once.
 */
export function useGameMediaLoad(files: readonly GameMediaFile[] | undefined, busy: boolean): MediaReady | null {
  const key = files?.map(file => file.url).join(' ') ?? '';
  const [, setTick] = useState(0);
  useEffect(() => {
    const listener = () => setTick(tick => tick + 1); listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
  useEffect(() => { limit = busy ? 1 : 3; pump(); }, [busy]);
  useEffect(() => {
    if (!files?.length) return;
    const waiting = new Set(queue.map(file => file.url));
    queue.push(...files.filter(file => !loaded.has(file.url) && !failed.has(file.url) && !waiting.has(file.url)));
    pump();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- the list, by its files
  if (!files?.length) return null;
  const done = files.filter(file => loaded.has(file.url)).length; const lost = files.filter(file => failed.has(file.url)).length;
  return { done, total: files.length, failed: lost };
}
