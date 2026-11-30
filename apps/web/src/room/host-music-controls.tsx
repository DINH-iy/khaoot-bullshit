import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MusicProgress, RoomMusicTransport, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { AUDIO_CONTROL_TEXTS } from '../room-extras/audio-controls.js';
import { newId, roomApi } from './api.js';
import { HOST_TEXTS } from './host.text.js';
import { AudioDialogButton, AudioTimeline } from '../presentation/audio-player.js';
import { FaIcon } from '../presentation/icons.js';
import { effectiveMusicTransport } from './music-player.js';

export function HostMusicControls({ state, progress, onError }: { state: RoomSnapshot; progress: MusicProgress | null | undefined; onError: (message: string) => void }) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  const host = useTexts(HOST_TEXTS);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<RoomMusicTransport>();
  const [volume, setVolume] = useState<number>();
  const [seek, setSeek] = useState('');
  const [scrub, setScrub] = useState<number>();
  const scrubbing = useRef(false);
  const { music, musicVolume, musicTransport } = state.settings;
  useEffect(() => {
    if (pending && musicTransport?.paused === pending.paused && musicTransport.action?.id === pending.action?.id) setPending(undefined);
  }, [musicTransport, pending]);
  useEffect(() => { setVolume(undefined); }, [musicVolume]);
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
  const position = Number(seek);
  const playback = state.view.music;
  const playlist = ((progress?.scene ? playback?.scene.sequence?.length : undefined) ?? playback?.playlist.length ?? 0) > 1;
  const playlistTrack = progress?.playlistIndex !== undefined ? playback?.playlist[progress.playlistIndex] : undefined;
  const sequenceTrack = progress?.scene && progress.playlistIndex !== undefined ? playback?.scene.sequence?.[progress.playlistIndex] : undefined;
  const track = progress?.scene ? sequenceTrack ?? playback?.scene.track : playlistTrack;
  const clip = progress?.scene ? (sequenceTrack ? sequenceTrack.clip : playback?.scene.clip) : playlistTrack?.clip;
  const showPlay = !music || paused;
  const level = volume ?? musicVolume;
  useEffect(() => { if (!scrubbing.current) setScrub(undefined); }, [progress]);
  return <AudioDialogButton label={t('controls')} title={t('controls')}><div className="host-music-controls">
    <div className="host-music-track">
      <p className="audio-track-name">{music && progress && track?.id === progress.trackId ? track.title : t('noTrack')}</p>
      <p className="host-music-output"><FaIcon name="tv" /> {t(state.displayConnected ? 'playsThere' : 'playsHere')}</p>
    </div>
    {music && progress && track?.id === progress.trackId &&
      <AudioTimeline url={track.url} duration={progress.duration} position={scrub ?? progress.position}
        {...(clip ? { clip } : {})} onSeek={seconds => { if (!disabled) { scrubbing.current = true; setScrub(seconds); } }} onSeekCommit={seconds => {
          scrubbing.current = false;
          if (!disabled) send({ id: newId(), kind: 'seek', seconds: Math.max(0, seconds - (clip?.start ?? 0)) });
        }} />
    }
    <div className="host-music-transport">
      <div role="group" aria-label={t('controls')} className="host-music-buttons">
        {playlist && <button type="button" disabled={disabled} aria-label={t('previous')} title={t('previous')}
          onClick={() => send({ id: newId(), kind: 'previous' })}><span className="host-music-skip"><FaIcon name="play" turn={180} /></span></button>}
        <button type="button" disabled={busy} className="primary" onClick={() => {
          if (!music) void save({ music: true, musicTransport: { paused: false } });
          else send(undefined, !paused);
        }}><FaIcon name={showPlay ? 'play' : 'pause'} /> {t(showPlay ? 'play' : 'pause')}</button>
        {playlist && <button type="button" disabled={disabled} aria-label={t('nextTrack')} title={t('nextTrack')}
          onClick={() => send({ id: newId(), kind: 'next' })}><span className="host-music-skip next"><FaIcon name="play" /></span></button>}
        <button type="button" disabled={disabled} aria-label={t('stopMusic')} title={t('stopMusic')}
          onClick={() => send({ id: newId(), kind: 'seek', seconds: 0 }, true)}><FaIcon name="square" /></button>
        <button type="button" disabled={disabled} aria-label={t('restart')} title={t('restart')}
          onClick={() => send({ id: newId(), kind: 'seek', seconds: 0 }, false)}><FaIcon name="arrow-rotate-left" /></button>
      </div>
      <label className="host-music-volume"><span>{t('volume')} <span aria-hidden="true">{level}%</span></span>
        <input type="range" min={0} max={100} value={level} aria-valuetext={`${level}%`} disabled={busy}
          style={{ '--volume-fill': `${level}%` } as CSSProperties} onChange={event => setVolume(event.currentTarget.valueAsNumber)}
          onPointerUp={() => { if (volume !== undefined) void save({ musicVolume: volume }); }}
          onKeyUp={() => { if (volume !== undefined) void save({ musicVolume: volume }); }} />
      </label>
    </div>
    <details className="host-music-position">
      <summary><FaIcon name="chevron-down" /> {t('exactPosition')}</summary>
      <form className="host-music-seek" onSubmit={event => {
        event.preventDefault();
        if (seek && Number.isFinite(position) && position >= 0 && position <= 86400) send({ id: newId(), kind: 'seek', seconds: position });
      }}>
        <label>{t('seconds')}<input type="number" min={0} max={86400} step="any" value={seek} disabled={disabled} onChange={event => setSeek(event.currentTarget.value)} /></label>
        <button className="small-button" disabled={disabled || !seek}>{t('seek')}</button>
      </form>
    </details>
  </div></AudioDialogButton>;
}
