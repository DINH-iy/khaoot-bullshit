import type { GameSession, StageRun } from '../generated/prisma/client.js';
import type { GameDefinition } from './definition.js';
import { locateRunStage } from './graph.js';
import { EligibilitySchema, type Transaction } from './model.js';
import { readRoute } from './routes/routes.js';
import { readForming, teamContext } from './teams/teams.js';
import { ACCEPTANCE_GRACE_MS, remainingMs, SETTLE_MS, timerColumns } from './timing.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import { answerIsIn, isStepMinigame } from '@party/contracts';

/** How long after the last answer the round closes unless the room sets another delay, so everyone sees "all in" before the result. */
export const ALL_IN_CLOSE_MS = 3000;

/**
 * When everyone who can answer has answered, the round ends in about three
 * seconds instead of waiting for its timer (or for the host, in an untimed
 * round). It shortens the timer, which every screen shows, and the normal
 * timed closing does the rest; the host can still add time. A room setting
 * (`autoClose`, on by default) turns it off.
 *
 * Returns the round and its answers as it read them when it left the round as it was, for answer-progress.ts to use
 * instead of reading them again (two trips less for every answer); null when it read nothing or changed the round.
 */
export interface AllInRead { stage: StageRun; answers: { id: string; value: unknown; playerId: string | null; teamId: string | null }[] }
export async function closeSoonWhenAllIn(tx: Transaction, session: GameSession, definition: GameDefinition, stageRunId: string, now: Date): Promise<AllInRead | null> {
  const settings = session.state as { autoClose?: unknown; autoCloseSeconds?: unknown } | null;
  if (settings?.autoClose === false) return null;
  const seconds = settings?.autoCloseSeconds; const delay = typeof seconds === 'number' && Number.isInteger(seconds) && seconds >= 1 && seconds <= 30 ? seconds * 1000 : ALL_IN_CLOSE_MS;
  const stage = await tx.stageRun.findUnique({ where: { id: stageRunId } });
  if (!stage || stage.status !== 'ACTIVE' || readForming(stage.presentation)) return null;
  const entry = locateRunStage(definition, stage);
  if (!entry || ['info', 'scoreboard', 'answers', 'challenge', 'teams', 'quizboard'].includes(entry.stage.kind)) return null;
  // Who still has to answer: each eligible player, or each team when its captain answers for it, or the route's voters.
  const eligible = EligibilitySchema.safeParse(stage.eligibility); if (!eligible.success) return null;
  const context = await teamContext(tx, stage);
  const needed = entry.stage.kind === 'route' ? readRoute(stage.presentation).voterKeys.length
    // A step game in a team round: each team finishes once (its result is written when it is done).
    : context && (context.answers === 'captain' || (entry.stage.kind === 'minigame' && isStepMinigame(entry.stage.game))) ? new Set(eligible.data.playerIds.map(id => context.teamOf.get(id)).filter(Boolean)).size
    : eligible.data.playerIds.length;
  // A map pin that is only dropped (not locked in) is not “in” yet (page 48).
  const answers = await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { id: true, value: true, playerId: true, teamId: true }, orderBy: { receivedAt: 'asc' } });
  const answered = answers.filter(row => answerIsIn(row.value)).length;
  if (needed === 0 || answered < needed) return { stage, answers };
  // A deadline that closes the round ALL_IN_CLOSE_MS from now, after the usual grace for answers in flight.
  const dots = entry.stage.kind === 'minigame' && entry.stage.game === 'count-the-dots' ? readMinigameRun(stage.presentation)?.dots : undefined;
  const viewingLeft = dots ? Date.parse(dots.guessAt) - now.getTime() : 0;
  const wanted = Math.max(1, viewingLeft, delay - ACCEPTANCE_GRACE_MS - SETTLE_MS);
  const current = remainingMs(stage, now);
  if (current !== null && current <= wanted) return { stage, answers };
  await tx.stageRun.update({ where: { id: stage.id }, data: timerColumns(wanted, false, now) });
  return null;
}
