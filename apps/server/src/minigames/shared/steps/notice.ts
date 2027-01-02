import { isStepMinigame, type StepsView } from '@party/contracts';
import type { PrismaClient } from '../../../generated/prisma/client.js';
import { gameDefinition, minigameRules } from '../../../game/definition.js';
import { locateRunStage } from '../../../game/graph.js';
import { EligibilitySchema } from '../../../game/model.js';
import { teamContext } from '../../../game/teams/team-views.js';
import { readSteps, stepsFor } from './engine.js';

/**
 * A step game's moves told to the phones as their own view of the sides (`room.steps`), instead of every phone reading
 * the whole room (Pi load test, 2 Jan 2027: Hangman, Speed run, Lucky doors and Left or right made most of the rest of
 * the room reads that timed out). Only for a move or a team vote that changed nothing but the sides' progress: no
 * answer (a side that finished), no points, the round's other columns and the room as they were (shared/notice.ts).
 * The host's screen and the shared screen read the room as before. Checked move by move by test/database/game/steps-notice.
 *
 * The sides as each player's view shows them (views.ts), read once for all of them; null if it is not a step game.
 */
export async function stepsViews(client: PrismaClient, stageRunId: string, playerIds: readonly string[]): Promise<Map<string, StepsView> | null> {
  const run = await client.stageRun.findUnique({ where: { id: stageRunId }, include: { session: { select: { gameVersionId: true } } } });
  if (!run) return null;
  const entry = locateRunStage(await gameDefinition(client, run.session.gameVersionId), run);
  if (entry?.stage.kind !== 'minigame') return null;
  const rules = minigameRules(entry.stage); if (!isStepMinigame(rules.game)) return null;
  const eligible = EligibilitySchema.safeParse(run.eligibility);
  const read = await readSteps(client as never, run, rules as Parameters<typeof readSteps>[2], await teamContext(client as never, run), eligible.success ? eligible.data.playerIds : []);
  return new Map(playerIds.map(playerId => [playerId, stepsFor(read, { playerId, host: false, revealed: Boolean(run.revealedAt) })]));
}
