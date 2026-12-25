import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Mode = Stage['resultCards'];

/** The longest a video's card stays on screen in a timed show (owner, 23 Dec 2026: a video plays once, at most a minute). */
export const VIDEO_CARD_MAX_MS = 60_000;
/** A short pause after a video ends before the next card slides in. */
const AFTER_VIDEO_MS = 800;

/**
 * How long each card stays in a show that moves on by itself (page 41): the scene's seconds per card, and a video's card
 * as long as the video (at most a minute, never shorter than the other cards). The phone measured the video's length
 * when it was sent; an older upload without one keeps the scene's seconds.
 */
export function cardLengths(mode: Mode, videoLengths: readonly (number | undefined)[]): number[] {
  const interval = typeof mode?.mode === 'number' ? mode.mode * 1000 : 0;
  return videoLengths.map(length => length ? Math.max(interval, Math.min(VIDEO_CARD_MAX_MS, length + AFTER_VIDEO_MS)) : interval);
}

/** The card on show `elapsed` ms after the show began; how many there are once the last one has had its time (the result follows). */
export function cardAt(lengths: readonly number[], elapsed: number): number {
  let start = 0;
  for (let index = 0; index < lengths.length; index++) { start += lengths[index]!; if (elapsed < start) return index; }
  return lengths.length;
}

/** When the card after the one on show starts, counted from the show's start (null: the last card has been). The last one's end counts too. */
function nextStart(lengths: readonly number[], elapsed: number): number | null {
  let start = 0;
  for (const length of lengths) { start += length; if (elapsed < start) return start; }
  return null;
}

/**
 * Which result card shows now: the host's step, or the time since the show began in a timed show (every screen counts
 * from the same server moment, so they agree). After the last card it is how many cards there are: the round's result. `lengths` is each card's time (cardLengths).
 */
export function useCardIndex(mode: Mode, lengths: readonly number[], offset: number): number {
  const [time, setTime] = useState(() => Date.now());
  const key = lengths.join(',');
  useEffect(() => {
    if (!mode || typeof mode.mode !== 'number') return;
    const start = Date.parse(mode.revealedAt); let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = Date.now(); setTime(now);
      const next = nextStart(lengths, Math.max(0, now + offset - start));
      if (next !== null) timer = setTimeout(schedule, Math.max(30, start + next - now - offset));
    };
    schedule(); return () => clearTimeout(timer);
  }, [mode?.mode, mode?.revealedAt, offset, key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mode || !lengths.length) return 0;
  if (mode.mode === 'manual') return Math.min(lengths.length, mode.index);
  return cardAt(lengths, Math.max(0, time + offset - Date.parse(mode.revealedAt)));
}

/** A length as the board writes it: 0:12, 1:05. */
export const clock = (ms: number) => { const seconds = Math.round(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
