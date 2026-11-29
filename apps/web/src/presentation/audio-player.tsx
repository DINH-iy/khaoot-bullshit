import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { SceneSongClipSchema, type SceneSongClip } from '@party/contracts';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { audioClipRange, updateAudioClip } from '../room/audio-clip.js';
import { AudioWaveform } from '../room/audio-waveform.js';
import './audio-player.css';

const TEXTS = defineTexts('scene song clip', {
  open: 'Audio player', close: 'Close', playTrack: 'Play track', pauseTrack: 'Pause track', time: 'Track position', volume: 'Preview volume',
  title: 'Song clip', start: 'Song in (seconds)', end: 'Song out (seconds)', trackEnd: 'End of track',
  fadeIn: 'Fade in (seconds)', fadeOut: 'Fade out (seconds)', loop: 'Loop the clip',
  preview: 'Preview clip', previewEnd: 'Preview ending', stop: 'Stop preview', reset: 'Reset clip',
  invalid: 'Choose at least 0.1 seconds within the track. Fades can be up to 120 seconds each.',
  unavailable: 'This track could not be previewed.',
}, {
  nl: {
    open: 'Audiospeler', close: 'Sluiten', playTrack: 'Nummer afspelen', pauseTrack: 'Nummer pauzeren', time: 'Positie in nummer', volume: 'Voorbeeldvolume',
    title: 'Muziekfragment', start: 'Begin in nummer (seconden)', end: 'Einde in nummer (seconden)', trackEnd: 'Einde van het nummer',
    fadeIn: 'Infaden (seconden)', fadeOut: 'Uitfaden (seconden)', loop: 'Fragment herhalen',
    preview: 'Fragment beluisteren', previewEnd: 'Einde beluisteren', stop: 'Voorbeeld stoppen', reset: 'Fragment herstellen',
    invalid: 'Kies minimaal 0,1 seconde binnen het nummer. Fades duren maximaal 120 seconden per stuk.',
    unavailable: 'Dit nummer kon niet worden voorbeluisterd.',
  },
  de: {
    open: 'Audioplayer', close: 'Schließen', playTrack: 'Titel abspielen', pauseTrack: 'Titel pausieren', time: 'Position im Titel', volume: 'Vorschaulautstärke',
    title: 'Musikausschnitt', start: 'Einstieg im Titel (Sekunden)', end: 'Ausstieg im Titel (Sekunden)', trackEnd: 'Ende des Titels',
    fadeIn: 'Einblenden (Sekunden)', fadeOut: 'Ausblenden (Sekunden)', loop: 'Ausschnitt wiederholen',
    preview: 'Ausschnitt anhören', previewEnd: 'Ende anhören', stop: 'Vorschau stoppen', reset: 'Ausschnitt zurücksetzen',
    invalid: 'Wähle mindestens 0,1 Sekunden innerhalb des Titels. Ein- und Ausblenden dauern jeweils höchstens 120 Sekunden.',
    unavailable: 'Für diesen Titel war keine Vorschau verfügbar.',
  },
  ro: {
    open: 'Player audio', close: 'Închide', playTrack: 'Redă piesa', pauseTrack: 'Pauză', time: 'Poziția în piesă', volume: 'Volum pentru previzualizare',
    title: 'Fragment muzical', start: 'Început în melodie (secunde)', end: 'Final în melodie (secunde)', trackEnd: 'Sfârșitul melodiei',
    fadeIn: 'Creștere treptată (secunde)', fadeOut: 'Estompare (secunde)', loop: 'Repetă fragmentul',
    preview: 'Ascultă fragmentul', previewEnd: 'Ascultă finalul', stop: 'Oprește previzualizarea', reset: 'Resetează fragmentul',
    invalid: 'Alege cel puțin 0,1 secunde din melodie. Fiecare tranziție poate dura cel mult 120 de secunde.',
    unavailable: 'Această melodie nu a putut fi previzualizată.',
  },
});

function labelTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

type AudioPlayerProps = {
  url: string; trackName: string; clip?: SceneSongClip | undefined; level?: number;
  onChange?: (clip: SceneSongClip | undefined) => void; children?: ReactNode;
};

export function AudioDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const t = useTexts(TEXTS);
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const dismiss = () => { dialog.current?.close(); close(); };
  return <dialog className="audio-dialog" aria-labelledby={headingId}
    ref={dialog}
    onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); dismiss(); }}>
    <header className="audio-dialog-header"><h2 id={headingId}>{title}</h2>
      <button type="button" className="small-button" onClick={dismiss}>{t('close')}</button>
    </header>
    <div className="audio-dialog-body">{children}</div>
  </dialog>;
}

export function AudioDialogButton({ label, title, accessibleLabel, children }: { label?: string; title: string; accessibleLabel?: string; children: ReactNode }) {
  const t = useTexts(TEXTS);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="small-button audio-popup-trigger" aria-haspopup="dialog" aria-label={accessibleLabel}
      onClick={() => setOpen(true)}>{label ?? t('open')}</button>
    {open && <AudioDialog title={title} close={() => setOpen(false)}>{children}</AudioDialog>}
  </>;
}

export function AudioPlayerButton({ label, title, ...props }: AudioPlayerProps & { label?: string; title?: string }) {
  const t = useTexts(TEXTS);
  return <AudioDialogButton label={label ?? t('open')} title={title ?? props.trackName}
    accessibleLabel={`${label ?? t('open')} · ${props.trackName}`}><AudioPlayer key={props.url} {...props} /></AudioDialogButton>;
}

function AudioPlayer({ url, trackName, clip, level = 1, onChange, children }: AudioPlayerProps) {
  const t = useTexts(TEXTS);
  const player = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [previewVolume, setPreviewVolume] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<'invalid' | 'unavailable'>();
  const selected = clip ?? { start: 0 };
  const range = audioClipRange(selected, duration);
  const max = Math.min(duration, 86400);
  const stop = () => player.current?.pause();
  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, []);
  useEffect(() => {
    const audio = player.current;
    if (!audio || !playing) return;
    const timer = setInterval(() => {
      updateAudioClip(audio, selected, level * previewVolume, false);
      setPosition(audio.currentTime);
    }, 25);
    return () => clearInterval(timer);
  }, [clip, level, previewVolume, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (candidate: SceneSongClip) => {
    stop();
    const result = SceneSongClipSchema.safeParse(candidate);
    if (!result.success || (duration && ((candidate.end ?? 0) > max || Math.round((max - candidate.start) * 1000) < 100))) {
      setError('invalid');
      return false;
    }
    setError(undefined);
    setPosition(candidate.start);
    onChange?.(result.data);
    return true;
  };
  const number = (key: 'start' | 'end' | 'fadeIn' | 'fadeOut') => <label>
    {t(key)}
    <input type="number" inputMode="decimal" step="any" min={0} max={key === 'fadeIn' || key === 'fadeOut' ? 120 : max || undefined}
      key={`${key}:${selected[key]}`} defaultValue={selected[key] ?? (key === 'end' ? '' : 0)}
      placeholder={key === 'end' ? t('trackEnd') : undefined} onBlur={event => {
        const { value, valueAsNumber } = event.currentTarget;
        if (value === String(selected[key] ?? (key === 'end' ? '' : 0))) return;
        const next = { ...selected };
        if (key === 'end' && !value) delete next.end;
        else next[key] = valueAsNumber;
        if (!save(next)) event.currentTarget.value = String(selected[key] ?? (key === 'end' ? '' : 0));
      }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} />
  </label>;
  const preview = (at: number) => {
    const audio = player.current;
    if (!audio) return;
    if (playing) { stop(); return; }
    setError(undefined);
    audio.currentTime = at;
    updateAudioClip(audio, selected, level * previewVolume, false);
    setPosition(at);
    void audio.play().catch(() => setError('unavailable'));
  };

  return <div className="audio-player">
    <audio ref={player} src={url} preload="metadata" aria-hidden="true"
      onLoadedMetadata={event => { if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration); }}
      onPlay={() => setPlaying(true)} onSeeked={event => setPosition(event.currentTarget.currentTime)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setError('unavailable')} />
    {children && <p className="audio-track-name">{trackName}</p>}
    <AudioTimeline url={url} duration={duration} position={position} {...(clip ? { clip } : {})} onSeek={seconds => {
      setPosition(seconds);
      if (player.current) player.current.currentTime = seconds;
    }} />
    <div className="audio-player-transport">
      <button type="button" className="primary" disabled={range.end <= range.start} onClick={() => preview(
        position >= range.start && position < range.end ? position : range.start,
      )}>{t(playing ? 'pauseTrack' : 'playTrack')}</button>
      {onChange && <>
        <button type="button" className="small-button" disabled={playing || range.end <= range.start}
          onClick={() => preview(range.start)}>{t('preview')}</button>
        <button type="button" className="small-button" disabled={playing || range.end <= range.start}
          onClick={() => preview(Math.max(range.start, range.end - range.fadeOut - 2))}>{t('previewEnd')}</button>
      </>}
      <label className="audio-player-volume">{t('volume')}
        <input type="range" min={0} max={1} step={.01} value={previewVolume} onChange={event => {
          setPreviewVolume(event.currentTarget.valueAsNumber);
        }} />
      </label>
    </div>
    {onChange && <fieldset className="audio-clip-settings"><legend>{t('title')}</legend>
      <div className="audio-clip-times">{number('start')}{number('end')}{number('fadeIn')}{number('fadeOut')}</div>
      <div className="audio-clip-options">
        <label className="choice"><input type="checkbox" checked={clip?.loop ?? false}
          onChange={event => save({ ...selected, loop: event.currentTarget.checked })} />{t('loop')}</label>
        {clip && <button type="button" className="small-button" onClick={() => {
          stop(); setError(undefined); setPosition(0); onChange(undefined);
        }}>{t('reset')}</button>}
      </div>
    </fieldset>}
    {children}
    {error && <p className="error" role="alert">{t(error)}</p>}
  </div>;
}

export function AudioTimeline({ url, duration, position, clip, onSeek, onSeekCommit }: {
  url: string; duration: number; position: number; clip?: SceneSongClip; onSeek: (seconds: number) => void;
  onSeekCommit?: (seconds: number) => void;
}) {
  const t = useTexts(TEXTS);
  const percentage = (seconds: number) => `${duration ? 100 * seconds / duration : 0}%`;
  const range = clip && audioClipRange(clip, duration);
  const length = range ? Math.max(0.001, range.end - range.start) : 1;
  return <div className="audio-timeline">
    <div className="audio-timeline-track">
      <span className="audio-timeline-baseline" aria-hidden="true" />
      {duration > 0 && <AudioWaveform url={url} duration={duration} start={0} currentTime={position} bars />}
      {range && duration > 0 && <div className="audio-timeline-selection" aria-hidden="true"
        style={{ left: percentage(range.start), width: percentage(range.end - range.start) }}>
        <div className="audio-timeline-fades" style={{ clipPath: `polygon(0 100%, ${range.fadeIn / length * 100}% 0, ${100 - range.fadeOut / length * 100}% 0, 100% 100%)` }} />
      </div>}
      <span className="audio-timeline-playhead" style={{ left: percentage(Math.min(position, duration)) }} aria-hidden="true" />
      <input type="range" aria-label={t('time')} aria-valuetext={labelTime(position)} min={0} max={duration} step={.01} disabled={duration === 0}
        value={Math.min(position, duration)} onChange={event => onSeek(event.currentTarget.valueAsNumber)}
        onPointerUp={event => onSeekCommit?.(event.currentTarget.valueAsNumber)}
        onKeyUp={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) onSeekCommit?.(event.currentTarget.valueAsNumber); }} />
    </div>
    <div className="audio-timeline-ruler" aria-hidden="true">
      <span>0:00</span><strong>{labelTime(position)}</strong><span>{labelTime(duration)}</span>
    </div>
  </div>;
}

