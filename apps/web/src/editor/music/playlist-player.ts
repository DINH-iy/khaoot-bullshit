import { useEffect, useRef, useState } from 'react';
import { sceneMediaUrl } from '@party/contracts';

/**
 * Music & sounds' preview (board MU_page): one song of the playlist at a time, on this device only. It knows which
 * song of the list plays, its time and length, and which files failed to load (▶ tries again).
 */
export function usePlaylistPlayer(ids: readonly string[]) {
  const audio = useRef<HTMLAudioElement>(undefined);
  const [index, setIndex] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => () => audio.current?.pause(), []);
  // A song taken off the list while it plays stops.
  const id = index === undefined ? undefined : ids[index];
  useEffect(() => { if (index !== undefined && id === undefined) { audio.current?.pause(); setIndex(undefined); setPlaying(false); } }, [index, id]);

  const start = (at: number) => {
    const next = ids[at];
    audio.current?.pause();
    if (!next) { setIndex(undefined); setPlaying(false); return; }
    const player = new Audio(sceneMediaUrl(next)); audio.current = player;
    setIndex(at); setPlaying(true); setTime(0); setLength(0);
    setFailed(all => { if (!all.has(next)) return all; const copy = new Set(all); copy.delete(next); return copy; });
    player.addEventListener('timeupdate', () => setTime(player.currentTime));
    player.addEventListener('loadedmetadata', () => { if (Number.isFinite(player.duration)) setLength(player.duration); });
    player.addEventListener('ended', () => { if (audio.current === player) setPlaying(false); });
    player.addEventListener('error', () => { if (audio.current !== player) return; setPlaying(false); setIndex(undefined); setFailed(all => new Set(all).add(next)); });
    void player.play().catch(() => { if (audio.current === player && player.error) setPlaying(false); });
  };
  /** A row's ▶: plays that song, or stops it when it is the one playing. */
  const toggle = (at: number) => { if (index === at && playing) { audio.current?.pause(); setPlaying(false); } else if (index === at && audio.current) { void audio.current.play(); setPlaying(true); } else start(at); };
  const pauseOrPlay = () => { if (index !== undefined) toggle(index); };
  const step = (by: -1 | 1) => { if (index !== undefined && ids.length) start((index + by + ids.length) % ids.length); };
  const seek = (seconds: number) => { if (audio.current) { audio.current.currentTime = seconds; setTime(seconds); } };
  return { index, id, playing, time, length, failed, toggle, pauseOrPlay, step, seek };
}
