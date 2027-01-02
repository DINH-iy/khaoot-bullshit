import type { QuizBoardView } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { gameDefinition } from '../definition.js';
import { locateRunStage } from '../graph.js';
import { teamContext } from '../teams/team-views.js';
import { quizBoardView, type BoardReads } from './quiz-board.js';

/**
 * A quiz board's player moves (a buzz, an answer when everybody answers, a bet, a pick) told to the phones as their own
 * board (`room.quiz-board`), instead of every phone reading the whole room after every one of them (Pi load test,
 * 2 Jan 2027: everybody answers p50 0.9 s, up to 2.9 s with 40 phones). Only when nothing but the board changed: no
 * points, the round's other columns and the room as they were (minigames/shared/notice.ts). The host's screen and the
 * shared screen read the room as before. Checked move by move by test/database/game/quiz-board-notice.
 *
 * Each player's board as their view shows it (views.ts), read once for all of them; null if it is not a quiz board.
 */
export async function boardViews(client: PrismaClient, stageRunId: string, playerIds: readonly string[]): Promise<Map<string, QuizBoardView> | null> {
  const run = await client.stageRun.findUnique({ where: { id: stageRunId }, include: { session: { select: { gameVersionId: true } } } });
  if (!run) return null;
  const entry = locateRunStage(await gameDefinition(client, run.session.gameVersionId), run);
  if (entry?.stage.kind !== 'quizboard') return null;
  const context = await teamContext(client as never, run); const reads: BoardReads = {}; const views = new Map<string, QuizBoardView>();
  for (const playerId of playerIds) { const view = await quizBoardView(client as never, run, entry.stage, { playerId, fullHost: false }, context, reads); if (!view) return null; views.set(playerId, view); }
  return views;
}
