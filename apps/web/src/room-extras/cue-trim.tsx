import { useState } from 'react';
import { sceneMediaUrl, type EventCueSettings } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { AudioWaveform } from '../room/audio-waveform.js';
import { SEQUENCE_TEXTS } from '../presentation/track-sequence.text.js';

type MediaCue = Extract<EventCueSettings[keyof EventCueSettings], { kind: 'media' }>;

export function CueTrim({ sound, limit, disabled, change }: {
  sound: MediaCue; limit: number; disabled?: boolean | undefined; change: (sound: MediaCue) => void;
}) {
  const t = useTexts(SEQUENCE_TEXTS);
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(0);
  const start = sound.start ?? 0;
  const length = Math.min(sound.length ?? limit, limit);
  const url = sceneMediaUrl(sound.id);
  const max = duration ? Math.max(0, duration - .1) : 86400;
  const setStart = (seconds: number) => change({ ...sound, start: Math.max(0, Math.min(Math.floor(max * 10) / 10, Math.round(seconds * 10) / 10)) });
  return <details className="cue-trim" onToggle={e => setOpen(e.currentTarget.open)}><summary>{t('trim')} · {sound.label}</summary>
    {open && <audio hidden preload="metadata" src={url} onLoadedMetadata={event => {
      if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
    }} />}
    {open && duration > 0 && <div className="cue-window">
      <AudioWaveform url={url} duration={duration} currentTime={0} start={0} />
      <span aria-hidden="true" style={{ left: `${start / duration * 100}%`, width: `${Math.min(length, duration - start) / duration * 100}%` }} />
      <input type="range" aria-label={t('playhead')} min={0} max={max} step={0.1} value={start}
        disabled={disabled} onChange={event => setStart(Number(event.target.value))} />
    </div>}
    <div className="cue-trim-fields">
      <label>{t('start')}<input type="number" min={0} max={max} step="0.1" disabled={disabled} defaultValue={start} key={start}
        onBlur={event => setStart(Number(event.target.value) || 0)} /></label>
      <label>{t('length')}<input type="number" min="0.1" max={limit} step="0.1" disabled={disabled} defaultValue={length} key={length}
        onBlur={event => {
          const next = Math.max(.1, Math.min(limit, Number(event.target.value) || limit));
          event.target.value = String(next);
          change({ ...sound, length: next });
        }} /></label>
    </div>
  </details>;
}
