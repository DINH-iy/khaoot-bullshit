import { useLook, useText } from '../presentation/look.js';
import { useEffect, useRef, useState } from 'react';
import { translate, type TextKeyOf } from '../i18n/texts.js';
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
import './stage-timer.css';
import { TimeFill } from './time-fill.js';
import type { RoomSnapshot, TimerStyle } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export function formatRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
/** A clock corrected by less than this waits for the time to catch up; a bigger correction is shown. */
const BACKWARD_MS = 1500;
/**
 * The next time left to show. The estimate of the server's clock gets a little better with every heartbeat; within one
 * deadline such a correction must never make the time go up again (the bar would jump back).
 */
export const nextLeft = (shown: number | null, left: number | null) => shown !== null && left !== null && left > shown && left - shown < BACKWARD_MS ? shown : left;
/**
 * Nominal time left on the server clock, or null when the stage has no limit.
 * `clockOffset` is server time minus this device's time, so a wrong phone
 * clock cannot shorten or lengthen what the player sees.
 */
export function useRemaining(stage: Stage | null | undefined, clockOffset: number): number | null {
  const deadline = stage?.deadlineAt ? Date.parse(stage.deadlineAt) : null;
  const read = () => deadline === null ? null : Math.max(0, deadline - (Date.now() + clockOffset));
  // Kept with its deadline: a step that just got a new clock must never show, or act on, what was left of the old one.
  const [shown, setShown] = useState(() => ({ deadline, left: read() }));
  useEffect(() => {
    const tick = () => setShown(old => ({ deadline, left: old.deadline === deadline ? nextLeft(old.left, read()) : read() }));
    tick();
    if (deadline === null) return;
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline, clockOffset]);
  if (stage?.pausedRemainingMs != null) return stage.pausedRemainingMs;
  return shown.deadline === deadline ? shown.left : read();
}
/** The last seconds: the clock pulses red, and flashes red once time is up. */
export const ENDING_MS = 5000;
/** The whole of a stage's timer: the scene's own length, or more when the host added time (the most ever left). */
export function useTimerTotal(stage: Stage, remaining: number | null): number {
  const longest = useRef<{ id: string; ms: number }>({ id: '', ms: 0 });
  if (longest.current.id !== stage.id) longest.current = { id: stage.id, ms: 0 };
  if (remaining !== null) longest.current.ms = Math.max(longest.current.ms, remaining);
  return Math.max(stage.timerMs ?? 0, longest.current.ms, 1);
}
export function StageTimer({ stage, remaining }: { stage: Stage; remaining: number | null }) {
  const t = useText(); const { theme } = useLook();
  const total = useTimerTotal(stage, remaining);
  if (stage.status !== 'ACTIVE' && !stage.deadlineAt && stage.pausedRemainingMs === null) return null;
  const paused = stage.pausedRemainingMs !== null;
  return <TimerReadout style={stage.sharedTimerStyle ?? theme.timerStyle} remaining={remaining}
    total={total} paused={paused} showNumbers={theme.timerShowNumbers}
    clockwise={theme.timerTurn !== 'counterclockwise'} text={t} live />;
}

type TimerText = (key: 'timer.none' | 'timer.paused' | 'timer.left' | 'timer.up', values?: { time: string }) => string;

export const timerShowsNumbers = (style: TimerStyle, showNumbers?: boolean) =>
  style === 'digits' || (showNumbers ?? style !== 'clock');

/** The same countdown face in the editor, rehearsal and live room. */
export function TimerReadout({ style, remaining, total, clockwise, text, showNumbers, paused = false, live = false, rehearsal = false, reserveLabelSpace = false }: {
  style: TimerStyle; remaining: number | null; total: number; clockwise: boolean; text: TimerText;
  showNumbers?: boolean | undefined; paused?: boolean; live?: boolean; rehearsal?: boolean; reserveLabelSpace?: boolean;
}) {
  const up = remaining === 0 && !paused;
  const ending = (live || rehearsal) && remaining !== null && remaining <= ENDING_MS && !paused;
  const time = remaining === null ? '' : formatRemaining(remaining);
  const label = remaining === null ? text('timer.none') : paused ? text('timer.paused', { time }) : up ? text('timer.up') : text('timer.left', { time });
  const kind = remaining === null ? 'digits' : style;
  const numbers = timerShowsNumbers(kind, showNumbers);
  // The numeric readout provides the accessible timer for every face.
  return <p className={`timer ${kind === 'clock' ? 'timer-as-clock' : `timer-${kind}`}${ending ? ' timer-ending' : ''}${numbers ? ' timer-with-numbers' : ''}`}
    title={kind === 'clock' && showNumbers === undefined ? label : undefined}>
    {remaining !== null && <TimerGraphic style={kind} left={remaining} total={total} ending={ending} up={up} paused={paused} clockwise={clockwise} live={live || rehearsal} />}
    <span role={live || rehearsal ? 'timer' : undefined} aria-label={live ? x('timeLeft') : undefined}
      className={numbers ? 'timer-text' : 'visually-hidden'}>{numbers && reserveLabelSpace ? <span className="timer-label-space">
        <span aria-hidden="true" data-label={text('timer.left', { time: formatRemaining(total) })} />
        <span aria-hidden="true" data-label={text('timer.up')} />
        <span>{label}</span>
      </span> : label}</span>
    {live && numbers && remaining !== null && remaining > 0 && !paused && <span className="timer-short" aria-hidden="true">{time}</span>}
    {live && <span className="visually-hidden" role="status">{up ? x('timeUp') : ''}</span>}
  </p>;
}

const remainingShare = (left: number, total: number) => Math.max(0, Math.min(1, left / Math.max(total, 1)));

export function TimerGraphic({ style, left, total, ending, up, paused = false, clockwise = true, live = false }: {
  style: TimerStyle; left: number; total: number; ending: boolean; up: boolean; paused?: boolean; clockwise?: boolean; live?: boolean;
}) {
  if (style === 'digits') return null;
  if (style === 'clock') return <ClockFace left={left} total={total} ending={ending} up={up} paused={paused} clockwise={clockwise} />;
  const share = remainingShare(left, total);
  const status = paused ? ' paused' : up ? ' up' : ending ? ' ending' : '';
  if (style === 'ring') return <svg className={`timer-graphic timer-ring-face${status}`} viewBox="0 0 32 32" aria-hidden="true">
    <circle className="timer-ring-track" cx="16" cy="16" r="13" />
    <circle className="timer-ring-fill" cx="16" cy="16" r="13" pathLength="1" strokeDasharray={`${share} 1`}
      style={{ transform: clockwise ? 'rotate(-90deg) scaleY(-1)' : 'rotate(-90deg)', opacity: share === 0 ? 0 : undefined }} />
  </svg>;

  const count = style === 'segments' ? 8 : 1;
  return <span className={`timer-graphic timer-track timer-track-${style}${status}`} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <span key={index} className="timer-track-cell">
      {/* Segments empty one after the other, so only the whole bar runs as one movement. */}
      <TimeFill className="timer-track-fill" share={Math.max(0, Math.min(1, share * count - index))} left={left} running={live && count === 1 && !paused} />
    </span>)}
  </span>;
}

/**
 * A round clock: the coloured slice is the time left, the empty rest is time gone. Time runs out from the top,
 * clockwise like a clock hand (or the other way). In the last seconds the slice pulses red; when time is up the
 * empty clock flashes red. Shown instead of the numbers when the look asks for it.
 */
export function ClockFace({ left, total, ending, up, paused = false, clockwise = true }: { left: number; total: number; ending: boolean; up: boolean; paused?: boolean; clockwise?: boolean }) {
  const share = remainingShare(left, total);
  const r = 13; const point = (turn: number) => `${(16 + r * Math.sin(turn * 2 * Math.PI)).toFixed(2)} ${(16 - r * Math.cos(turn * 2 * Math.PI)).toFixed(2)}`;
  const large = share > .5 ? 1 : 0;
  // Clockwise: the gone part grows clockwise from the top, so what is left runs from the hand on to the top.
  const slice = share >= .999 ? null : clockwise ? `M16 16 L${point(1 - share)} A${r} ${r} 0 ${large} 1 16 ${16 - r} Z` : `M16 16 L16 ${16 - r} A${r} ${r} 0 ${large} 1 ${point(share)} Z`;
  return <svg className={`timer-clock${ending ? ' ending' : ''}${up ? ' up' : ''}${paused ? ' paused' : ''}`} viewBox="0 0 32 32" aria-hidden="true">
    <circle className="timer-clock-face" cx="16" cy="16" r="15" />
    {share > 0 && (slice ? <path className="timer-clock-slice" d={slice} /> : <circle className="timer-clock-slice" cx="16" cy="16" r={r} />)}
    <circle className="timer-clock-hub" cx="16" cy="16" r="2.2" />
  </svg>;
}
