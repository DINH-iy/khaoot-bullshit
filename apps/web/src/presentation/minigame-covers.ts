import { useEffect, useSyncExternalStore } from 'react';
import { MinigameCoversSchema, type MinigameCovers } from '@party/contracts';
import { roomApi } from '../room/api.js';

// The owner's minigame covers (Admin › Minigames), read once per page load by the first cover shown. Until they
// arrive, or when the server cannot be reached, every game keeps its drawn cover.
let covers: MinigameCovers = {};
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();
const tell = () => { for (const listener of listeners) listener(); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const load = () => loading ??= roomApi('/api/site/covers').then(data => {
  const parsed = MinigameCoversSchema.safeParse(data); if (parsed.success) { covers = parsed.data; tell(); }
}, () => { loading = undefined; });

export function useMinigameCovers(): MinigameCovers {
  useEffect(() => { void load(); }, []);
  return useSyncExternalStore(subscribe, () => covers, () => covers);
}
/** After the owner changed a cover: this page shows it at once. */
export function setMinigameCovers(next: MinigameCovers) { covers = next; loading = Promise.resolve(); tell(); }
