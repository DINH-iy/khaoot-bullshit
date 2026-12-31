import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { AUDIO_QUALITIES, MAX_AUDIO_CLIP_SECONDS, TrimAudioSchema, sceneMediaUrl, type AudioQuality, type LibraryItem } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { AudioWaveform } from '../../../room/audio-waveform.js';
import { Dialog } from '../../../ui/dialog.js';
import { Icon } from '../../controls/icons.js';

const STEP = .1;
const round = (seconds: number) => Math.round(seconds * 10) / 10;
const shown = (seconds: number) => String(round(seconds));
/** 0:48.6 */
const clock = (seconds: number) => { const tenths = Math.round(seconds * 10); const whole = Math.floor(tenths / 10);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${tenths % 10}`; };
const minutes = (seconds: number) => { const whole = Math.round(seconds); return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`; };

export interface TrimRequest { start: number; end: number; name: string; fadeIn?: number; fadeOut?: number; quality?: AudioQuality }

/**
 * Trim a song (boards SceneMediaTrim, SceneMediaSave): the whole song with the part you keep between two purple edges,
 * that part zoomed in with round handles for the fades, a playhead, and the four numbers with steppers. *Save as new
 * song…* (in the library's foot) asks for a name and a sound quality; the original song stays in the library.
 */
export function AudioTrim({ item, busy, foot, useLabel, spaceLeft, save }: {
  item: LibraryItem; busy: boolean; foot: HTMLElement | null;
  /** What is left of the library's storage, already written out (“1.7 GB”), for the save dialog's foot. */
  spaceLeft?: string | undefined;
  /** “Use it in this question”: offered when the library was opened to choose a song for something. */
  useLabel?: string | undefined;
  save: (request: TrimRequest, use: boolean) => void;
}) {
  const t = useTexts('audio-edit');
  const url = sceneMediaUrl(item.id);
  const player = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0); const [end, setEnd] = useState(0);
  const [fadeIn, setFadeIn] = useState(0); const [fadeOut, setFadeOut] = useState(0);
  const [position, setPosition] = useState(0); const [playing, setPlaying] = useState(false); const [loop, setLoop] = useState(false);
  const [failed, setFailed] = useState(false); const [asking, setAsking] = useState(false);
  const length = Math.max(0, end - start);
  const clamp = (next: { start?: number; end?: number }) => {
    const s = round(Math.max(0, Math.min(next.start ?? start, (next.end ?? end) - STEP)));
    const e = round(Math.min(duration, Math.max(next.end ?? end, s + STEP), s + MAX_AUDIO_CLIP_SECONDS));
    setStart(s); setEnd(e);
    const room = e - s; setFadeIn(value => Math.min(value, room)); setFadeOut(value => Math.min(value, room - Math.min(fadeIn, room)));
  };
  const setFade = (which: 'in' | 'out', value: number) => {
    const other = which === 'in' ? fadeOut : fadeIn; const next = round(Math.max(0, Math.min(value, length - other, 30)));
    (which === 'in' ? setFadeIn : setFadeOut)(next);
  };
  const stop = () => { player.current?.pause(); setPlaying(false); };
  const play = () => {
    const audio = player.current; if (!audio) return;
    if (playing) { stop(); return; }
    setFailed(false); audio.currentTime = position >= start && position < end - .05 ? position : start;
    setPlaying(true); void audio.play().catch(() => { setFailed(true); setPlaying(false); });
  };
  // While the clip plays, the fades are heard as they will be saved.
  useEffect(() => {
    const audio = player.current; if (!audio || !playing) return;
    let frame = 0;
    const tick = () => {
      const time = audio.currentTime; setPosition(time);
      const into = time - start; const left = end - time;
      audio.volume = Math.max(0, Math.min(1, fadeIn > 0 && into < fadeIn ? into / fadeIn : 1, fadeOut > 0 && left < fadeOut ? left / fadeOut : 1));
      if (time >= end) { if (loop) audio.currentTime = start; else { stop(); audio.volume = 1; setPosition(end); return; } }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, start, end, fadeIn, fadeOut, loop]);
  useEffect(() => () => player.current?.pause(), []);
  const onSpace = (event: KeyboardEvent) => {
    if (event.key !== ' ' || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || (event.target as HTMLElement).closest('button')) return;
    event.preventDefault(); play();
  };
  const request: TrimRequest = { start, end, name: '', ...(fadeIn > 0 ? { fadeIn } : {}), ...(fadeOut > 0 ? { fadeOut } : {}) };
  const valid = duration > 0 && TrimAudioSchema.safeParse({ ...request, name: 'clip' }).success;
  const pct = (seconds: number, from = 0, span = duration) => `${span ? Math.max(0, Math.min(100, (seconds - from) / span * 100)) : 0}%`;
  const ticks = duration ? Array.from({ length: 8 }, (_, index) => index * Math.max(1, Math.ceil(duration / 8 / 30)) * 30).filter(at => at < duration) : [];
  return <div className="trim" onKeyDown={onSpace}>
    <audio ref={player} hidden src={url} preload="auto" aria-hidden="true" onError={() => setFailed(true)} onPause={() => setPlaying(false)}
      onLoadedMetadata={event => { const seconds = Math.floor(event.currentTarget.duration * 10) / 10;
        if (Number.isFinite(seconds) && seconds > 0) { setDuration(seconds); setEnd(Math.min(seconds, MAX_AUDIO_CLIP_SECONDS)); } }} />
    <div className="trim-head"><h3>{t('trimNamed', { name: item.name })}</h3><span>{t('wholeSong', { time: minutes(duration) })}</span></div>

    <p className="trim-label">{t('wholeLabel')}</p>
    <div className="trim-whole">
      {duration > 0 && <AudioWaveform url={url} duration={duration} start={0} currentTime={position} />}
      <span className="trim-keep" style={{ left: pct(start), right: `calc(100% - ${pct(end)})` }} aria-hidden="true" />
      <Edge label={t('edgeStart', { time: clock(start) })} at={pct(start)} value={start} disabled={!duration} onMove={seconds => clamp({ start: seconds })} span={duration} />
      <Edge label={t('edgeEnd', { time: clock(end) })} at={pct(end)} value={end} disabled={!duration} onMove={seconds => clamp({ end: seconds })} span={duration} last />
    </div>
    <div className="trim-ticks" aria-hidden="true">{ticks.map(at => <span key={at} style={{ left: pct(at) }}>{minutes(at)}</span>)}</div>

    <div className="trim-zoom-head"><p className="trim-label">{t('zoomLabel')}</p>
      <button type="button" className="trim-play" disabled={!valid} onClick={play}><Icon name={playing ? 'pause' : 'play'} size={13} />{t(playing ? 'pauseClip' : 'playClip')}<kbd>Space</kbd></button>
      <button type="button" className="trim-loop" role="switch" aria-checked={loop} onClick={() => setLoop(!loop)}><Icon name="refresh-cw" size={14} />{t('loop')}</button>
    </div>
    <div className="trim-zoom">
      {length > 0 && <AudioWaveform url={url} duration={duration} start={start} end={end} currentTime={position} />}
      {length > 0 && <svg className="trim-envelope" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={`0,50 ${fadeIn / length * 100},8 ${100 - fadeOut / length * 100},8 100,50`} vectorEffect="non-scaling-stroke" /></svg>}
      <FadeHandle label={t('fadeInHandle', { seconds: shown(fadeIn) })} at={length ? fadeIn / length * 100 : 0} span={length} value={fadeIn} onMove={value => setFade('in', value)} />
      <FadeHandle label={t('fadeOutHandle', { seconds: shown(fadeOut) })} at={length ? 100 - fadeOut / length * 100 : 100} span={length} value={fadeOut} onMove={value => setFade('out', value)} reverse />
      {position >= start && position <= end && length > 0 && <><span className="trim-playhead" style={{ left: pct(position, start, length) }} aria-hidden="true" />
        <span className="trim-playhead-time" style={{ left: pct(position, start, length) }}>{clock(position)}</span></>}
      <span className="trim-zoom-from">{clock(start)}</span><span className="trim-zoom-to">{clock(end)}</span>
    </div>

    <div className="trim-fields">
      <p><strong>{t('clip')}</strong><span>{t('longClip', { seconds: shown(length) })}</span><span className="trim-gap" /><span>{t('playheadAt', { time: clock(position) })}</span></p>
      <div className="trim-grid">
        <Stepper label={t('startShort')} name={t('start')} value={start} onChange={value => clamp({ start: value })} snap={() => clamp({ start: position })} snapLabel={t('snap')} />
        <Stepper label={t('endShort')} name={t('end')} value={end} onChange={value => clamp({ end: value })} snap={() => clamp({ end: position })} snapLabel={t('snap')} />
        <Stepper label={t('fadeIn')} name={t('fadeInSeconds')} value={fadeIn} onChange={value => setFade('in', value)} icon="in" />
        <Stepper label={t('fadeOut')} name={t('fadeOutSeconds')} value={fadeOut} onChange={value => setFade('out', value)} icon="out" />
      </div>
    </div>
    <p className="trim-hint">{t('trimKeys')}</p>
    {failed && <p role="alert" className="error">{t('trimFailed')}</p>}
    {foot && createPortal(<button type="button" className="media-foot-save" disabled={!valid || busy} aria-haspopup="dialog" onClick={() => { stop(); setAsking(true); }}>{t('saveNew')}</button>, foot)}
    {asking && <SaveSong item={item} request={request} busy={busy} useLabel={useLabel} spaceLeft={spaceLeft} onPlay={play} playing={playing}
      onCancel={() => setAsking(false)} onSave={(named, use) => { setAsking(false); save(named, use); }} />}
  </div>;
}

/** A purple edge of the part kept: drag it, or use the arrow keys (0.1 s, Shift 1 s). */
function Edge({ label, at, value, span, disabled, onMove, last = false }: { label: string; at: string; value: number; span: number; disabled: boolean; onMove: (seconds: number) => void; last?: boolean }) {
  return <button type="button" role="slider" className={`trim-edge${last ? ' end' : ''}`} style={{ left: at }} aria-label={label} aria-valuemin={0} aria-valuemax={span} aria-valuenow={round(value)} disabled={disabled}
    onKeyDown={event => { const by = event.shiftKey ? 1 : STEP; if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); onMove(value - by); } if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); onMove(value + by); } }}
    onPointerDown={event => drag(event, fraction => onMove(fraction * span))} />;
}

function FadeHandle({ label, at, span, value, onMove, reverse = false }: { label: string; at: number; span: number; value: number; onMove: (seconds: number) => void; reverse?: boolean }) {
  return <button type="button" role="slider" className="trim-fade" style={{ left: `${at}%` }} aria-label={label} aria-valuemin={0} aria-valuemax={round(span)} aria-valuenow={round(value)} disabled={!span}
    onKeyDown={event => { const by = event.shiftKey ? 1 : STEP; const right = event.key === 'ArrowRight' || event.key === 'ArrowUp'; const left = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
      if (!right && !left) return; event.preventDefault(); const delta = right ? by : -by; onMove(value + (reverse ? -delta : delta)); }}
    onPointerDown={event => drag(event, fraction => onMove((reverse ? 1 - fraction : fraction) * span))} />;
}

/** Follows the pointer over the element's track (its parent) and reports where it is, from 0 to 1. */
function drag(event: ReactPointerEvent<HTMLElement>, move: (fraction: number) => void) {
  const track = event.currentTarget.parentElement; if (!track || event.button !== 0) return;
  event.preventDefault(); event.currentTarget.focus();
  const box = track.getBoundingClientRect(); const at = (x: number) => move(Math.max(0, Math.min(1, (x - box.left) / box.width)));
  const onMove = (next: PointerEvent) => at(next.clientX);
  const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
}

function Stepper({ label, name, value, onChange, snap, snapLabel, icon }: { label: string; name: string; value: number; onChange: (value: number) => void; snap?: () => void; snapLabel?: string; icon?: 'in' | 'out' }) {
  const [text, setText] = useState(shown(value)); useEffect(() => setText(shown(value)), [value]);
  const t = useTexts('audio-edit');
  const commit = () => { const parsed = Number(text.replace(',', '.')); if (Number.isFinite(parsed)) onChange(parsed); else setText(shown(value)); };
  return <div className={`trim-stepper${icon ? ' fade' : ''}`}>
    <span className="trim-stepper-label">{icon && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon === 'in' ? 'M3 19L10 6h11' : 'M3 6h11l7 13'} /></svg>}<span>{label}</span>
      {snap && <button type="button" className="trim-snap" title={snapLabel} aria-label={`${label}: ${snapLabel}`} onClick={snap}><Icon name="arrow-down" size={11} />{t('playhead')}</button>}</span>
    <span className="trim-stepper-field">
      <button type="button" aria-label={t('less', { what: label })} onClick={() => onChange(value - STEP)}>−</button>
      <input type="text" inputMode="decimal" aria-label={name} value={text} onChange={event => setText(event.target.value)} onBlur={commit}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); onChange(value + (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 1 : STEP)); } }} />
      <span aria-hidden="true">s</span>
      <button type="button" aria-label={t('more', { what: label })} onClick={() => onChange(value + STEP)}>+</button>
    </span>
  </div>;
}

/** Board SceneMediaSave: what is cut, a name, the sound quality with the file's size, and whether to use it right away. */
function SaveSong({ item, request, busy, useLabel, spaceLeft, playing, onPlay, onCancel, onSave }: { item: LibraryItem; request: TrimRequest; busy: boolean; useLabel?: string | undefined; spaceLeft?: string | undefined; playing: boolean;
  onPlay: () => void; onCancel: () => void; onSave: (request: TrimRequest, use: boolean) => void }) {
  const t = useTexts('audio-edit');
  const [firstName] = useState(`${item.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 115)} clip`); const [name, setName] = useState(firstName);
  const [quality, setQuality] = useState<AudioQuality>('standard'); const [use, setUse] = useState(Boolean(useLabel));
  const length = request.end - request.start; const megabytes = (AUDIO_QUALITIES[quality] * 1000 / 8 * length / 1048576);
  const fades = [request.fadeIn ? t('fadeInShort', { seconds: shown(request.fadeIn) }) : '', request.fadeOut ? t('fadeOutShort', { seconds: shown(request.fadeOut) }) : ''].filter(Boolean);
  const submit = () => { if (name.trim() && !busy) onSave({ ...request, name: name.trim(), ...(quality === 'standard' ? {} : { quality }) }, use); };
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const sizeLabel = megabytes < .1 ? '0.1' : megabytes.toFixed(1);
  return <Dialog title={t('saveTitle')} sub={t('saveSub')} width={460} unsaved={name !== firstName || quality !== 'standard' || use !== Boolean(useLabel)} onClose={onCancel} footNote={spaceLeft ? t('usesOfLeft', { size: sizeLabel, left: spaceLeft }) : undefined}
    primary={{ label: t('saveSong'), onClick: submit, disabled: !name.trim() || busy, busy, kbd: mac ? '⌘ ↵' : 'Ctrl ↵' }} secondary={{ label: t('cancel'), onClick: onCancel, kbd: 'Esc' }}>
    <form className="trim-save" onSubmit={event => { event.preventDefault(); submit(); }} onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); submit(); } }}>
      <div className="trim-save-clip"><span className="trim-save-icon" aria-hidden="true"><Icon name="music" size={18} /></span>
        <span><strong>{clock(request.start)} → {clock(request.end)}</strong><small>{[t('secondsLong', { seconds: shown(length) }), ...fades].join(' · ')}</small></span>
        <button type="button" className="trim-save-play" aria-label={t(playing ? 'pauseClip' : 'listenClip')} onClick={onPlay}><Icon name={playing ? 'pause' : 'play'} size={14} /></button></div>
      <label>{t('name')}<input autoFocus value={name} maxLength={120} onChange={event => setName(event.target.value)} /></label>
      <div className="trim-save-quality"><span id="trim-quality">{t('quality')}</span>
        <div role="radiogroup" aria-labelledby="trim-quality">{(Object.keys(AUDIO_QUALITIES) as AudioQuality[]).map(key =>
          <button key={key} type="button" role="radio" aria-checked={quality === key} onClick={() => setQuality(key)}>{t(`q_${key}`)}</button>)}</div>
        <small>{t('aboutSize', { size: sizeLabel, note: t(`n_${quality}`) })}</small></div>
      {useLabel !== undefined && <label className="trim-save-use"><span><strong>{t('useNow')}</strong><small>{useLabel}</small></span>
        <input type="checkbox" role="switch" checked={use} onChange={event => setUse(event.target.checked)} /></label>}
    </form>
  </Dialog>;
}
