import { z } from 'zod';
import { GameIdSchema, QuizBoardTurnSchema } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { versionDefinition } from '../definition.js';
import { locateRunStage } from '../graph.js';
import { openBoardMedia } from './quiz-board.js';

const Round = z.object({ sessionId: GameIdSchema, runId: GameIdSchema, turn: z.coerce.number().pipe(QuizBoardTurnSchema) });
/** The library file of the question that is open in this room, asked for by its round; null for any other round. */
export async function boardFile(client: PrismaClient, params: unknown): Promise<string | null> {
  const round = Round.safeParse(params); if (!round.success) return null;
  const run = await client.stageRun.findFirst({ where: { id: round.data.runId, sessionId: round.data.sessionId }, include: { session: { select: { gameVersion: { select: { id: true, definition: true } } } } } });
  if (!run) return null;
  const entry = locateRunStage(versionDefinition(run.session.gameVersion), run);
  return entry ? openBoardMedia(run, entry.stage, round.data.turn) : null;
}
