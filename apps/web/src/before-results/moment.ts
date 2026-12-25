import { useEffect, useState } from 'react';
import type { Stage } from '../results/model.js';

// Between a game and its results (page 63): first a stamp on the game that just closed, then one question. The server says
// when it closed (`closing`), so every screen shows the same moment, also one that opens later.

export type Closing = NonNullable<Stage['closing']>;
/** How long the stamp lies on the game. */
export const STAMP_MS = 1000;
/** With the result this soon there is only the stamp. */
const ONLY_STAMP_MS = 2000;
export type Phase = 'stamp' | 'question' | 'nobody';

/** How far the count is, in milliseconds since the round closed: it stands still while the host holds it or the room is paused. */
export const elapsedOf = (closing: Closing, now: number) => Math.max(0, closing.heldMs ?? now - Date.parse(closing.at));
/** What is on the screen now; null when the result comes at once. Without `revealMs` the host decides, and the question stays. */
export function phaseOf(closing: Closing, now: number): Phase | null {
  if (closing.revealMs === 0) return null; if (closing.nobody) return 'nobody';
  return elapsedOf(closing, now) < STAMP_MS || (closing.revealMs !== undefined && closing.revealMs <= ONLY_STAMP_MS) ? 'stamp' : 'question';
}

/** The moment a closed round is in, on this screen's clock (`offset`: the server's time minus this one's). */
export function useBefore(stage: Stage | null | undefined, offset: number): Phase | null {
  const closing = stage?.closing; const [tick, redraw] = useState(0); const now = Date.now() + offset; const left = closing && closing.heldMs === undefined ? STAMP_MS - elapsedOf(closing, now) : 0;
  useEffect(() => { if (left <= 0) return; const timer = setTimeout(() => redraw(count => count + 1), left + 10); return () => clearTimeout(timer); }, [closing?.at, closing?.heldMs, offset, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return closing ? phaseOf(closing, now) : null;
}
