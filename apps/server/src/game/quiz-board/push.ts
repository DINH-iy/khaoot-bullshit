import type { QuizBoardPush } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { QUIZ_BOARD_EARLY_MS } from '@party/contracts';
import { readQuizBoard } from './quiz-board.js';

/**
 * What every screen of a room may hear at once after a tap on a quiz board: the buzzers are open, or who was first. The
 * screens still load the room afterwards; this only takes away the wait. Null when there is nothing to hurry for, and
 * never anything only the host may know (a question's text and its answer are not in it).
 */
export async function quizBoardPush(client: PrismaClient, stageRunId: string, revision: number): Promise<QuizBoardPush | null> {
  const run = await client.stageRun.findUnique({ where: { id: stageRunId }, select: { presentation: true, status: true } });
  const state = run?.status === 'ACTIVE' ? readQuizBoard(run.presentation) : null; const question = state?.question;
  if (!state || !question || (state.phase !== 'open' && state.phase !== 'answer')) return null;
  const { last } = state; const until = state.phase === 'answer' ? question.clock?.until : undefined;
  return {
    stageRunId, revision, turn: state.turn, phase: state.phase, out: question.out, buzz: question.buzz ?? null, clock: until ? { until } : null,
    judged: last && last.turn === state.turn && !last.right ? { playerId: last.playerId, seat: last.seat, right: false, points: last.points, ...(last.shielded ? { shielded: true as const } : {}) } : null,
    lockedUntil: question.openedAt ? new Date(Date.parse(question.openedAt) + QUIZ_BOARD_EARLY_MS).toISOString() : null,
  };
}
