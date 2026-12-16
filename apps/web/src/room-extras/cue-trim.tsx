import { useState } from 'react';
import { sceneMediaUrl, type EventCueSettings } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { AudioWaveform } from '../room/audio-waveform.js';

type MediaCue = Extract<EventCueSettings[keyof EventCueSettings], { kind: 'media' }>;

export function CueTrim({ sound, limit, disabled, change }: {
  sound: MediaCue; limit: number; disabled?: boolean | undefined; change: (sound: MediaCue) => void;
}) {
  const t = useTexts('music-timeline');
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(0);
  const start = sound.start ?? 0;
  const length = Math.min(sound.length ?? limit, limit);
  const url = sceneMediaUrl(sound.id);
  const max = duration ? Math.max(0, duration - .1) : 86400;
  const setStart = (seconds: number) => change({ ...sound, start: Math.max(0, Math.min(Math.floor(max * 10) / 10, Math.round(seconds * 10) / 10)) });
  const end = Math.min(duration || start + length, start + length);
  // The end sets the length: at least 0.1 s, at most the moment's limit.
  const setEnd = (seconds: number) => change({ ...sound, length: Math.max(.1, Math.min(limit, Math.round((seconds - start) * 10) / 10)) });
  return <details className="cue-trim" onToggle={e => setOpen(e.currentTarget.open)}><summary>{t('trim')} · {sound.label}</summary>
    {open && <audio hidden preload="metadata" src={url} onLoadedMetadata={event => {
      if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
    }} />}
    {/* The kept part between two grips (owner, 16 Dec 2026: the end could not be set). A drag moves the nearer grip;
        each grip is also a slider of its own for the keyboard. */}
    {open && duration > 0 && <div className="cue-window" onPointerDown={event => {
      if (disabled || (event.target as HTMLElement).tagName === 'INPUT') return;
      const box = event.currentTarget.getBoundingClientRect(); const at = (x: number) => Math.max(0, Math.min(duration, (x - box.left) / box.width * duration));
      const edge = Math.abs(at(event.clientX) - start) <= Math.abs(at(event.clientX) - end) ? 'start' : 'end';
      const move = (x: number) => edge === 'start' ? setStart(Math.min(at(x), end - .1)) : setEnd(at(x));
      move(event.clientX); event.currentTarget.setPointerCapture(event.pointerId);
      const target = event.currentTarget;
      const onMove = (next: PointerEvent) => move(next.clientX);
      const onUp = () => { target.removeEventListener('pointermove', onMove); target.removeEventListener('pointerup', onUp); target.removeEventListener('pointercancel', onUp); };
      target.addEventListener('pointermove', onMove); target.addEventListener('pointerup', onUp); target.addEventListener('pointercancel', onUp);
    }}>
      <AudioWaveform url={url} duration={duration} currentTime={0} start={0} />
      <span className="cue-kept" aria-hidden="true" style={{ left: `${start / duration * 100}%`, width: `${(end - start) / duration * 100}%` }} />
      <i className="cue-grip" aria-hidden="true" style={{ left: `${start / duration * 100}%` }} />
      <i className="cue-grip is-end" aria-hidden="true" style={{ left: `${end / duration * 100}%` }} />
      <input type="range" className="visually-hidden" aria-label={t('start')} min={0} max={max} step={0.1} value={start}
        disabled={disabled} onChange={event => setStart(Math.min(Number(event.target.value), end - .1))} />
      <input type="range" className="visually-hidden" aria-label={t('end')} min={0.1} max={duration} step={0.1} value={end}
        disabled={disabled} onChange={event => setEnd(Number(event.target.value))} />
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
