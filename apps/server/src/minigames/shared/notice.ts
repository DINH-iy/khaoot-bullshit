import type { StageRun } from '../../generated/prisma/client.js';

/**
 * Whether a minigame move changed nothing of its round but that part of its play (`presentation.minigame[part]`:
 * Draw together's table, a step game's sides): then the phones are told that part as their own view shows it, instead
 * of every phone reading the whole room (draw-together/notice.ts, steps/notice.ts; a quiz board's command says so
 * itself, game/quiz-board/notice.ts). Both runs as the database holds them (same columns, same types).
 */
export function onlyPlayChanged(before: StageRun | null, after: StageRun | null, part: 'together' | 'steps'): boolean {
  if (!before || !after || before.id !== after.id) return false;
  const rest = (run: StageRun) => {
    const presentation = (run.presentation ?? {}) as { minigame?: Record<string, unknown> };
    const { [part]: _part, ...minigame } = presentation.minigame ?? {};
    // The round's time may change too (a step that goes on sets a new one): the notice carries it (`clock`).
    const { deadlineAt: _deadline, pausedRemainingMs: _paused, ...columns } = run;
    return JSON.stringify({ ...columns, presentation: { ...presentation, minigame } });
  };
  const has = (run: StageRun) => Boolean((run.presentation as { minigame?: object } | null)?.minigame);
  return has(before) && has(after) && rest(before) === rest(after);
}
