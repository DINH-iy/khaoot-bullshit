import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FilesState } from '@party/contracts';
import { mapFiles, type MapFiles } from '../maps/map-files.js';

/** Over within this: no ring and no text, so nothing flashes. */
export const QUIET_MS = 500;
/** Other words after this long; the connection being gone does not count. */
export const SLOW_MS = 20_000;
/** How long *Ready to play* and *Ready, with a simpler map* stay, and how long the ring takes to fade. */
export const READY_MS = 2000; export const SIMPLE_MS = 4000; export const FADE_MS = 260;

export type SignalKind = 'none' | 'loading' | 'slow' | 'ready' | 'simple';
/** What a screen shows about its own download (page 56). `share` null: nothing counted yet, a small piece goes round. */
export interface ReadySignal { kind: SignalKind; share: number | null; lost: boolean; leaving: boolean }
export const NO_SIGNAL: ReadySignal = { kind: 'none', share: null, lost: false, leaving: false };
/** How far the time is: just started, past the quiet moment, slow; and after the end: shown, fading, gone. */
export interface SignalTime { step: 0 | 1 | 2; end: 'shown' | 'fading' | 'gone' }

/** Pure, so the states can be tested without a browser. */
export function readySignal(files: MapFiles, time: SignalTime, connected: boolean): ReadySignal {

  if (files.phase === 'none' || time.step === 0) return NO_SIGNAL;
  if (files.phase === 'loading') return { kind: time.step === 2 ? 'slow' : 'loading', share: files.share, lost: !connected, leaving: false };
  if (time.end === 'gone') return NO_SIGNAL;
  return { kind: files.phase, share: 1, lost: false, leaving: time.end === 'fading' };
}

/** What this device tells the room: only a state and, while it is on its way, a quarter. Null: nothing to tell (yet). */
export function filesReport(files: MapFiles, step: SignalTime['step']): FilesState | null {
  if (files.phase === 'none' || (files.phase === 'loading' && step === 0)) return null;
  if (files.phase !== 'loading') return { state: files.phase, quarter: 3 };
  return { state: step === 2 ? 'slow' : 'loading', quarter: Math.min(3, Math.floor((files.share ?? 0) * 4)) };
}

export const useMapFiles = (): MapFiles => useSyncExternalStore(mapFiles.subscribe, mapFiles.get);

/** This screen's own signal, and what it tells the room. `readyMs`: how long *ready* stays (the shared screen: a second). */
export function useReadySignal(connected: boolean, readyMs = READY_MS): { signal: ReadySignal; report: FilesState | null } {
  const files = useMapFiles();
  const [time, setTime] = useState<SignalTime>({ step: 0, end: 'shown' });
  const spent = useRef(0); const loading = files.phase === 'loading'; const since = files.phase === 'loading' ? files.since : 0;
  useEffect(() => { if (loading) { spent.current = 0; setTime({ step: 0, end: 'shown' }); } }, [loading, since]);
  // Only time with a connection counts.
  useEffect(() => {
    if (!loading || !connected) return;
    const from = Date.now(); const at = (ms: number, step: 1 | 2) => setTimeout(() => setTime(current => current.step >= step ? current : { ...current, step }), Math.max(0, ms - spent.current));
    const timers = [at(QUIET_MS, 1), at(SLOW_MS, 2)];
    return () => { timers.forEach(clearTimeout); spent.current += Date.now() - from; };
  }, [loading, since, connected]);
  const over = files.phase === 'ready' || files.phase === 'simple';
  useEffect(() => {
    if (!over) return;
    const stay = files.phase === 'ready' ? readyMs : SIMPLE_MS;
    const timers = [setTimeout(() => setTime(current => ({ ...current, end: 'fading' })), stay), setTimeout(() => setTime(current => ({ ...current, end: 'gone' })), stay + FADE_MS)];
    return () => timers.forEach(clearTimeout);
  }, [over, files.phase, readyMs]);
  return { signal: readySignal(files, time, connected), report: filesReport(files, time.step) };
}
