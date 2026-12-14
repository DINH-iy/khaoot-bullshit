import { useEffect, useRef } from 'react';

/** One sound on the mixer's timeline for listening: from `at` (timeline seconds) it plays `start`–`end` of its file. */
export type PreviewItem = {
  key: string; url: string; at: number; start: number; end: number; loop?: boolean;
  /** The volume at a timeline second, 0–1 (track volume, mute and solo, volume points). */
  gain: (time: number, source: number) => number;
};

/**
 * Plays the mix in the mixer from the playhead (only on this device; the room hears the applied mix). Each item gets
 * its own audio element; a frame loop starts, stops and sets the volume of each as the playhead passes.
 */
export function useMixerPreview({ items, playing, from, total, onTime, onEnd }: {
  items: readonly PreviewItem[]; playing: boolean; from: number; total: number;
  onTime: (time: number) => void; onEnd: () => void;
}) {
  const latest = useRef({ items, onTime, onEnd, total });
  latest.current = { items, onTime, onEnd, total };
  useEffect(() => {
    if (!playing) return;
    const elements = new Map<string, HTMLAudioElement>();
    const begun = performance.now();
    let frame = 0;
    const tick = () => {
      const time = from + (performance.now() - begun) / 1000;
      const { items: list, total: length } = latest.current;
      if (time >= length) { latest.current.onEnd(); return; }
      for (const item of list) {
        const span = item.loop ? Infinity : item.end - item.start;
        const inside = time >= item.at && time < item.at + span;
        let element = elements.get(item.key);
        if (!inside) { if (element && !element.paused) element.pause(); continue; }
        if (!element) { element = new Audio(item.url); element.preload = 'auto'; elements.set(item.key, element); }
        const length = item.end - item.start;
        const source = item.start + (item.loop && Number.isFinite(length) && length > 0 ? (time - item.at) % length : time - item.at);
        if (element.paused) {
          if (Number.isFinite(source)) element.currentTime = source;
          void element.play().catch(() => undefined);
        } else if (item.loop && Number.isFinite(item.end) && element.currentTime >= item.end) element.currentTime = item.start;
        element.volume = Math.max(0, Math.min(1, item.gain(time, element.currentTime)));
      }
      latest.current.onTime(time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      for (const element of elements.values()) { element.pause(); element.removeAttribute('src'); element.load(); }
    };
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
}
