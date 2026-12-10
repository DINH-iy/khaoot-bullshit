import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { MEDIA_STAGE_TEXTS } from './media-stage.text.js';
import { filePeaks } from './audio-waveform.js';
import { formatRemaining } from './stage-timer.js';

/** A clip this long or shorter is a sound (board MTv_audio); a longer one is a song (MTv_music). */
const SOUND_SECONDS = 10;

/** The clip's loudness in `count` bars between start and end (0–1), or a calm even row until the file is read. */
function useBars(url: string, count: number, duration: number, start: number, end: number) {
  const [peaks, setPeaks] = useState<number[] | null>(null);
  useEffect(() => { let live = true; void filePeaks(url).then(values => { if (live) setPeaks(values); }); return () => { live = false; }; }, [url]);
  if (!peaks || !duration) return Array.from({ length: count }, (_, index) => .35 + .25 * Math.abs(Math.sin(index * 1.7)));
  const first = start / duration * peaks.length; const span = Math.max(1, (end - start) / duration * peaks.length);
  return Array.from({ length: count }, (_, index) => {
    const from = Math.floor(first + span * index / count); const to = Math.max(from + 1, Math.floor(first + span * (index + 1) / count));
    return Math.max(.08, ...peaks.slice(from, to));
  });
}

/**
 * A song or sound on the shared screen while the room listens: nothing to press, only what plays and how far it is.
 * A song gets a mystery cover, bars and its time (board MTv_music); a short sound one wide waveform that fills as it
 * plays (MTv_audio).
 */
export function ScreenSong({ url, duration, start, end, elapsed }: { url: string; duration: number; start: number; end: number; elapsed: number }) {
  const m = useTexts(MEDIA_STAGE_TEXTS);
  const length = Math.max(0, end - start); const sound = length > 0 && length <= SOUND_SECONDS;
  const share = length ? Math.min(1, elapsed / length) : 0;
  const bars = useBars(url, sound ? 48 : 16, duration, start, end);
  const time = (seconds: number) => formatRemaining(seconds * 1000);
  if (sound) return <div className="screen-sound" aria-hidden="true">
    <div className="screen-sound-wave" style={{ '--played-share': share } as CSSProperties}>
      {bars.map((bar, index) => <i key={index} data-played={(index + .5) / bars.length <= share || undefined} style={{ height: `${Math.round(bar * 100)}%` }} />)}
      <span className="screen-sound-head" />
    </div>
    <p className="screen-sound-line"><b>{time(elapsed)} / {time(length)}</b><span>·</span>{m('answerOnPhone')}</p>
  </div>;
  return <div className="screen-music" aria-hidden="true">
    <span className="screen-music-cover"><Icon name="circle-help" size={96} /></span>
    <div className="screen-music-side">
      <div className="screen-music-bars">{bars.map((bar, index) => <i key={index} style={{ height: `${Math.round(bar * 100)}%` }} />)}</div>
      <p className="screen-music-time"><b>{time(elapsed)}</b><span className="screen-music-track"><span style={{ width: `${share * 100}%` }} /></span><span>{time(length)}</span></p>
      <p className="screen-music-hint">{m('answerWhilePlays')}</p>
    </div>
  </div>;
}
