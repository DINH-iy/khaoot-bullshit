import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MusicProgress, RoomMusicTransport, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { newId, roomApi } from './api.js';
import { AudioDialogButton, AudioTimeline } from '../presentation/audio-player.js';
import { Icon } from '../presentation/icons.js';
import { effectiveMusicTransport } from './music-player.js';

/** What the host's music controls share: the song now, its place, and saving play, pause, skip, seek and volume to the room. */
function useHostMusic(state: RoomSnapshot, progress: MusicProgress | null | undefined, onError: (message: string) => void) {
  const host = useTexts('host');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<RoomMusicTransport>();
  const [volume, setVolume] = useState<number>();
  const [scrub, setScrub] = useState<number>();
  const scrubbing = useRef(false);
  const { music, musicVolume, musicTransport } = state.settings;
  useEffect(() => {
    if (pending && musicTransport?.paused === pending.paused && musicTransport.action?.id === pending.action?.id) setPending(undefined);
  }, [musicTransport, pending]);
  useEffect(() => { setVolume(undefined); }, [musicVolume]);
  useEffect(() => { if (!scrubbing.current) setScrub(undefined); }, [progress]);
  const paused = pending?.paused ?? effectiveMusicTransport(state)?.paused ?? false;
  const disabled = busy || !music;
  const save = async (values: { music?: boolean; musicVolume?: number; musicTransport?: RoomMusicTransport }) => {
    setBusy(true);
    if (values.musicTransport) setPending(values.musicTransport);
    try {
      await roomApi(`/api/rooms/${state.view.sessionId}/settings`, values);
    } catch { setPending(undefined); setVolume(undefined); onError(host('settingFailed')); }
    finally { setBusy(false); }
  };
  const send = (action?: RoomMusicTransport['action'], nextPaused = paused) =>
    void save({ musicTransport: { paused: nextPaused, ...(action ? { action } : {}) } });
  const playback = state.view.music;
  const playlist = ((progress?.scene ? playback?.scene.sequence?.length : undefined) ?? playback?.playlist.length ?? 0) > 1;
  const playlistTrack = progress?.playlistIndex !== undefined ? playback?.playlist[progress.playlistIndex] : undefined;
  const sequenceTrack = progress?.scene && progress.playlistIndex !== undefined ? playback?.scene.sequence?.[progress.playlistIndex] : undefined;
  const track = progress?.scene ? sequenceTrack ?? playback?.scene.track : playlistTrack;
  const clip = progress?.scene ? (sequenceTrack ? sequenceTrack.clip : playback?.scene.clip) : playlistTrack?.clip;
  const playing = music && progress && track?.id === progress.trackId ? track : undefined;
  const level = volume ?? musicVolume;
  const playPause = () => { if (!music) void save({ music: true, musicTransport: { paused: false } }); else send(undefined, !paused); };
  const saveVolume = () => { if (volume !== undefined) void save({ musicVolume: volume }); };
  const seekCommit = (seconds: number) => { scrubbing.current = false; if (!disabled) send({ id: newId(), kind: 'seek', seconds: Math.max(0, seconds - (clip?.start ?? 0)) }); };
  const seekPreview = (seconds: number) => { if (!disabled) { scrubbing.current = true; setScrub(seconds); } };
  return { busy, disabled, paused, send, playlist, playing, clip, level, setVolume, saveVolume, playPause, seekCommit, seekPreview, position: scrub ?? progress?.position ?? 0, showPlay: !music || paused };
}

function VolumeSlider({ level, busy, onChange, onCommit, label }: { level: number; busy: boolean; onChange: (value: number) => void; onCommit: () => void; label: string }) {
  return <label className="host-music-volume"><span>{label} <span aria-hidden="true">{level}%</span></span>
    <input type="range" min={0} max={100} value={level} aria-valuetext={`${level}%`} disabled={busy}
      style={{ '--volume-fill': `${level}%` } as CSSProperties} onChange={event => onChange(event.currentTarget.valueAsNumber)}
      onPointerUp={onCommit} onKeyUp={onCommit} />
  </label>;
}

const clock = (seconds: number) => { const whole = Math.max(0, seconds); return `${Math.floor(whole / 60)}:${(whole % 60).toFixed(1).padStart(4, '0')}`; };

/**
 * The host's Music tab and the lobby's music check (board HostRoomRevealed): the song playing now with its place, back,
 * play or pause and next; the volume; and the game playlist under it, each song with *Play now*. No dialog in between.
 */
export function HostMusicPanel({ state, progress, onError }: { state: RoomSnapshot; progress: MusicProgress | null | undefined; onError: (message: string) => void }) {
  const t = useTexts('audio-controls'); const clipTexts = useTexts('scene-song-clip');
  const m = useHostMusic(state, progress, onError);
  const [seek, setSeek] = useState('');
  const playback = state.view.music;
  const songs = playback?.playlist ?? [];
  const fromPlaylist = Boolean(progress && !progress.scene);
  const start = m.clip?.start ?? 0;
  const length = progress ? Math.max(0.1, (m.clip?.end ?? progress.duration) - start) : 0;
  const at = progress ? Math.min(length, Math.max(0, m.position - start)) : 0;
  return <div className="host-music-panel">
    <section className="hmp-now" aria-label={t('playingNow')}>
      <div className="hmp-head"><span className="hmp-art" aria-hidden="true"><Icon name="music" size={20} /></span>
        <span className="hmp-text"><strong className="hmp-title">{m.playing?.title ?? t('noTrack')}</strong>
          <small>{[m.playing ? t(progress?.scene ? 'fromScene' : 'gamePlaylist') : null, t(state.displayConnected ? 'onScreen' : 'onHere')].filter(Boolean).join(' · ')}</small></span></div>
      {m.playing && progress && <>
        <input type="range" className="hmp-bar" min={0} max={length} step={0.1} value={at} disabled={m.disabled} aria-label={clipTexts('time')} aria-valuetext={clock(at)}
          style={{ '--bar-fill': `${(at / length) * 100}%` } as CSSProperties}
          onChange={event => m.seekPreview(start + event.currentTarget.valueAsNumber)}
          onPointerUp={event => m.seekCommit(start + event.currentTarget.valueAsNumber)} onKeyUp={event => m.seekCommit(start + event.currentTarget.valueAsNumber)} />
        <div className="hmp-times" aria-hidden="true"><span>{clock(at)}</span><span>{clock(length)}</span></div>
      </>}
      <div role="group" aria-label={t('controls')} className="hmp-buttons">
        <button type="button" className="hmp-round" disabled={m.disabled} aria-label={t('stopMusic')} title={t('stopMusic')}
          onClick={() => m.send({ id: newId(), kind: 'seek', seconds: 0 }, true)}><Icon name="square" size={14} /></button>
        <button type="button" className="hmp-round" disabled={m.disabled || !m.playlist} aria-label={t('previous')} title={t('previous')}
          onClick={() => m.send({ id: newId(), kind: 'previous' })}><Icon name="skip-forward" turn={180} size={16} /></button>
        <button type="button" className="hmp-play" disabled={m.busy} aria-label={t(m.showPlay ? 'play' : 'pause')} title={t(m.showPlay ? 'play' : 'pause')}
          onClick={m.playPause}><Icon name={m.showPlay ? 'play' : 'pause'} size={20} /></button>
        <button type="button" className="hmp-round" disabled={m.disabled || !m.playlist} aria-label={t('nextTrack')} title={t('nextTrack')}
          onClick={() => m.send({ id: newId(), kind: 'next' })}><Icon name="skip-forward" size={16} /></button>
        <button type="button" className="hmp-round" disabled={m.disabled} aria-label={t('restart')} title={t('restart')}
          onClick={() => m.send({ id: newId(), kind: 'seek', seconds: 0 }, false)}><Icon name="rotate-ccw" size={14} /></button>
      </div>
    </section>
    <VolumeSlider level={m.level} busy={m.busy} onChange={m.setVolume} onCommit={m.saveVolume} label={t('volume')} />
    {songs.length > 0 && <section className="hmp-list" aria-labelledby="hmp-list-heading">
      <h3 id="hmp-list-heading">{t(progress?.scene ? 'afterSong' : 'gamePlaylist')}</h3>
      <ul>{songs.map((song, index) => {
        const now = fromPlaylist && progress?.playlistIndex === index;
        return <li key={`${index}-${song.id}`} className={now ? 'is-now' : undefined}>
          <span className="hmp-art is-small" aria-hidden="true"><Icon name={now && !m.paused ? 'volume-2' : 'music'} size={14} /></span>
          <span className="hmp-text"><strong>{song.title}</strong>{(now || song.credit) && <small>{now ? t('playingNow') : song.credit}</small>}</span>
          {!now && fromPlaylist && <button type="button" className="hmp-play-now" disabled={m.disabled}
            onClick={() => m.send({ id: newId(), kind: 'track', index }, false)}>{t('playNow')}</button>}
        </li>;
      })}</ul>
    </section>}
    <details className="host-music-position">
      <summary><Icon name="chevron-down" /> {t('exactPosition')}</summary>
      <form className="host-music-seek" onSubmit={event => {
        event.preventDefault();
        const position = Number(seek);
        if (seek && Number.isFinite(position) && position >= 0 && position <= 86400) m.send({ id: newId(), kind: 'seek', seconds: position });
      }}>
        <label>{t('seconds')}<input type="number" min={0} max={86400} step="any" value={seek} disabled={m.disabled} onChange={event => setSeek(event.currentTarget.value)} /></label>
        <button className="small-button" disabled={m.disabled || !seek}>{t('seek')}</button>
      </form>
    </details>
  </div>;
}

/** The same controls behind one button, in a dialog: the room's own host panel (host phone, tryout). */
export function HostMusicControls({ state, progress, onError }: { state: RoomSnapshot; progress: MusicProgress | null | undefined; onError: (message: string) => void }) {
  const t = useTexts('audio-controls');
  const m = useHostMusic(state, progress, onError);
  const [seek, setSeek] = useState('');
  const position = Number(seek);
  return <AudioDialogButton label={t('controls')} title={t('controls')}><div className="host-music-controls">
    <div className="host-music-track">
      <p className="audio-track-name">{m.playing?.title ?? t('noTrack')}</p>
      <p className="host-music-output"><Icon name="tv" /> {t(state.displayConnected ? 'playsThere' : 'playsHere')}</p>
    </div>
    {m.playing && progress &&
      <AudioTimeline url={m.playing.url} duration={progress.duration} position={m.position}
        {...(m.clip ? { clip: m.clip } : {})} onSeek={m.seekPreview} onSeekCommit={m.seekCommit} />
    }
    <div className="host-music-transport">
      <div role="group" aria-label={t('controls')} className="host-music-buttons">
        {m.playlist && <button type="button" disabled={m.disabled} aria-label={t('previous')} title={t('previous')}
          onClick={() => m.send({ id: newId(), kind: 'previous' })}><span className="host-music-skip"><Icon name="play" turn={180} /></span></button>}
        <button type="button" disabled={m.busy} className="primary" onClick={m.playPause}><Icon name={m.showPlay ? 'play' : 'pause'} /> {t(m.showPlay ? 'play' : 'pause')}</button>
        {m.playlist && <button type="button" disabled={m.disabled} aria-label={t('nextTrack')} title={t('nextTrack')}
          onClick={() => m.send({ id: newId(), kind: 'next' })}><span className="host-music-skip next"><Icon name="play" /></span></button>}
        <button type="button" disabled={m.disabled} aria-label={t('stopMusic')} title={t('stopMusic')}
          onClick={() => m.send({ id: newId(), kind: 'seek', seconds: 0 }, true)}><Icon name="square" /></button>
        <button type="button" disabled={m.disabled} aria-label={t('restart')} title={t('restart')}
          onClick={() => m.send({ id: newId(), kind: 'seek', seconds: 0 }, false)}><Icon name="undo-2" /></button>
      </div>
      <VolumeSlider level={m.level} busy={m.busy} onChange={m.setVolume} onCommit={m.saveVolume} label={t('volume')} />
    </div>
    <details className="host-music-position">
      <summary><Icon name="chevron-down" /> {t('exactPosition')}</summary>
      <form className="host-music-seek" onSubmit={event => {
        event.preventDefault();
        if (seek && Number.isFinite(position) && position >= 0 && position <= 86400) m.send({ id: newId(), kind: 'seek', seconds: position });
      }}>
        <label>{t('seconds')}<input type="number" min={0} max={86400} step="any" value={seek} disabled={m.disabled} onChange={event => setSeek(event.currentTarget.value)} /></label>
        <button className="small-button" disabled={m.disabled || !seek}>{t('seek')}</button>
      </form>
    </details>
  </div></AudioDialogButton>;
}
