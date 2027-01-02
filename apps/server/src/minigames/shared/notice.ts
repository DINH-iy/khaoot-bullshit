import type { StageRun } from '../../generated/prisma/client.js';
import { readMinigameRun } from './rules.js';

/**
 * Whether a move changed nothing of its round but one part of the minigame's play (`presentation.minigame[part]`):
 * then the phones are told that part as their own view shows it, instead of every phone reading the whole room
 * (draw-together/notice.ts, steps/notice.ts). Both runs as the database holds them (same columns, same types).
 */
export function onlyMinigamePartChanged(before: StageRun | null, after: StageRun | null, part: 'together' | 'steps'): boolean {
  if (!before || !after || before.id !== after.id || !readMinigameRun(before.presentation)) return false;
  const rest = (run: StageRun) => {
    const presentation = (run.presentation ?? {}) as { minigame?: Record<string, unknown> };
    const { [part]: _part, ...minigame } = presentation.minigame ?? {};
    return JSON.stringify({ ...run, presentation: { ...presentation, minigame } });
  };
  return rest(before) === rest(after);
}
