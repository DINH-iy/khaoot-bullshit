import type { StageRun } from '../../generated/prisma/client.js';

/** A round's play the phones can be told on its own: Draw together's table and a step game's sides (in `minigame`), a quiz board. */
export type PlayPart = 'together' | 'steps' | 'quizBoard';

/**
 * Whether a move changed nothing of its round but that part of its play: then the phones are told that part as their
 * own view shows it, instead of every phone reading the whole room (draw-together/notice.ts, steps/notice.ts,
 * game/quiz-board/notice.ts). Both runs as the database holds them (same columns, same types).
 */
export function onlyPlayChanged(before: StageRun | null, after: StageRun | null, part: PlayPart): boolean {
  if (!before || !after || before.id !== after.id) return false;
  const rest = (run: StageRun) => {
    const presentation = (run.presentation ?? {}) as { minigame?: Record<string, unknown>; quizBoard?: unknown };
    // A quiz board keeps its answers beside the board too (`quizBoardAnswers`, for the results afterwards).
    if (part === 'quizBoard') { const { quizBoard: _board, quizBoardAnswers: _answers, ...others } = presentation as Record<string, unknown>; return JSON.stringify({ ...run, presentation: others }); }
    const { [part]: _part, ...minigame } = presentation.minigame ?? {};
    return JSON.stringify({ ...run, presentation: { ...presentation, minigame } });
  };
  const has = (run: StageRun) => { const presentation = run.presentation as { minigame?: object; quizBoard?: object } | null; return Boolean(part === 'quizBoard' ? presentation?.quizBoard : presentation?.minigame); };
  return has(before) && has(after) && rest(before) === rest(after);
}
