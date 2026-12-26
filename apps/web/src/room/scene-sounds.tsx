import { useEffect, useRef } from 'react';
import type { PublicMusic } from '@party/contracts';
import { updateAudioClip } from './audio-clip.js';
import { whenShown } from '../room-extras/when-shown.js';

type SoundTracks = NonNullable<PublicMusic['scene']['sounds']>;

/**
 * The scene's own clock for the mixer (step 6.5): seconds since this screen saw the scene open, standing still while the
 * host has paused the music. Volume points and sound clips are placed on it.
 */
export function useSceneClock(stageId: string | undefined, paused: boolean) {
  const clock = useRef({ stageId, elapsed: 0, since: paused ? null as number | null : performance.now() });
  if (clock.current.stageId !== stageId) clock.current = { stageId, elapsed: 0, since: paused ? null : performance.now() };
  const state = clock.current;
  if (paused && state.since !== null) { state.elapsed += (performance.now() - state.since) / 1000; state.since = null; }
  else if (!paused && state.since === null) state.since = performance.now();
  const read = useRef<() => number>(() => 0);
  read.current = () => clock.current.elapsed + (clock.current.since === null ? 0 : (performance.now() - clock.current.since) / 1000);
  return read;
}

/** Plays each sound track's clips once, at their second of the scene, over the music. A muted track stays silent. */
export function SceneSounds({ tracks, volume, clock, paused, stageId }: {
  tracks: SoundTracks; volume: number; clock: { current: () => number }; paused: boolean; stageId: string | undefined;
}) {
  return <>{tracks.flatMap((track, t) => track.muted || track.volume === 0 ? [] : track.clips.map((clip, c) =>
    <SoundClip key={`${stageId ?? ''}:${t}:${c}:${clip.id}:${clip.at}`} url={clip.url} at={clip.at} clip={clip.clip}
      level={volume * track.volume / 100} clock={clock} paused={paused} />))}</>;
}

function SoundClip({ url, at, clip, level, clock, paused }: {
  url: string; at: number; clip: NonNullable<SoundTracks[number]['clips'][number]['clip']> | undefined;
  level: number; clock: { current: () => number }; paused: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const done = useRef(false);
  const levelRef = useRef(level);
  levelRef.current = Math.max(0, Math.min(1, level));
  useEffect(() => {
    const element = audio.current;
    if (!element || paused || done.current) { element?.pause(); return; }
    const begin = (due: number) => {
      if (done.current) return;
      // A screen that joins late starts the clip where it would be now, not from its start (the wait for the scene's screen is not late).
      const late = due - at;
      if (late > 0 && Number.isFinite(element.duration)) {
        const from = (clip?.start ?? 0) + late;
        if (from >= (clip?.end ?? element.duration)) { done.current = true; return; }
        if (element.currentTime < from) element.currentTime = from;
      } else if (clip && element.currentTime < clip.start) element.currentTime = clip.start;
      element.volume = clip ? 0 : levelRef.current;
      void element.play().catch(() => undefined);
    };
    const wait = Math.max(0, (at - clock.current()) * 1000);
    let cancel: (() => void) | undefined;
    const timer = setTimeout(() => { const due = clock.current(); cancel = whenShown(() => begin(due)); }, wait);
    const tick = clip ? setInterval(() => {
      if (element.paused) return;
      if (updateAudioClip(element, clip, levelRef.current, false)) done.current = true;
    }, 25) : undefined;
    return () => { clearTimeout(timer); cancel?.(); clearInterval(tick); element.pause(); };
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (audio.current && !clip) audio.current.volume = levelRef.current; }, [level, clip]);
  return <audio ref={audio} src={url} preload="auto" aria-hidden="true" onEnded={() => { done.current = true; }} />;
}
