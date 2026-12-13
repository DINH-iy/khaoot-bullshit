import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { sceneMediaUrl } from '@party/contracts';
import { audioClipGain } from './audio-clip.js';
import { sequenceLayout, type SequenceEntry } from './sequence-layout.js';

export type SequenceControl = { start: () => void; seek: (seconds: number) => void; skip: (by: number) => void; play: (index: number) => void };
type Source = Pick<SequenceEntry, 'id' | 'gapBefore' | 'clip'>;
type Props = {
  tracks: readonly Source[]; paused: boolean; level: () => number; repeat?: boolean; from?: number;
  ref?: Ref<SequenceControl>; onBlocked?: (blocked: boolean) => void; onEnd: () => void;
  onTime?: (seconds: number, index: number, media: HTMLAudioElement | undefined) => void;
};

/** One transport clock drives separate media elements, including two cuts of the same file. */
export function SequenceTransport(props: Props) {
  const media = useRef<(HTMLAudioElement | null)[]>([]);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [attempt, retry] = useState(0);
  const state = useRef({ time: props.from ?? 0, index: 0 });
  const options = useRef(props);
  options.current = props;
  const layout = sequenceLayout(props.tracks, durations);
  const jump = useRef<(at: number) => void>(() => {});
  useImperativeHandle(props.ref, () => ({
    start: () => retry(n => n+1),
    seek: seconds => { const entry = layout.entries[state.current.index]; if (entry) jump.current(entry.at + Math.min(seconds, entry.length)); },
    skip: by => { const i = (state.current.index + by + props.tracks.length) % props.tracks.length; jump.current(layout.entries[i]!.at); },
    play: index => { const entry = layout.entries[index]; if (entry) jump.current(entry.at); },
  }));
  const ready = props.tracks.every(track => durations[track.id] !== undefined);
  const key = JSON.stringify(props.tracks);
  useEffect(() => {
    let live = true;
    let origin = performance.now() - state.current.time * 1000;
    const started = new Set<number>();
    const stop = () => { for (const el of media.current) el?.pause(); started.clear(); };
    jump.current = at => { stop(); state.current.time = at; origin = performance.now() - at * 1000; };
    if (props.paused || !ready) return;
    if (!layout.total) { options.current.onEnd(); return; }
    let blocked = false;
    const tick = () => {
      if (!live || blocked) return;
      let time = (performance.now() - origin) / 1000;
      if (time >= layout.total) {
        stop();
        if (!options.current.repeat) { live = false; options.current.onEnd(); return; }
        time %= layout.total; origin = performance.now() - time * 1000;
      }
      state.current.time = time;
      let active: HTMLAudioElement | undefined;
      layout.entries.forEach((entry, i) => {
        const el = media.current[i];
        if (!el || !Number.isFinite(el.duration)) return;
        const local = time - entry.at;
        if (local < 0 || local >= entry.length) { if (started.delete(i)) el.pause(); return; }
        const source = entry.clip.start + local;
        el.volume = Math.min(1, Math.max(0, options.current.level() * audioClipGain(entry.clip, el.duration, source)));
        if (!started.has(i)) {
          started.add(i);
          el.currentTime = source;
          void el.play().catch(() => {
            if (!live || !started.has(i)) return;
            blocked = true; stop(); options.current.onBlocked?.(true);
          });
        } else if (!el.seeking && Math.abs(el.currentTime - source) > .3) el.currentTime = source;
        state.current.index = i; active = el;
      });
      options.current.onTime?.(time, state.current.index, active);
    };
    options.current.onBlocked?.(false);
    tick();
    const timer = setInterval(tick, 25);
    return () => { live = false; clearInterval(timer); stop(); };
  }, [key, ready, props.paused, attempt]);
  return <>{props.tracks.map((track, i) => <audio hidden key={i + track.id} ref={el => { media.current[i] = el; }}
    preload="metadata" src={sceneMediaUrl(track.id)} onLoadedMetadata={e => {
      const duration = e.currentTarget.duration;
      if (Number.isFinite(duration)) setDurations(old => ({ ...old, [track.id]: duration }));
    }} onError={() => setDurations(old => ({ ...old, [track.id]: 0 }))} />)}</>;
}
