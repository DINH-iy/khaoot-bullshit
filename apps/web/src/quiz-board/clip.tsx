import { useRef, useState, type CSSProperties } from 'react';
import type { MediaStatus, QuizBoardView, RoomSnapshot } from '@party/contracts';
import { StageMedia, StageYouTube, type MediaCommand, type MediaReport } from '../room/stage-media.js';
import { u } from '../results/parts.js';

/** The room's side of a clip: this screen's role, the host's last button, and how the clip is doing for the host. */
export interface ClipLink { role: 'host' | 'display'; control: MediaCommand; report: MediaReport | undefined }
type Shown = Pick<NonNullable<QuizBoardView['question']>, 'media' | 'youtube' | 'shows'>;
/** The bars of a song (board screen-a-song). */
const BARS = [90, 150, 230, 120, 280, 190, 260, 140, 220, 100, 180, 240, 130, 200, 110];

/** A question's picture, sound or video on the shared screen: the room's own media stage, in the panel of the board. */
export function Clip({ question, label, state, away, clip }: { question: Shown; label: string; state: RoomSnapshot; /** Somebody answers, or time is up: the sound waits. */ away: boolean; clip: ClipLink | undefined }) {
  // A button the host pressed for the question before this one is not for this one.
  const [since] = useState(clip?.control?.id ?? 0); const control = clip?.control && clip.control.id > since ? clip.control : null; const [now, setNow] = useState<MediaStatus['state']>('loading');
  const send = useRef(clip?.report); send.current = clip?.report; const [report] = useState((): MediaReport => (next, position, duration) => { setNow(next); send.current?.(next, position, duration); });
  const { media, youtube, shows } = question; const paused = away || state.view.status !== 'RUNNING';
  const common = { role: clip?.role ?? 'display' as const, displayConnected: Boolean(state.displayConnected), label, paused, control, ...(clip ? { report } : { preview: true }) };
  if (youtube) return <StageYouTube clip={youtube} {...common} />;
  if (!media) return shows === 'audio' ? <Bars moving={false} /> : null;
  // In the editor the screen cannot be touched, so no player on top of the bars.
  if (media.kind === 'audio' && !clip) return <Bars moving={false} />;
  return <>{media.kind === 'audio' && <Bars moving={now === 'playing' && !paused} />}<StageMedia media={media} {...common} /></>;
}
export const Bars = ({ moving, scale = 1 }: { moving: boolean; scale?: number }) => <span className={`qb-bars${moving ? ' is-moving' : ''}`} aria-hidden="true">{BARS.map((height, index) =>
  <i key={index} style={{ height: u(height * scale), width: u(28 * scale), '--w': `${-(index * .17 % 1).toFixed(2)}s` } as CSSProperties} />)}</span>;
