import { useSyncExternalStore } from 'react';

// *Always go through the steps*: whether a new scene opens the steps, for the person at this browser. On until switched off.
const KEY = 'party.editor.sceneSteps'; const watching = new Set<() => void>();
export const stepsOn = (): boolean => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setStepsOn(on: boolean) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: the steps stay on */ } for (const tell of watching) tell(); }
export const useStepsOn = () => useSyncExternalStore(tell => { watching.add(tell); return () => { watching.delete(tell); }; }, stepsOn);
