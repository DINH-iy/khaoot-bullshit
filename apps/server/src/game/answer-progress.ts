import { answerIsIn, SubmissionValueSchema, type SubmissionValue } from '@party/contracts';
import type { GameDefinition } from './definition.js';
import { locateRunStage } from './graph.js';
import { teamContext } from './teams/team-views.js';
import type { Transaction } from './model.js';
import type { AllInRead } from './auto-close.js';

/**
 * A player's answer to an open question, when it changed nothing for the other phones but the count and the faces of who
 * answered: they are told that much (`session.progress`) instead of all reading the room again. With 40 phones, every
 * answer made every phone read the whole room, and a burst of answers kept a Raspberry Pi's one busy core full for
 * seconds (load test, 1 Jan 2027).
 *
 * Only for a question, vote or guess (COUNTED_KINDS) that players answer alone, open (not closing or revealed), where the answer left
 * the round and the room as they were: not the last answer that starts the closing, not a team's answer. Everything else
 * sends the full notice. What a phone's view of such a question shows is checked by test/database/game/answer-progress.
 */
/**
 * Scenes whose answers show nothing but the count (and who is in) until the reveal: a question (collect), a vote, a
 * guess at Who wrote this?, Quiz about a player and Most likely to…. Not a party choice (it can show live counts), a
 * minigame, a duel or a challenge. Checked for every built-in game by test/database/game/answer-progress.
 */
const COUNTED_KINDS: ReadonlySet<string> = new Set(['collect', 'vote', 'whowrote', 'aboutplayer', 'mostlikely']);
/**
 * Minigames whose running view shows nobody else's result, only who is done: a tap race's 40 results at the same moment
 * were 40 full notices. Not the games whose view shows others' results or shares (a team's pins, roulette's bets, lucky
 * doors' points), nor step and team games. The answering phone still reads its own result (the view changes it before
 * the reveal in some games). Checked one by one by test/database/game/answer-progress.
 */
export const COUNTED_MINIGAMES: ReadonlySet<string> = new Set(['tap-race', 'stop-clock', 'heads-or-tails', 'count-the-dots', 'match-the-angle', 'cut-the-line', 'reaction', 'perfect-circle', 'where-in-the-world']);
const counted = (stage: { kind: string; game?: string }) => COUNTED_KINDS.has(stage.kind) || (stage.kind === 'minigame' && COUNTED_MINIGAMES.has(stage.game ?? ''));
export type AnswerProgress = { stageRunId: string; submittedCount: number; answeredIds: string[] };
/** The answering phone's own part: its answer as its view shows it (views.ts ownSubmission), told with the count. */
export type OwnAnswer = { id: string; value: SubmissionValue };
export type ClockChange = { stageRunId: string; deadlineAt: string | null; pausedRemainingMs: number | null };

/**
 * The host's round commands (more time, close, reveal, next) mean the same when only players' answers came in after the
 * revision the host saw, answers that changed nothing but the count: they are taken, not refused. Before, every answer
 * raised the revision, so during an answer burst the host's +10 s was refused again and again (load test, 1 Jan 2027).
 * Anything else in between still refuses, the last answer in too (it starts the closing: the host's close would then be
 * refused as a wrong state instead of the usual new-revision retry). Such an answer is the one that was told to the
 * players as the count only (service.ts, `session.progress`); a revision without that notice counts as other.
 */
const ANSWERS_DO_NOT_MATTER = new Set(['stage.timer', 'stage.close', 'stage.reveal', 'stage.advance']);
const MAX_ANSWERS_BETWEEN = 500;
export async function onlyAnswersSince(tx: Transaction, session: { id: string; revision: number }, command: { type: string; expectedRevision?: number }) {
  const seen = command.expectedRevision;
  if (!ANSWERS_DO_NOT_MATTER.has(command.type) || seen === undefined || seen >= session.revision || session.revision - seen > MAX_ANSWERS_BETWEEN) return false;
  const between = await tx.outboxEvent.findMany({ where: { sessionId: session.id, revision: { gt: seen }, audience: 'PLAYER' }, select: { revision: true, type: true } });
  return new Set(between.map(row => row.revision)).size === session.revision - seen && between.every(row => row.type === 'session.progress');
}

/**
 * The host's more (or less) time on an open question: the other screens' phones take the new end, the rest of their view
 * stays (checked by test/database/game/answer-progress). Only for a running room and a round that changed nothing else.
 */
export async function clockChange(tx: Transaction, definition: GameDefinition, before: RunRow | null,
  sessionBefore: { state: unknown; status: string }, sessionId: string): Promise<ClockChange | null> {
  if (!before || before.status !== 'ACTIVE' || before.revealedAt || before.closedAt || sessionBefore.status !== 'RUNNING') return null;
  const kind = locateRunStage(definition, before)?.stage.kind; if (!kind || !COUNTED_KINDS.has(kind)) return null;
  const read = await tx.stageRun.findUnique({ where: { id: before.id }, include: { session: { select: { id: true, state: true, status: true } } } });
  if (!read || read.session.id !== sessionId) return null;
  const { session, ...after } = read;
  const rest = (run: Record<string, unknown>) => { const { deadlineAt: _d, pausedRemainingMs: _p, ...others } = run; return JSON.stringify(others); };
  if (rest(after) !== rest(before) || session.status !== sessionBefore.status || JSON.stringify(session.state) !== JSON.stringify(sessionBefore.state)) return null;
  if (!after.deadlineAt || (before.deadlineAt === null) !== (after.deadlineAt === null)) return null;
  return { stageRunId: before.id, deadlineAt: after.deadlineAt.toISOString(), pausedRemainingMs: after.pausedRemainingMs };
}

type RunRow = Record<string, unknown> & { id: string; status: string; revealedAt: Date | null; closedAt: Date | null; nodeKey: string; stageKey: string; presentation: unknown; lineupId: string | null };

/** The room's latest run, the only one that takes commands (commands.ts): read once, for the command too (applyCommand's latestRun). */


export const progressRunBefore = (tx: Transaction, sessionId: string) => tx.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' } });

/** `known`: the round and its answers as auto-close.ts just read them after this answer, and the room as the command left it (service.ts): not read again. */
export async function answerProgress(tx: Transaction, definition: GameDefinition, before: RunRow | null,
  sessionBefore: { state: unknown; status: string }, sessionId: string, submissionId: string | null, known?: (AllInRead & { session: { id: string; state: unknown; status: string } }) | null): Promise<(AnswerProgress & { own: OwnAnswer | null }) | null> {
  if (!before || before.status !== 'ACTIVE' || before.revealedAt || before.closedAt) return null;
  const entry = locateRunStage(definition, before);
  if (!entry || !counted(entry.stage)) return null;
  const reuse = known && known.stage.id === before.id ? known : null;
  const read = reuse
    ? { ...reuse.stage, session: reuse.session }
    : await tx.stageRun.findUnique({ where: { id: before.id }, include: { session: { select: { id: true, state: true, status: true } } } });
  if (!read || read.session?.id !== sessionId) return null;
  const { session, ...after } = read;
  // The round or the room changed with this answer (the last one starts the closing, a clock moved): the full notice.
  if (JSON.stringify(after) !== JSON.stringify(before) || session.status !== sessionBefore.status
    || JSON.stringify(session.state) !== JSON.stringify(sessionBefore.state)) return null;
  if (await teamContext(tx, after)) return null;
  const submissions = reuse?.answers ?? await tx.submission.findMany({ where: { stageRunId: before.id, slotKey: 'answer' }, select: { id: true, value: true, playerId: true, teamId: true }, orderBy: { receivedAt: 'asc' } });
  const inRows = submissions.filter(row => answerIsIn(row.value));
  if (!inRows.every(row => row.playerId && !row.teamId)) return null;
  const mine = submissionId ? submissions.find(row => row.id === submissionId) : undefined;
  const value = mine ? SubmissionValueSchema.safeParse(mine.value) : null;
  return { stageRunId: before.id, submittedCount: inRows.length, answeredIds: inRows.map(row => row.playerId!), own: mine && value?.success && entry.stage.kind !== 'minigame' ? { id: mine.id, value: value.data } : null };
}
