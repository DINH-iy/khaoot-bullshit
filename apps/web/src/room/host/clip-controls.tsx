import type { MediaControl, MediaStatus, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { MEDIA_STAGE_TEXTS } from '../media-stage.text.js';
import { formatRemaining } from '../stage-timer.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const clock = (seconds: number) => formatRemaining(Math.max(0, seconds) * 1000);

/**
 * The host's controls for the clip on the shared screen (boards MHost, MHost_buffer, MHost_error): what plays and
 * how far it is, Replay, Pause or Play, +10 s, and, when it will not play, Try again or skip it to the question.
 * The shared screen reports how its clip is doing; before its first report the clip counts as loading.
 */
export function ClipControls({ stage, status, disabled, onControl }: {
  stage: Stage; status: MediaStatus | null; disabled: boolean; onControl: (action: MediaControl['action']) => void;
}) {
  const m = useTexts(MEDIA_STAGE_TEXTS);
  const current = status?.stageRunId === stage.id ? status : null;
  const state = current?.state ?? 'loading';
  const position = current?.position ?? 0; const duration = current?.duration ?? 0;
  const song = !stage.youtube && stage.media?.kind === 'audio';
  const from = stage.youtube ? stage.youtube.startSeconds : stage.media?.trim?.startSeconds;
  const to = stage.youtube ? stage.youtube.endSeconds : stage.media?.trim?.endSeconds;
  const source = [stage.youtube ? m('youtube') : m(song ? 'song' : 'video'),
    from !== undefined || to !== undefined ? m('plays', { from: clock(from ?? 0), to: to !== undefined ? clock(to) : '…' }) : ''].filter(Boolean).join(' · ');
  const title = stage.info?.title ?? stage.prompt;
  const playing = state === 'playing' || state === 'loading';
  if (state === 'skipped') return <section className="clip-controls" aria-label={m('onScreenNow')}>
    <h2 className="clip-kicker">{m('onScreenNow')}</h2><p className="clip-note">{m('skipped')}</p></section>;
  return <section className={`clip-controls ${state}`} aria-label={m('onScreenNow')}>
    <h2 className="clip-kicker">{m('onScreenNow')}</h2>
    <div className="clip-poster">
      <Icon name={song ? 'music' : 'clapperboard'} size={56} />
      {state === 'loading' && <span className="clip-poster-spin" aria-hidden="true"><Icon name="loader-circle" size={26} className="clip-spin" /></span>}
      {state === 'failed' && <div className="clip-poster-error" role="alert"><Icon name="triangle-alert" size={24} />
        <strong>{m(song ? 'failedSong' : 'failed')}</strong><span>{m('failedWhy')}</span></div>}
    </div>
    <div className="clip-line"><strong>{title}</strong>{duration > 0 && <span>{clock(position)} / {clock(duration)}</span>}</div>
    <div className="clip-track" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(position)}
      aria-valuetext={`${clock(position)} / ${clock(duration)}`}><span style={{ width: `${duration ? Math.min(100, position / duration * 100) : 0}%` }} /></div>
    <p className="clip-source">{source}</p>
    {state === 'failed'
      ? <div className="clip-failed">
        <button type="button" className="clip-retry" disabled={disabled} onClick={() => onControl('retry')}><Icon name="refresh-cw" size={16} /> {m('retry')}</button>
        <button type="button" className="clip-button" disabled={disabled} onClick={() => onControl('skip')}>{m('skipShort')}</button>
        <p className="clip-note">{m('failedHint')}</p>
      </div>
      : <>
        <div className="clip-buttons">
          <button type="button" className="clip-button" disabled={disabled} onClick={() => onControl('restart')}><Icon name="rotate-ccw" size={16} /> {m('replay')}</button>
          {state === 'loading'
            ? <button type="button" className="clip-main" disabled aria-busy="true"><Icon name="loader-circle" size={16} className="clip-spin" /> {m('loading')}</button>
            : <button type="button" className="clip-main" disabled={disabled} onClick={() => onControl(playing ? 'pause' : 'play')}>
              <Icon name={playing ? 'pause' : 'play'} size={16} /> {m(playing ? 'pause' : 'play')}</button>}
          <button type="button" className="clip-button" disabled={disabled || state === 'ended'} aria-label={m('forwardLabel')} onClick={() => onControl('forward')}>{m('forward')}</button>
        </div>
        <button type="button" className="clip-skip" disabled={disabled} onClick={() => onControl('skip')}>{m('skip')}</button>
      </>}
  </section>;
}
