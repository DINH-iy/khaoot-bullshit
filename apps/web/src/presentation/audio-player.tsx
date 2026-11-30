import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SceneSongClipSchema, type SceneSongClip } from '@party/contracts';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { audioClipGain, audioClipRange, backgroundMixLevel, fadeProgress, loopSourceTime, updateAudioClip } from '../room/audio-clip.js';
import { AudioWaveform } from '../room/audio-waveform.js';
import { AudioClipHandles } from './audio-clip-handles.js';
import { FaIcon } from './icons.js';
import './audio-player.css';

const TEXTS = defineTexts('scene song clip', {
  open: 'Audio player', close: 'Close', playTrack: 'Play track', pauseTrack: 'Pause track', time: 'Track position', volume: 'Preview volume',
  title: 'Song clip', start: 'Song in (seconds)', end: 'Song out (seconds)', trackEnd: 'End of track',
  fadeIn: 'Fade in (seconds)', fadeOut: 'Fade out (seconds)', loop: 'Loop the clip',
  preview: 'Preview clip', previewEnd: 'Preview ending', stop: 'Stop preview', reset: 'Reset clip',
  invalid: 'Choose at least 0.1 seconds within the track. Fades can be up to 120 seconds each.',
  unavailable: 'This track could not be previewed.',
  drag: 'Drag the square handles to trim and the round handles to set the fades.',
  fadeInCurve: 'Fade-in curve', fadeOutCurve: 'Fade-out curve', linear: 'Linear', curveHint: 'Left starts faster. Right starts slower.',
  mixPreview: 'Preview mix', backdropTime: 'Playlist position at 0:00 (seconds)',
  previewMode: 'Preview mode', fromPlayhead: 'From playhead', overlay: 'Overlay tracks', timeline: 'Audio timeline', scrollTimeline: 'Scroll timeline',
}, {
  nl: {
    open: 'Audiospeler', close: 'Sluiten', playTrack: 'Nummer afspelen', pauseTrack: 'Nummer pauzeren', time: 'Positie in nummer', volume: 'Voorbeeldvolume',
    title: 'Muziekfragment', start: 'Begin in nummer (seconden)', end: 'Einde in nummer (seconden)', trackEnd: 'Einde van het nummer',
    fadeIn: 'Infaden (seconden)', fadeOut: 'Uitfaden (seconden)', loop: 'Fragment herhalen',
    preview: 'Fragment beluisteren', previewEnd: 'Einde beluisteren', stop: 'Voorbeeld stoppen', reset: 'Fragment herstellen',
    invalid: 'Kies minimaal 0,1 seconde binnen het nummer. Fades duren maximaal 120 seconden per stuk.',
    unavailable: 'Dit nummer kon niet worden voorbeluisterd.',
    drag: 'Sleep de vierkante handgrepen om te knippen en de ronde handgrepen voor de fades.',
    fadeInCurve: 'Fade-incurve', fadeOutCurve: 'Fade-outcurve', linear: 'Lineair', curveHint: 'Links begint sneller. Rechts begint langzamer.',
    mixPreview: 'Mix beluisteren', backdropTime: 'Positie in afspeellijstnummer op 0:00 (seconden)',
    previewMode: 'Voorbeeldmodus', fromPlayhead: 'Vanaf afspeelpositie', overlay: 'Tracks overlappen', timeline: 'Audiotijdlijn', scrollTimeline: 'Verschuif tijdlijn',
  },
  de: {
    open: 'Audioplayer', close: 'Schließen', playTrack: 'Titel abspielen', pauseTrack: 'Titel pausieren', time: 'Position im Titel', volume: 'Vorschaulautstärke',
    title: 'Musikausschnitt', start: 'Einstieg im Titel (Sekunden)', end: 'Ausstieg im Titel (Sekunden)', trackEnd: 'Ende des Titels',
    fadeIn: 'Einblenden (Sekunden)', fadeOut: 'Ausblenden (Sekunden)', loop: 'Ausschnitt wiederholen',
    preview: 'Ausschnitt anhören', previewEnd: 'Ende anhören', stop: 'Vorschau stoppen', reset: 'Ausschnitt zurücksetzen',
    invalid: 'Wähle mindestens 0,1 Sekunden innerhalb des Titels. Ein- und Ausblenden dauern jeweils höchstens 120 Sekunden.',
    unavailable: 'Für diesen Titel war keine Vorschau verfügbar.',
    drag: 'Ziehe die eckigen Griffe zum Zuschneiden und die runden Griffe für die Überblendungen.',
    fadeInCurve: 'Einblendkurve', fadeOutCurve: 'Ausblendkurve', linear: 'Linear', curveHint: 'Links beginnt schneller. Rechts beginnt langsamer.',
    mixPreview: 'Mix anhören', backdropTime: 'Playlist-Position bei 0:00 (Sekunden)',
    previewMode: 'Vorschaumodus', fromPlayhead: 'Ab Abspielposition', overlay: 'Spuren überlagern', timeline: 'Audio-Zeitleiste', scrollTimeline: 'Zeitleiste scrollen',
  },
  ro: {
    open: 'Player audio', close: 'Închide', playTrack: 'Redă piesa', pauseTrack: 'Pauză', time: 'Poziția în piesă', volume: 'Volum pentru previzualizare',
    title: 'Fragment muzical', start: 'Început în melodie (secunde)', end: 'Final în melodie (secunde)', trackEnd: 'Sfârșitul melodiei',
    fadeIn: 'Creștere treptată (secunde)', fadeOut: 'Estompare (secunde)', loop: 'Repetă fragmentul',
    preview: 'Ascultă fragmentul', previewEnd: 'Ascultă finalul', stop: 'Oprește previzualizarea', reset: 'Resetează fragmentul',
    invalid: 'Alege cel puțin 0,1 secunde din melodie. Fiecare tranziție poate dura cel mult 120 de secunde.',
    unavailable: 'Această melodie nu a putut fi previzualizată.',
    drag: 'Trage de mânerele pătrate pentru decupare și de cele rotunde pentru tranziții.',
    fadeInCurve: 'Curba de intrare', fadeOutCurve: 'Curba de ieșire', linear: 'Liniară', curveHint: 'În stânga începe mai repede. În dreapta începe mai lent.',
    mixPreview: 'Ascultă mixul', backdropTime: 'Poziția piesei de fundal la 0:00 (secunde)',
    previewMode: 'Mod de previzualizare', fromPlayhead: 'De la poziția curentă', overlay: 'Suprapune pistele', timeline: 'Cronologie audio', scrollTimeline: 'Derulează cronologia',
  },
});

function labelTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

type AudioPlayerProps = {
  url: string; trackName: string; clip?: SceneSongClip | undefined; level?: number;
  onChange?: (clip: SceneSongClip | undefined) => void; children?: ReactNode; showTrackName?: boolean;
  backing?: { url: string; name: string; clip: SceneSongClip | undefined; level: number; crossfade: boolean; settings: ReactNode } | undefined;
};
type PreviewMode = 'fromPlayhead' | 'preview' | 'previewEnd' | 'mixPreview';
type WaveformLayer = { url: string; duration: number; start?: number; end?: number; cue?: number; repeat?: boolean | undefined };

export function AudioDialog({ title, close, children, wide = false }: { wide?: boolean; title: string; close: () => void; children: ReactNode }) {
  const t = useTexts(TEXTS);
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const dismiss = () => { dialog.current?.close(); close(); };
  return <dialog className={wide ? "audio-dialog audio-dialog-wide" : "audio-dialog"} aria-labelledby={headingId}
    ref={dialog}
    onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); dismiss(); }}>
    <header className="audio-dialog-header"><h2 id={headingId}>{title}</h2>
      <button type="button" className="small-button" onClick={dismiss}>{t('close')}</button>
    </header>
    <div className="audio-dialog-body">{children}</div>
  </dialog>;
}

export function AudioDialogButton({ label, title, accessibleLabel, children, wide = false }: { wide?: boolean; label?: string; title: string; accessibleLabel?: string; children: ReactNode }) {
  const t = useTexts(TEXTS);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="small-button audio-popup-trigger" aria-haspopup="dialog" aria-label={accessibleLabel}
      onClick={() => setOpen(true)}>{label ?? t('open')}</button>
    {open && <AudioDialog wide={wide} title={title} close={() => setOpen(false)}>{children}</AudioDialog>}
  </>;
}

export function AudioPlayerButton({ label, title, ...props }: AudioPlayerProps & { label?: string; title?: string }) {
  const t = useTexts(TEXTS);
  return <AudioDialogButton wide={Boolean(props.onChange)} label={label ?? t('open')} title={title ?? props.trackName}
    accessibleLabel={`${label ?? t('open')} · ${props.trackName}`}><AudioPlayer key={props.url} {...props} /></AudioDialogButton>;
}

export function AudioPlayer({ url, trackName, clip, level = 1, onChange, children, showTrackName = Boolean(children), backing }: AudioPlayerProps) {
  const t = useTexts(TEXTS);
  const player = useRef<HTMLAudioElement>(null);
  const playlistPlayer = useRef<HTMLAudioElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const loopPreview = useRef(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [previewVolume, setPreviewVolume] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<'invalid' | 'unavailable'>();
  const [draft, setDraft] = useState<SceneSongClip>();
  const [playlistDuration, setPlaylistDuration] = useState(0);
  const [playlistCue, setPlaylistCue] = useState(0);
  const [previewingMix, setPreviewingMix] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [scrollPosition, setScrollPosition] = useState(0);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(backing ? 'mixPreview' : onChange ? 'preview' : 'fromPlayhead');
  const [playingCue, setPlayingCue] = useState(0);
  const lastSceneTime = useRef(0);
  const selected = clip ?? { start: 0 };
  const range = audioClipRange(selected, duration);
  const visibleClip = draft ?? selected;
  const playlistRange = audioClipRange(backing?.clip ?? { start: 0 }, playlistDuration);
  const playlistSpan = Math.max(0, playlistRange.end - playlistRange.start);
  const extent = backing ? Math.max(duration, playlistSpan) : duration;
  const windowSeconds = backing ? Math.min(extent, Math.max(8, extent / 100, Math.min(duration, playlistSpan))) : extent;
  const resolution = extent && windowSeconds ? extent / windowSeconds : 1;
  const playlistLoop = backing?.clip?.loop ?? false;
  const backgroundTime = (cue: number, time: number) => playlistLoop
    ? loopSourceTime(cue + time, playlistRange.start, playlistRange.end)
    : Math.min(cue + time, playlistRange.end);
  const tracks = backing ? [{
    name: backing.name, url: backing.url, duration: playlistDuration, start: playlistRange.start, end: playlistRange.end,
    cue: previewingMix ? playingCue : playlistCue, repeat: playlistLoop,
  }] : [];
  const max = Math.min(duration, 86400);
  const stop = () => { player.current?.pause(); playlistPlayer.current?.pause(); };
  useEffect(() => {
    const audio = player.current;
    const background = playlistPlayer.current;
    return () => { audio?.pause(); background?.pause(); };
  }, []);
  const syncBacking = (background: HTMLAudioElement, time: number) => {
    if (!backing) return;
    const gain = backing.crossfade ? backgroundMixLevel(backing.level, audioClipGain(selected, duration, time)) : backing.level;
    updateAudioClip(background, backing.clip ?? { start: 0 }, gain * previewVolume, playlistLoop);
  };
  const syncBackdrop = useRef(syncBacking);
  syncBackdrop.current = syncBacking;
  useEffect(() => {
    const audio = player.current;
    if (!audio || !playing) return;
    const timer = setInterval(() => {
      updateAudioClip(audio, selected, level * previewVolume, loopPreview.current);
      setPosition(audio.currentTime);
      const background = playlistPlayer.current;
      if (previewingMix && background && !background.paused) {
        syncBackdrop.current(background, audio.currentTime);
        if (audio.currentTime < lastSceneTime.current) {
          const cue = background.currentTime - audio.currentTime;
          setPlayingCue(playlistLoop ? loopSourceTime(cue, playlistRange.start, playlistRange.end) : cue);
        }
      }
      lastSceneTime.current = audio.currentTime;
    }, 25);
    return () => clearInterval(timer);
  }, [clip, level, previewVolume, playing, previewingMix, playlistLoop, playlistRange.start, playlistRange.end]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const preview = (at: number, loop = selected.loop ?? false, mix = false) => {
    const audio = player.current;
    if (!audio) return;
    if (playing) { stop(); return; }
    loopPreview.current = loop;
    setPreviewingMix(mix);
    setError(undefined);
    audio.currentTime = at;
    lastSceneTime.current = at;
    updateAudioClip(audio, selected, level * previewVolume, loop);
    setPosition(at);
    void audio.play().catch(() => { stop(); setError('unavailable'); });
    const background = playlistPlayer.current;
    if (mix && background && backing) {
      setPlayingCue(playlistCue);
      background.currentTime = backgroundTime(playlistCue, at);
      if (background.currentTime >= playlistRange.end) return;
      syncBackdrop.current(background, at);
      void background.play().catch(() => { stop(); setError('unavailable'); });
    }
  };
  const playSelection = () => {
    if (previewMode === 'previewEnd') preview(Math.max(range.start, range.end - range.fadeOut - 2), false, Boolean(playlistDuration));
    else if (previewMode === 'mixPreview') preview(range.start, selected.loop ?? false, true);
    else if (previewMode === 'preview') preview(range.start);
    else preview(position >= range.start && position < range.end ? position : range.start);
  };

  return <div className="audio-player">
    <audio ref={player} className="audio-preview-source" src={url} preload="metadata" aria-hidden="true"
      onLoadedMetadata={event => { if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration); }}
      onPlay={() => setPlaying(true)} onSeeked={event => setPosition(event.currentTarget.currentTime)}
      onPause={event => {
        setPlaying(false);
        if (!event.currentTarget.ended || !loopPreview.current) { playlistPlayer.current?.pause(); setPreviewingMix(false); }
      }}
      onEnded={event => {
        if (!loopPreview.current) { setPlaying(false); return; }
        const audio = event.currentTarget;
        audio.currentTime = range.start;
        updateAudioClip(audio, selected, level * previewVolume, true);
        void audio.play().catch(() => setError('unavailable'));
      }} onError={() => setError('unavailable')} />
    {backing && <audio ref={playlistPlayer} className="audio-preview-backing" src={backing.url} preload="metadata" aria-hidden="true"
        onLoadedMetadata={event => {
          const duration = event.currentTarget.duration;
          if (!Number.isFinite(duration)) return;
          setPlaylistDuration(duration);
          const start = audioClipRange(backing.clip ?? { start: 0 }, duration).start;
          setPlaylistCue(start);
        }}
        onEnded={event => {
          if (!playlistLoop || !previewingMix || !player.current || player.current.paused) return;
          const audio = event.currentTarget;
          syncBackdrop.current(audio, player.current.currentTime);
          void audio.play().catch(() => setError('unavailable'));
        }} onError={() => setError('unavailable')} />}
    {backing && <div className="audio-waveform-toolbar">
      <div className="audio-waveform-legend">
        <span data-layer={0}>{trackName}</span>
        {tracks.map((track, index) => <span key={track.url} data-layer={index + 1}>{track.name}</span>)}
      </div>
      <button type="button" className="small-button audio-overlay-toggle" aria-pressed={overlay}
        onClick={() => setOverlay(value => !value)}>{t('overlay')}</button>
    </div>}
    <div ref={timeline} className="audio-waveform-scroll" {...(resolution > 1 ? { tabIndex: 0, role: 'region', 'aria-label': t('timeline') } : {})}
      onScroll={event => {
        const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget;
        setScrollPosition(Math.min(1000, Math.round(1000 * Math.max(0, scrollLeft) / Math.max(1, scrollWidth - clientWidth))));
      }}>
      <div className={backing ? 'audio-mix-waveforms' : 'audio-source-waveform'} style={{ width: `${resolution * 100}%` }}>
        {!backing && showTrackName && <p className="audio-track-name">{trackName}</p>}
        <AudioTimeline url={url} duration={extent} clipDuration={duration} position={position} {...(onChange ? { clip: visibleClip } : clip ? { clip } : {})}
          layers={overlay ? tracks : undefined} colorLayers={Boolean(backing)} resolution={resolution}
          hideRuler={Boolean(backing) && !overlay} rulerWindow={backing ? windowSeconds : undefined} onSeek={seconds => {
            const time = Math.min(seconds, duration);
            setPosition(time);
            if (player.current) player.current.currentTime = time;
            if (previewingMix && playlistPlayer.current) {
              playlistPlayer.current.currentTime = backgroundTime(playingCue, time);
            }
          }} controls={onChange && <AudioClipHandles clip={visibleClip} duration={max} extent={extent}
            labels={{ start: t('start'), end: t('end'), fadeIn: t('fadeIn'), fadeOut: t('fadeOut') }}
            onDraft={setDraft} onCommit={save} />} />
        {!overlay && tracks.map((track, index) => <div className="audio-mix-backing" key={track.url}>
          <AudioTimeline url={track.url} duration={extent} clipDuration={duration} position={position} clip={visibleClip}
            resolution={resolution} rulerWindow={windowSeconds} hideRuler={index < tracks.length - 1} aligned={track}
            {...(backing?.crossfade && { backgroundLevel: backing.level })} layer={index + 1} />
        </div>)}
      </div>
    </div>
    {resolution > 1 && <input type="range" className="audio-timeline-scrollbar" min={0} max={1000} step={1} value={scrollPosition}
      aria-label={t('scrollTimeline')} aria-valuetext={labelTime(scrollPosition / 1000 * (extent - windowSeconds))}
      style={{ '--timeline-thumb': `${100 / resolution}%` } as CSSProperties}
      onChange={event => {
        const next = event.currentTarget.valueAsNumber;
        if (timeline.current) timeline.current.scrollLeft = next / 1000 * (timeline.current.scrollWidth - timeline.current.clientWidth);
        setScrollPosition(next);
      }} />}
    {onChange && duration >= .1 && <p className="audio-clip-hint">{t('drag')}</p>}
    <div className="audio-player-transport audio-preview-bar">
      <button type="button" className="primary" aria-label={t(playing ? 'pauseTrack' : 'playTrack')} title={t(playing ? 'pauseTrack' : 'playTrack')}
        disabled={!playing && (range.end <= range.start || (previewMode === 'mixPreview' && !playlistDuration))}
        onClick={playing ? stop : playSelection}><FaIcon name={playing ? 'pause' : 'play'} /></button>
      {onChange && <select aria-label={t('previewMode')} value={previewMode} disabled={playing}
        onChange={event => setPreviewMode(event.currentTarget.value as PreviewMode)}>
        {backing && <option value="mixPreview" disabled={!playlistDuration}>{t('mixPreview')}</option>}
        <option value="preview">{t('preview')}</option>
        <option value="previewEnd">{t('previewEnd')}</option>
        <option value="fromPlayhead">{t('fromPlayhead')}</option>
      </select>}
      <span className="audio-preview-time">{labelTime(position)}</span>
      <label className="audio-player-volume"><span>{t('volume')}</span>
        <input type="range" min={0} max={1} step={.01} value={previewVolume} onChange={event => {
          setPreviewVolume(event.currentTarget.valueAsNumber);
        }} />
      </label>
    </div>
    {backing && <div className="audio-mix-backing-settings">
      {backing.settings}
      <label>{t('backdropTime')}<input type="number" min={playlistRange.start} max={playlistRange.end} step="any"
        key={playlistCue} defaultValue={playlistCue} disabled={!playlistDuration || playing} onBlur={event => {
          const time = event.currentTarget.valueAsNumber;
          if (!Number.isFinite(time) || time < playlistRange.start || time >= playlistRange.end) event.currentTarget.value = String(playlistCue);
          else setPlaylistCue(time);
        }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} /></label>
    </div>}
    {onChange && <fieldset className="audio-clip-settings"><legend>{t('title')}</legend>
      <div className="audio-clip-times">{number('start')}{number('end')}{number('fadeIn')}{number('fadeOut')}</div>
      <div className="audio-curve-fields">{(['fadeInCurve', 'fadeOutCurve'] as const).map(key => <label key={key}>
        <span>{t(key)} <strong aria-hidden="true">{selected[key] || t('linear')}</strong></span>
        <input type="range" min={-100} max={100} step={1} value={selected[key] ?? 0}
          onChange={event => save({ ...selected, [key]: event.currentTarget.valueAsNumber })} />
      </label>)}</div>
      <p className="audio-clip-hint">{t('curveHint')}</p>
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

export function fadeEnvelope(clip: SceneSongClip, range: ReturnType<typeof audioClipRange>, background?: number) {
  const length = Math.max(.001, range.end - range.start);
  const points = (start: number, width: number, curve: number | undefined, outgoing: boolean) =>
    Array.from({ length: 17 }, (_, index) => {
      const progress = index / 16;
      const gain = fadeProgress(progress, curve);
      const sceneGain = outgoing ? 1 - gain : gain;
      const volume = background === undefined ? sceneGain : backgroundMixLevel(background, sceneGain);
      return `${(start + width * progress) / length * 100},${(1 - volume) * 100}`;
    }).join(' ');
  return `${points(0, range.fadeIn, clip.fadeInCurve, false)} ${points(length - range.fadeOut, range.fadeOut, clip.fadeOutCurve, true)}`;
}

export function AudioTimeline({
  url, duration, clipDuration = duration, position, clip, onSeek, onSeekCommit, controls, hideRuler,
  aligned, layers = [], resolution = 1, rulerWindow, layer, colorLayers = false, backgroundLevel,
}: {
  url: string; duration: number; position: number; clip?: SceneSongClip; onSeek?: (seconds: number) => void;
  onSeekCommit?: (seconds: number) => void; controls?: ReactNode; hideRuler?: boolean;
  aligned?: WaveformLayer; layers?: readonly WaveformLayer[] | undefined; clipDuration?: number;
  resolution?: number; rulerWindow?: number | undefined; layer?: number; colorLayers?: boolean; backgroundLevel?: number;
}) {
  const t = useTexts(TEXTS);
  const percentage = (seconds: number) => `${duration ? 100 * seconds / duration : 0}%`;
  const range = clip && audioClipRange(clip, clipDuration);
  const envelope = clip && range && (range.fadeIn > 0 || range.fadeOut > 0) && (!aligned || backgroundLevel !== undefined)
    ? fadeEnvelope(clip, range, backgroundLevel) : undefined;
  const base: WaveformLayer = aligned ?? { url, duration: clipDuration };
  const waveforms = [base, ...layers];
  return <div className="audio-timeline">
    <div className="audio-timeline-track">
      <span className="audio-timeline-baseline" aria-hidden="true" />
      {duration > 0 && waveforms.map((track, index) => <AudioWaveform key={`${index}-${track.url}`}
        url={track.url} duration={track.duration} start={track.start ?? 0} end={track.end} currentTime={position} bars
        layer={layer ?? (colorLayers ? index : undefined)}
        window={track.cue !== undefined || track.duration !== duration ? { duration, cue: track.cue ?? 0, repeat: track.repeat, resolution } : undefined} />)}
      {range && duration > 0 && <div className="audio-timeline-selection" aria-hidden="true"
        style={{ left: percentage(range.start), width: percentage(range.end - range.start) }}>
        {envelope && <svg className="audio-timeline-fades" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points={`0,100 ${envelope} 100,100`} />
          <polyline points={envelope} vectorEffect="non-scaling-stroke" />
        </svg>}
      </div>}
      <span className="audio-timeline-playhead" style={{ left: percentage(Math.min(position, duration)) }} aria-hidden="true" />
      {onSeek && <input type="range" aria-label={t('time')} aria-valuetext={labelTime(position)} min={0} max={duration} step={.01} disabled={duration === 0}
        value={Math.min(position, duration)} onChange={event => onSeek(event.currentTarget.valueAsNumber)}
        onPointerUp={event => onSeekCommit?.(event.currentTarget.valueAsNumber)}
        onKeyUp={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) onSeekCommit?.(event.currentTarget.valueAsNumber); }} />}
      {controls}
    </div>
    {!hideRuler && (rulerWindow ? <SharedRuler duration={duration} window={rulerWindow} /> : <div className="audio-timeline-ruler" aria-hidden="true">
      <span>0:00</span><strong>{labelTime(position)}</strong><span>{labelTime(duration)}</span>
    </div>)}
  </div>;
}

function SharedRuler({ duration, window }: { duration: number; window: number }) {
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 28800]
    .find(value => value >= window / 5) ?? 28800;
  const count = Math.max(0, Math.floor((duration - step * .65) / step));
  return <div className="audio-timeline-ruler shared" aria-hidden="true">
    <span>0:00</span>
    {Array.from({ length: count }, (_, index) => {
      const time = step * (index + 1);
      return <span key={time} style={{ left: `${time / duration * 100}%` }}>{labelTime(time)}</span>;
    })}
    <span>{labelTime(duration)}</span>
  </div>;
}

