import { BRICK_CONTROLS, BrickTraceSchema, brickElapsed, brickField, brickMap, startBrickRun, tickBrickRun, type BrickRun, type BrickSettings } from '@party/contracts';
import { requireGame } from '../../game/errors.js';
import type { ResultJudge } from '../shared/judging.js';

/** Plays a phone's trace again. Null when it could not have been played in the time that passed, or goes on after the run ended. */
function replay(map: readonly string[], input: unknown, elapsedWallMs: number, lives?: number): BrickRun | null {
  const trace = BrickTraceSchema.safeParse(input);
  if (!trace.success) return null;
  if (elapsedWallMs < 0 || brickElapsed(trace.data.length) > elapsedWallMs + 100) return null;
  const run = startBrickRun(map, lives);
  for (const control of trace.data) {
    if (run.remaining === 0 || run.livesLeft === 0) return null;
    tickBrickRun(run, BRICK_CONTROLS.indexOf(control));
  }
  return run.ticks === trace.data.length ? run : null;
}

export function verifiedBrickClear(map: readonly string[], input: unknown, elapsedWallMs: number, lives?: number): number | null {
  const run = replay(map, input, elapsedWallMs, lives);
  return run?.remaining === 0 ? brickElapsed(run.ticks) : null;
}

export const brickRally: ResultJudge = ({ settings, value, at, started }) => {
  const brick = settings as BrickSettings;
  if (value.early) {
    // Not cleared: no time and no place, only the bricks left (page 60). With lives left the player may still go on when
    // the host adds time, so it is not “in” yet (`open`, see answerIsIn).
    const run = replay(brickMap(brick), value.brickTrace, at - started, brick.lives);
    requireGame(run && run.remaining > 0, 'INVALID_SUBMISSION');
    return { value: 0, early: true, bricks: brickField(run), ...(run.livesLeft === 0 ? {} : { open: true }) };
  }
  const elapsed = verifiedBrickClear(brickMap(brick), value.brickTrace, at - started, brick.lives);
  requireGame(elapsed !== null, 'INVALID_SUBMISSION');
  return { value: elapsed };
};
