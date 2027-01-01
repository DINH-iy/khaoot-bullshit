import { answerIsIn } from '@party/contracts';
import type { GameDefinition } from './definition.js';
import { locateRunStage } from './graph.js';
import { teamContext } from './teams/team-views.js';
import type { Transaction } from './model.js';

/**
 * A player's answer to an open question, when it changed nothing for the other phones but the count and the faces of who
 * answered: they are told that much (`session.progress`) instead of all reading the room again. With 40 phones, every
 * answer made every phone read the whole room, and a burst of answers kept a Raspberry Pi's one busy core full for
 * seconds (load test, 1 Jan 2027).
 *
 * Only for an ordinary question (collect) that players answer alone, open (not closing or revealed), where the answer left
 * the round and the room as they were: not the last answer that starts the closing, not a team's answer. Everything else
 * sends the full notice. What a phone's view of such a question shows is checked by test/database/game/answer-progress.
 */
export type AnswerProgress = { stageRunId: string; submittedCount: number; answeredIds: string[] };

type RunRow = Record<string, unknown> & { id: string; status: string; revealedAt: Date | null; closedAt: Date | null; nodeKey: string; stageKey: string; presentation: unknown; lineupId: string | null };

export const progressRunBefore = (tx: Transaction, stageRunId: string) => tx.stageRun.findUnique({ where: { id: stageRunId } });

export async function answerProgress(tx: Transaction, definition: GameDefinition, before: RunRow | null,
  sessionBefore: { state: unknown; status: string }, sessionId: string): Promise<AnswerProgress | null> {
  if (!before || before.status !== 'ACTIVE' || before.revealedAt || before.closedAt) return null;
  const entry = locateRunStage(definition, before);
  if (entry?.stage.kind !== 'collect') return null;
  const read = await tx.stageRun.findUnique({ where: { id: before.id }, include: { session: { select: { id: true, state: true, status: true } } } });
  if (!read || read.session.id !== sessionId) return null;
  const { session, ...after } = read;
  // The round or the room changed with this answer (the last one starts the closing, a clock moved): the full notice.
  if (JSON.stringify(after) !== JSON.stringify(before) || session.status !== sessionBefore.status
    || JSON.stringify(session.state) !== JSON.stringify(sessionBefore.state)) return null;
  if (await teamContext(tx, after)) return null;
  const submissions = await tx.submission.findMany({ where: { stageRunId: before.id, slotKey: 'answer' }, select: { value: true, playerId: true, teamId: true }, orderBy: { receivedAt: 'asc' } });
  const inRows = submissions.filter(row => answerIsIn(row.value));
  if (!inRows.every(row => row.playerId && !row.teamId)) return null;
  return { stageRunId: before.id, submittedCount: inRows.length, answeredIds: inRows.map(row => row.playerId!) };
}
