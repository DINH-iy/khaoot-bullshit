import { useEffect, useState } from 'react';
import type { Stage } from './model.js';
import { duelMatch, duelOver } from './rounds/duel.js';

/** How long the table plays the last shot back (as head-to-head/eight-ball/playback.ts), with the ball dropping into its pocket. */
const shotMs = (frames: number) => frames < 2 ? 0 : Math.min((frames - 1) * 1000 / 15, 4600) + 300;
/** How long the last move stays on the shared screen before the result: a pool shot rolls out, any other move is seen for a moment, nothing when somebody gave up. */
export function lastMoveMs(stage: Stage): number {
  const view = stage.duel && duelMatch(stage.duel); if (!view?.outcome || (view.outcome.kind === 'win' && view.outcome.reason === 'resigned')) return 0;
  return view.board.game === 'eight-ball' ? shotMs(view.board.motion.length) + 1000 : 1600;
}
/** Whether a decided duel's result may come: once its last move has been seen. A screen that opens later shows it at once. */
export function useDuelDone(stage: Stage | null | undefined): boolean {
  const over = stage?.kind === 'duel' && duelOver(stage) ? stage.id : null; const [done, setDone] = useState<string | null>(over);
  useEffect(() => { if (!over || done === over) return; const timer = setTimeout(() => setDone(over), stage ? lastMoveMs(stage) : 0); return () => clearTimeout(timer); }, [over, done]); // eslint-disable-line react-hooks/exhaustive-deps
  return over !== null && done === over;
}
