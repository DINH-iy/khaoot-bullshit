import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react';
import './media-stages.css';
import { CROP_RATIOS, ZOOM_OUT_START, youtubeWatchUrl, type MediaControl, type MediaStatus, type PublicSceneMedia, type YouTubeClip } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { AudioDialogButton, AudioTimeline } from '../presentation/audio-player.js';
import { AudioWaveform } from './audio-waveform.js';
import { ScreenSong } from './screen-song.js';
import { formatRemaining } from './stage-timer.js';

type Role = 'host' | 'player' | 'display';
/** The host's latest play, pause or restart for this screen's media (from the room connection). */
export type MediaCommand = (MediaControl & { id: number }) | null;
/** The shared screen tells the host how its clip is doing (seconds into the clip, the clip's length). */
export type MediaReport = (state: MediaStatus['state'], position: number, duration: number) => void;

/** “Paused by the host” or “One moment…” over the shared screen's clip (boards MTv_paused, MTv_youtube). */
function ClipOverlay({ state, hostPaused }: { state: MediaStatus['state']; hostPaused: boolean }) {
  const m = useTexts('media-stage');
  const waiting = state === 'loading' || state === 'failed';
  if (!waiting && !(hostPaused && state === 'paused')) return null;
  return <div className="clip-overlay" role="status"><Icon name={waiting ? 'loader-circle' : 'pause'} size={18} className={waiting ? 'clip-spin' : undefined} /> {m(state === 'failed' ? 'oneMomentFailed' : waiting ? 'oneMoment' : 'pausedByHost')}</div>;
}
const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com';
const canPlayHere = (role: Role, displayConnected: boolean) => role === 'display' || (role === 'host' && !displayConnected);

/** Page 53, 36 and 37: an arrow up over a big eye (look at the big screen), or eight bars that move (listen). */
function EyesMark({ song = false, compact = false }: { song?: boolean; compact?: boolean }) {
  if (song) return <span className="media-eyes-mark is-listen" aria-hidden="true">{[50, 96, 150, 110, 168, 84, 130, 60].map((height, index) =>
    <i key={index} style={{ height: compact ? height * .6 : height, animationDelay: `${index * 110}ms` }} />)}</span>;
  return <span className="media-eyes-mark is-eyes" aria-hidden="true"><Icon name="chevron-up" size={compact ? 36 : 54} className="media-eyes-up" />
    <span className="media-eyes-tile"><Icon name="eye" size={compact ? 60 : 96} /></span></span>;
}

function MediaNote({ role, song = false, answering = false }: { role: Role; song?: boolean; answering?: boolean }) {
  const t = useTexts('room-extras'); const m = useTexts('media-stage');
  // Phones: a strip over the answers while it plays (board MPhone_music), or eyes (ears) up when there is nothing to answer (MPhone_watch, MPhone_listen).
  if (role === 'player' && answering) return <p className="media-strip"><span className="media-strip-bars" aria-hidden="true"><i /><i /><i /><i /></span>{m('playingOnScreen')}</p>;
  if (role === 'player') return <div className="media-eyes">
    <EyesMark song={song} />
    <p className="media-eyes-title">{m(song ? 'listenTitle' : 'eyesTitle')}</p>
    <p className="media-eyes-text visually-hidden">{t(song ? 'listenScreen' : 'watchScreen')}</p>
  </div>;
  return <p className="stage-media note"><Icon name="tv" /> {t(song ? 'songScreen' : 'videoScreen')}</p>;
}

/** Phones in a zoom-out picture round (board MPhone_zoom): eyes on the screen, and how far it has zoomed out. */
export function ZoomEyes({ left, speed }: { left: number | null; speed: boolean }) {
  const m = useTexts('media-stage'); const done = left === null ? 0 : 1 - Math.min(1, Math.max(0, left));
  return <div className="media-eyes zoom-eyes">
    <EyesMark />
    <p className="media-eyes-title">{m('eyesTitle')}</p>
    <p className="media-eyes-text">{m(speed ? 'zoomText' : 'zoomTextPlain')}</p>
    <span className="zoom-eyes-bar" role="progressbar" aria-label={m('zoomProgress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}><span style={{ width: `${done * 100}%` }} /></span>
  </div>;
}

/** A scene whose phones show nothing (On phones: Nothing; a round graphic set to Eyes on the screen): board MPhone_zoom's eyes. */
/**
 * A picture notes its own size once it loads, so the shared screen can show it as big for the screen as a 1920-wide one
 * would (owner, 17 Dec 2026: on a 4K TV it stayed at its own pixels, half as big). See media-stages.css.
 */
function notePictureSize(event: SyntheticEvent<HTMLImageElement>) {
  const img = event.currentTarget; if (!img.naturalWidth || !img.naturalHeight) return;
  img.style.setProperty('--media-w', String(img.naturalWidth)); img.style.setProperty('--media-ratio', String(img.naturalWidth / img.naturalHeight));
}

export function EyesOnScreen({ text, compact = false }: { text: string; compact?: boolean }) {
  const m = useTexts('media-stage');
  return <div className={`media-eyes eyes-only${compact ? ' is-compact' : ''}`} role="status">
    <EyesMark compact={compact} />
    <p className="media-eyes-title">{m('eyesTitle')}</p>
    <p className="media-eyes-text">{text}</p>
  </div>;
}

export function StageYouTube({ clip, role, displayConnected, label, paused = false, preview = false, control = null, report, answering = false }: {
  clip: YouTubeClip; role: Role; displayConnected: boolean; label: string; paused?: boolean; preview?: boolean; control?: MediaCommand; report?: MediaReport | undefined; answering?: boolean;
}) {
  const t = useTexts('youtube-clip');
  const x = useTexts('room-extras');
  const [opened, setOpened] = useState(false);
  if (!canPlayHere(role, displayConnected)) return <MediaNote role={role} answering={answering} />;
  return <figure className="stage-media youtube">
    {preview && !opened
      ? <button type="button" className="primary" onClick={() => setOpened(true)}><Icon name="play" /> {x('playVideo')}</button>
      : <YouTubeFrame clip={clip} title={`${t('title')} · ${label}`} paused={paused} autoPlay={preview || !paused} preview={preview} control={control} report={report} />}
    <a className="hint" href={youtubeWatchUrl(clip.videoId, clip.startSeconds)} target="_blank" rel="noreferrer">{t('open')}</a>
  </figure>;
}

function YouTubeFrame({ clip, title, paused, autoPlay, preview, control, report }: {
  clip: YouTubeClip; title: string; paused: boolean; autoPlay: boolean; preview: boolean; control: MediaCommand; report?: MediaReport | undefined;
}) {
  const [clipState, setClipState] = useState<MediaStatus['state']>('loading');
  const [hostPaused, setHostPaused] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [reload, setReload] = useState(0);
  const timing = useRef<{ position: number; duration: number; sent: number; state: MediaStatus['state'] | null }>({ position: 0, duration: 0, sent: 0, state: null });
  const clipStart = clip.startSeconds ?? 0;
  const tell = (state: MediaStatus['state'], force = true) => {
    setClipState(state);
    const now = Date.now();
    if (state === timing.current.state) force = false;
    if (!report || (!force && now - timing.current.sent < 500)) return;
    timing.current.sent = now; timing.current.state = state;
    const length = Math.max(0, (clip.endSeconds ?? timing.current.duration) - clipStart);
    report(state, Math.min(length, Math.max(0, timing.current.position - clipStart)), length);
  };
  const stateName = (code: number): MediaStatus['state'] => code === 1 ? 'playing' : code === 2 ? 'paused' : code === 0 ? 'ended' : 'loading';
  const frame = useRef<HTMLIFrameElement>(null);
  // Loading is tied to the clip. A change to room pause must never reload or rewind the iframe.
  const [startPlaying] = useState(autoPlay);
  const resume = useRef(false);
  const waitingToStart = useRef(!autoPlay);
  const pendingPlay = useRef(false);
  const playerState = useRef<number | undefined>(undefined);
  const post = (data: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(data), YOUTUBE_ORIGIN);
  const command = (func: 'pauseVideo' | 'playVideo') => post({ event: 'command', func, args: [] });
  useEffect(() => {
    if (preview) return;
    const message = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE_ORIGIN || event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      let data: { event?: string; info?: { playerState?: number; currentTime?: number; duration?: number } | number } | null;
      try { data = JSON.parse(event.data); } catch { return; }
      if (data?.event === 'onError') { tell('failed'); return; }
      const info = typeof data?.info === 'object' && data.info ? data.info : undefined;
      if (typeof info?.currentTime === 'number') timing.current.position = info.currentTime;
      if (typeof info?.duration === 'number') timing.current.duration = info.duration;
      const state = info?.playerState;
      if (typeof state === 'number') tell(stateName(state), state !== playerState.current);
      else if (info && typeof info.currentTime === 'number' && playerState.current !== undefined) tell(stateName(playerState.current), false);
      if (typeof state === 'number') playerState.current = state;
      if (state === 1) pendingPlay.current = false;
      if (paused && (data?.event === 'onReady' || state === 1 || state === 3)) command('pauseVideo');
      if (!paused && pendingPlay.current && (data?.event === 'onReady' || data?.event === 'initialDelivery')) command('playVideo');
    };
    window.addEventListener('message', message);
    if (paused) {
      pendingPlay.current = false;
      resume.current = waitingToStart.current || (playerState.current === undefined ? startPlaying : playerState.current === 1 || playerState.current === 3);
      command('pauseVideo');
    } else if (resume.current) {
      resume.current = false;
      waitingToStart.current = false;
      pendingPlay.current = true;
      command('playVideo');
    }
    return () => window.removeEventListener('message', message);
  }, [paused, preview, startPlaying]);
  // The host's play, pause or restart (never while the room is paused).
  const handled = useRef(0);
  useEffect(() => {
    if (!control || control.id <= handled.current || preview) return;
    handled.current = control.id;
    if (control.action === 'skip') { command('pauseVideo'); setSkipped(true); tell('skipped'); return; }
    if (control.action === 'retry') { setReload(count => count + 1); setClipState('loading'); return; }
    if (control.action === 'pause' || paused) { command('pauseVideo'); setHostPaused(control.action === 'pause'); return; }
    setHostPaused(false);
    if (control.action === 'forward') {
      const to = Math.min(clip.endSeconds ?? Number.MAX_SAFE_INTEGER, timing.current.position + 10);
      post({ event: 'command', func: 'seekTo', args: [to, true] });
      return;
    }
    if (control.action === 'restart') post({ event: 'command', func: 'seekTo', args: [clip.startSeconds ?? 0, true] });
    command('playVideo');
  }, [control?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const params = new URLSearchParams({ autoplay: startPlaying ? '1' : '0', playsinline: '1' });
  if (clip.startSeconds) params.set('start', String(clip.startSeconds));
  if (clip.endSeconds !== undefined) params.set('end', String(clip.endSeconds));
  if (!preview) { params.set('enablejsapi', '1'); params.set('origin', location.origin); }
  if (skipped) return null;
  return <div className="clip-frame">
    <iframe key={reload} ref={frame} src={`${YOUTUBE_ORIGIN}/embed/${clip.videoId}?${params}`}
      title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin" onLoad={() => {
        if (!preview) { post({ event: 'listening' }); if (paused) command('pauseVideo'); }
      }} />
    {report && <ClipOverlay state={clipState} hostPaused={hostPaused} />}
  </div>;
}

/** Only the shared display (or the host alone) plays sound. The room pause also pauses that screen's media. */
/** A zoom-out picture's state: how much of the round is left (1 at the start, 0 at the end) and the round's length. */
export interface PictureZoom { left: number; seconds: number }

export function StageMedia({ media, role, displayConnected, label, paused = false, preview = false, control = null, renderPicture, report, answering = false, zoom }: {
  media: PublicSceneMedia; role: Role; displayConnected: boolean; label: string; paused?: boolean; preview?: boolean; control?: MediaCommand; renderPicture?: ((picture: ReactNode) => ReactNode) | undefined;
  report?: MediaReport | undefined; answering?: boolean; zoom?: PictureZoom | undefined;
}) {
  const t = useTexts('room-extras'); const m = useTexts('media-stage');
  if (media.kind === 'image') {
    const crop = media.crop;
    const zoomed = zoom ? { '--media-zoom': String(1 + (ZOOM_OUT_START - 1) * Math.min(1, Math.max(0, zoom.left))) } : {};
    const style = crop || zoom ? { ...(crop ? { '--media-crop-ratio': CROP_RATIOS[crop.ratio], '--media-crop-position': `${crop.x}% ${crop.y}%` } : {}), ...zoomed } as CSSProperties : undefined;
    // Board MTv_zoom: the picture starts zoomed in and zooms out over the round, with a chip that says so.
    const picture = <figure className={`stage-media image${crop ? ' cropped' : ''}${zoom ? ' zoom-out' : ''}`} style={style}><img src={media.url} alt={media.alt ?? t('picture', { label })} draggable={renderPicture ? false : undefined} onLoad={notePictureSize} />
      {zoom && <span className="zoom-chip"><Icon name="search" size={14} />{m('zoomChip', { seconds: Math.round(zoom.seconds) })}</span>}</figure>;
    return <>{renderPicture ? renderPicture(picture) : picture}
      {media.caption && <p className="stage-media-caption">{media.caption}</p>}</>;
  }
  // The caption shows on every screen, also on phones where the video or song plays on the shared screen.
  if (!canPlayHere(role, displayConnected)) return <>{<MediaNote role={role} song={media.kind === 'audio'} answering={answering} />}{media.caption && <p className="stage-media-caption">{media.caption}</p>}</>;
  return <><Player key={media.id} media={media} label={label} paused={paused} preview={preview} control={control} report={report} />{media.caption && <p className="stage-media-caption">{media.caption}</p>}</>;
}

function Player({ media, label, paused, preview, control, report }: { media: PublicSceneMedia; label: string; paused: boolean; preview: boolean; control: MediaCommand; report?: MediaReport | undefined }) {
  const t = useTexts('room-extras'); const m = useTexts('media-stage');
  const element = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const started = useRef(false);
  const resume = useRef(false);
  const [blocked, setBlocked] = useState(false);
  const [audio, setAudio] = useState({ duration: 0, time: 0, playing: false, volume: 1 });
  // A screen that has not been touched yet may refuse to play by itself: it shows Play, and the host sees the clip paused.
  const blockedRef = useRef(false);
  // Only a refusal to play by itself means “touch the screen”; a file that does not load is a failed clip (board MTv_error).
  const play = () => { void element.current?.play().then(() => { blockedRef.current = false; setBlocked(false); }).catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'NotAllowedError') { blockedRef.current = true; setBlocked(true); tell('paused'); } }); };
  useEffect(() => {
    const player = element.current;
    if (!player || preview) return;
    if (paused) {
      resume.current = !player.paused;
      player.pause();
    } else if (!started.current || resume.current) {
      started.current = true;
      resume.current = false;
      play();
    }
  }, [paused, preview]);
  const start = media.trim?.startSeconds ?? 0;
  const end = media.trim?.endSeconds;
  // How the clip is doing, for the host's clip controls and the overlay on the shared screen.
  const [clipState, setClipState] = useState<MediaStatus['state']>('loading');
  const [hostPaused, setHostPaused] = useState(false);
  const clipStateRef = useRef<MediaStatus['state']>('loading');
  const sentAt = useRef(0); const sentState = useRef<MediaStatus['state'] | null>(null);
  const tell = (state: MediaStatus['state'], force = true) => {
    // Skipped stays skipped: the pause that follows must not bring the clip back.
    if (clipStateRef.current === 'skipped') return;
    // A state the host already has is only repeated for the time, twice a second at most.
    if (state === sentState.current) force = false;
    clipStateRef.current = state; setClipState(state);
    const player = element.current; const now = Date.now();
    if (!report || !player || (!force && now - sentAt.current < 500)) return;
    sentAt.current = now; sentState.current = state;
    const length = Number.isFinite(player.duration) ? Math.max(0, Math.min(player.duration, end ?? player.duration) - start) : 0;
    report(state, Math.min(length, Math.max(0, player.currentTime - start)), length);
  };
  const atEnd = () => { const player = element.current; return Boolean(player && (player.ended || (end !== undefined && player.currentTime >= end))); };
  const statusEvents = {
    onLoadStart: () => tell(blockedRef.current ? 'paused' : 'loading'), onWaiting: () => tell(blockedRef.current ? 'paused' : 'loading'), onPlaying: () => tell('playing'),
    // A file that failed stays failed: the pause the browser sends after the error must not hide “One moment…”.
    onPause: () => { if (!element.current?.error) tell(atEnd() ? 'ended' : 'paused'); }, onEnded: () => tell('ended'), onError: () => tell('failed'),
  };
  // The host's play, pause, restart, +10 s, try again or skip (never while the room is paused).
  const handled = useRef(0);
  useEffect(() => {
    const player = element.current;
    if (!control || control.id <= handled.current || !player || preview) return;
    handled.current = control.id;
    if (control.action === 'skip') { player.pause(); tell('skipped'); return; }
    if (control.action === 'pause' || paused) { player.pause(); setHostPaused(control.action === 'pause'); return; }
    setHostPaused(false);
    if (control.action === 'forward') {
      const length = Number.isFinite(player.duration) ? player.duration : player.currentTime + 10;
      player.currentTime = Math.min(end ?? length, length, player.currentTime + 10);
      return;
    }
    if (control.action === 'retry') { player.load(); tell('loading'); }
    if (control.action === 'restart') player.currentTime = start;
    started.current = true; play();
  }, [control?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const readAudio = () => {
    const player = element.current;
    if (!player) return;
    setAudio({ duration: Number.isFinite(player.duration) ? player.duration : 0, time: player.currentTime, playing: !player.paused, volume: player.volume });
  };
  const seekToStart = () => {
    const player = element.current;
    if (player && player.currentTime < start) player.currentTime = Math.min(player.duration || start, start);
  };
  const hold = () => {
    const player = element.current;
    if (!player) return;
    if (paused) { player.pause(); return; }
    if (end !== undefined && player.currentTime >= end) player.currentTime = start;
    seekToStart();
  };
  const stopAtEnd = () => {
    const player = element.current;
    if (player && end !== undefined && player.currentTime >= end) {
      player.pause();
      if (player.currentTime > end) player.currentTime = end;
    }
  };
  const clipEvents = media.trim ? { onLoadedMetadata: seekToStart, onSeeking: seekToStart } : {};
  const endAt = Math.min(audio.duration, end ?? audio.duration);
  const clipLength = Math.max(0, endAt - start);
  const elapsed = Math.min(clipLength, Math.max(0, audio.time - start));
  const toggle = () => { if (element.current?.paused) play(); else element.current?.pause(); };
  const seek = (time: number) => {
    const player = element.current;
    if (!player) return;
    player.currentTime = Math.min(endAt, Math.max(start, time));
    readAudio();
  };
  const volume = <label className="scene-audio-volume"><span>{t('songVolume')}</span>
    <input type="range" min={0} max={1} step={.02} value={audio.volume}
      onChange={event => { if (element.current) element.current.volume = event.currentTarget.valueAsNumber; }} />
  </label>;
  if (clipState === 'skipped') return null;
  return <figure className={`stage-media ${media.kind}${report && media.kind === 'audio' ? ' on-screen' : ''}${report && clipState === 'failed' ? ' is-failed' : ''}`}>
    {media.kind === 'video'
      ? <video ref={element} src={media.url} controls={!report} playsInline preload={preview ? 'metadata' : 'auto'} onPlay={hold} {...statusEvents} {...clipEvents}
        onLoadedMetadata={() => { seekToStart(); readAudio(); tell(clipStateRef.current); }}
        onTimeUpdate={() => { stopAtEnd(); readAudio(); tell(clipStateRef.current, false); }} aria-label={t('video', { label })} />
      : <div className={report ? 'screen-audio' : 'scene-audio-player'} role="group" aria-label={t('song', { label })}>
        <audio ref={element} src={media.url} hidden preload={preview ? 'metadata' : 'auto'}
          {...statusEvents}
          onLoadedMetadata={() => { seekToStart(); readAudio(); tell(clipStateRef.current); }}
          onPlay={() => { hold(); readAudio(); }} onPlaying={() => { tell('playing'); readAudio(); }} onPause={() => { statusEvents.onPause(); readAudio(); }}
          onEnded={() => { tell('ended'); readAudio(); }}
          onSeeking={seekToStart} onSeeked={readAudio} onVolumeChange={readAudio}
          onTimeUpdate={() => { stopAtEnd(); readAudio(); tell(clipStateRef.current, false); }} />
        {/* The shared screen the room listens to: what plays and how far, nothing to press (boards MTv_music, MTv_audio). */}
        {report ? <ScreenSong url={media.url} duration={audio.duration} start={start} end={endAt} elapsed={elapsed} /> : <>
        {media.waveform !== false && <AudioWaveform url={media.url} duration={audio.duration} currentTime={audio.time} start={start} end={end} bars />}
        <div className="scene-audio-transport">
          <button type="button" className="scene-audio-toggle" onClick={toggle} disabled={paused} aria-label={t(audio.playing ? 'pauseSong' : 'playSong')}>
            <Icon name={audio.playing ? 'pause' : 'play'} />
          </button>
          <div className="scene-audio-timeline">
            <input type="range" aria-label={t('seekSong')} aria-valuetext={formatRemaining(elapsed * 1000)} min={0} max={clipLength} step={.01} value={elapsed}
              disabled={clipLength === 0} onChange={event => seek(start + event.currentTarget.valueAsNumber)} />
            <span className="scene-audio-time">{formatRemaining(elapsed * 1000)} / {formatRemaining(clipLength * 1000)}</span>
          </div>
        </div>
        <div className="scene-audio-controls">
          {volume}
          {!preview && <AudioDialogButton title={t('song', { label })}>
            <div className="audio-player">
              <AudioTimeline url={media.url} duration={audio.duration} position={audio.time} onSeek={seek}
                {...(media.trim && { clip: { start, ...(end !== undefined && { end }) } })} />
              <div className="audio-player-transport">
                <button type="button" className="small-button" onClick={toggle} disabled={paused}>
                  <Icon name={audio.playing ? 'pause' : 'play'} /> {t(audio.playing ? 'pauseSong' : 'playSong')}
                </button>
                {volume}
              </div>
            </div>
          </AudioDialogButton>}
        </div></>}
      </div>}
    {(media.kind === 'video' || report) && blocked && !paused && <button type="button" className="primary stage-media-play" onClick={play}><Icon name="play" /> {t(media.kind === 'video' ? 'playVideo' : 'playSong')}</button>}
    {/* On the shared screen the room watches: a thin time bar instead of the browser's controls (board MTv_video). */}
    {report && media.kind === 'video' && <div className="clip-bar" aria-hidden="true">
      <span>{formatRemaining(elapsed * 1000)}</span><span className="clip-bar-track"><span style={{ width: `${clipLength ? elapsed / clipLength * 100 : 0}%` }} /></span>
      <span>{formatRemaining(clipLength * 1000)}</span></div>}
    {report && !blocked && <ClipOverlay state={clipState} hostPaused={hostPaused} />}
    {report && clipState === 'failed' && <p className="clip-fixing">{m('fixingClip')}</p>}
  </figure>;
}

/** The host's buttons for the video, song or clip playing on the shared screen. */
export function MediaHostControls({ onControl }: { onControl: (action: MediaControl['action']) => void }) {
  const c = useTexts('media-control');
  return <div className="media-host-controls" role="group" aria-label={c('controls')}>
    <span>{c('controls')}</span>
    <button type="button" aria-label={`${c('play')} · ${c('controls')}`} onClick={() => onControl('play')}><Icon name="play" /> {c('play')}</button>
    <button type="button" aria-label={`${c('pause')} · ${c('controls')}`} onClick={() => onControl('pause')}><Icon name="pause" /> {c('pause')}</button>
    <button type="button" aria-label={`${c('restart')} · ${c('controls')}`} onClick={() => onControl('restart')}><Icon name="undo-2" /> {c('restart')}</button>
  </div>;
}
