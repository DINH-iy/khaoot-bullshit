import { useSyncExternalStore } from 'react';
import type { SceneCharacterStyle } from '@party/contracts';

/**
 * Words selected in a text on the canvas (owner, 16 Dec 2026: one toolbar, not one for the box and one for its words).
 * The text publishes its selection here; the box's toolbar (canvas-toolbar.tsx) then sets the font, size, marks and
 * colour of those words instead of the whole text.
 */
export interface WordsSelection { box: string; style: SceneCharacterStyle; apply: (patch: SceneCharacterStyle | null) => void }

let current: WordsSelection | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function setWordsSelection(next: WordsSelection | undefined) {
  if (next === current) return;
  current = next; listeners.forEach(listener => listener());
}
/** Clears the selection only when it is still this box's. */
export function clearWordsSelection(box: string | undefined) { if (current && current.box === box) setWordsSelection(undefined); }
export function useWordsSelection(box: string | undefined): WordsSelection | undefined {
  const selection = useSyncExternalStore(subscribe, () => current, () => undefined);
  return box && selection?.box === box ? selection : undefined;
}
