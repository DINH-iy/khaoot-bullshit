import { createHash } from 'node:crypto';
import { z } from 'zod';
import { CommandReceiptSchema, GameIdSchema, UNDO_SECONDS, type GameCommand, type UndoStep } from '@party/contracts';
import type { GameSession, PrismaClient, StageRun } from '../generated/prisma/client.js';
import { requireGame } from './errors.js';
import { actorKey, type Transaction, type TrustedActor } from './model.js';
import { remainingMs, timerColumns } from './timing.js';
import type { Award } from './teams/teams.js';

/**
 * Undo for the host's three big steps (canvas page 16: “Answers closed · Undo”). A step that can be taken back stores,
 * with its command, what it changed; `stage.undo` puts exactly that back. Allowed for the latest step only, within the
 * toast's time (plus a little for a slow connection), and only while nothing else happened in the room since: no
 * answer, no other host action. Points the step gave are taken back with new REVERSAL entries; history is never edited.
 */

/** The toast shows UNDO_SECONDS; an Undo pressed at the last moment on a slow connection still counts. */
export const UNDO_GRACE_MS = 4000;
const STEP_OF: Record<string, UndoStep> = { 'stage.close': 'close', 'stage.reveal': 'reveal', 'stage.advance': 'next' };
/** What does not move the room on (a player's new look, the animation between scenes), so it does not end the chance to undo. */
const QUIET = ['player.look', 'nextScene.skip', 'nextScene.another'];

const StepUndoSchema = z.object({
  formatVersion: z.literal(1),
  /** When the step was received (server time): the window runs from here. */
  at: z.string().datetime(),
  stageRunId: GameIdSchema,
  /** The stage as it was before the step. An open stage keeps the time it had left; a closed one its timer columns. */
  before: z.object({ status: z.enum(['ACTIVE', 'CLOSED']), closedAt: z.string().datetime().nullable(), remainingMs: z.number().int().min(0).nullable(),
    deadlineAt: z.string().datetime().nullable(), pausedRemainingMs: z.number().int().min(0).nullable() }).strict(),
  /** Stages this step revealed (a vote also reveals the answers it was about). */
  revealed: z.array(GameIdSchema),
  /** The stage Next opened; it is removed again (it has had nothing in it yet). */
  opened: GameIdSchema.nullable(),
  session: z.object({ status: z.enum(['RUNNING', 'PAUSED']), nodeKey: z.string().nullable() }).strict(),
}).strict();
export type StepUndo = z.infer<typeof StepUndoSchema>;

/** What to keep with a step so it can be undone; `stage` and `session` as they were before the step. */
export function stepUndo(stage: StageRun, session: GameSession, now: Date, changed: { revealed: string[]; opened: string | null }): StepUndo | undefined {
  if (session.status !== 'RUNNING' && session.status !== 'PAUSED') return undefined;
  if (stage.status !== 'ACTIVE' && stage.status !== 'CLOSED') return undefined;
  return { formatVersion: 1, at: now.toISOString(), stageRunId: stage.id,
    before: { status: stage.status, closedAt: stage.closedAt?.toISOString() ?? null, remainingMs: stage.status === 'ACTIVE' ? remainingMs(stage, now) : null,
      deadlineAt: stage.deadlineAt?.toISOString() ?? null, pausedRemainingMs: stage.pausedRemainingMs },
    revealed: changed.revealed, opened: changed.opened, session: { status: session.status, nodeKey: session.currentNodeKey } };
}

/** `stage.undo`: puts the room back as it was before the host's latest step. Returns the stage and the reversing entries. */
export async function undoStep(tx: Transaction, session: GameSession, actor: TrustedActor, command: Extract<GameCommand, { type: 'stage.undo' }>, now: Date): Promise<{ stageRunId: string; awards: Award[] }> {
  // The host's own screen only: a phone with delegated controls cannot undo.
  requireGame(actor.role === 'host' && !actor.actingPlayerId, 'FORBIDDEN');
  requireGame(session.status === 'RUNNING' || session.status === 'PAUSED', 'INVALID_STATE');
  const step = await tx.gameCommand.findUnique({ where: { sessionId_actorKey_commandKey: { sessionId: session.id, actorKey: actorKey(actor), commandKey: command.stepCommandId } } });
  requireGame(step && STEP_OF[step.type], 'INVALID_STATE');
  const undo = StepUndoSchema.safeParse(step.undo);
  requireGame(undo.success, 'INVALID_STATE');
  // The latest step only: any later command (an answer, another step, an earlier undo of this one) ends it.
  const { revision } = CommandReceiptSchema.parse(step.result);
  requireGame(await tx.auditEvent.count({ where: { sessionId: session.id, revision: { gt: revision }, commandId: { not: null }, kind: { notIn: QUIET } } }) === 0, 'INVALID_STATE');
  requireGame(now.getTime() <= Date.parse(undo.data.at) + UNDO_SECONDS * 1000 + UNDO_GRACE_MS, 'TOO_LATE');
  const { before, revealed, opened, stageRunId } = undo.data;
  const stage = await tx.stageRun.findFirst({ where: { id: stageRunId, sessionId: session.id } });
  requireGame(stage, 'INVALID_STATE');
  if (opened) {
    // The stage Next opened goes again; nothing may hang on it yet.
    const next = await tx.stageRun.findFirst({ where: { id: opened, sessionId: session.id }, select: { id: true, decision: { select: { id: true } }, _count: { select: { submissions: true, scores: true, judgments: true, assets: true } } } });
    requireGame(next && !next.decision && Object.values(next._count).every(count => count === 0), 'INVALID_STATE');
    requireGame(await tx.stageRun.count({ where: { sessionId: session.id, number: { gt: stage.number + 1 } } }) === 0, 'INVALID_STATE');
    await tx.stageRun.delete({ where: { id: next.id } });
  } else requireGame(await tx.stageRun.count({ where: { sessionId: session.id, number: { gt: stage.number } } }) === 0, 'INVALID_STATE');
  if (revealed.length) await tx.stageRun.updateMany({ where: { sessionId: session.id, id: { in: revealed } }, data: { revealedAt: null } });
  const paused = undo.data.session.status === 'PAUSED';
  // An open stage gets back the time it had left when the step was taken (no time passes while it is closed).
  const timer = before.status === 'ACTIVE' ? timerColumns(before.remainingMs, paused, now)
    : { deadlineAt: before.deadlineAt ? new Date(before.deadlineAt) : null, pausedRemainingMs: before.pausedRemainingMs };
  await tx.stageRun.update({ where: { id: stage.id }, data: { status: before.status, closedAt: before.closedAt ? new Date(before.closedAt) : null, ...timer } });
  await tx.gameSession.update({ where: { id: session.id }, data: { status: undo.data.session.status, currentNodeKey: undo.data.session.nodeKey } });
  // Every point the step gave is taken back by an entry of its own. The key keeps the original's start, so sums over
  // a round's or an answer's keys (verdicts) stay right.
  const given = await tx.scoreEntry.findMany({ where: { sessionId: session.id, commandId: step.id }, orderBy: { awardKey: 'asc' } });
  const awards: Award[] = given.map(entry => ({
    ...(entry.recipientPlayerId ? { playerId: entry.recipientPlayerId } : { teamId: entry.recipientTeamId! }), ...(entry.lineupId ? { lineupId: entry.lineupId } : {}),
    amountMilli: -entry.amountMilli, stageRunId: entry.stageRunId, awardKey: `${entry.awardKey}:undo:${entry.id}`, reason: 'Step undone', kind: 'REVERSAL', reversesEntryId: entry.id }));
  return { stageRunId: stage.id, awards };
}

/**
 * Award keys a stage gives again after its earlier award was taken back by an undo (Reveal, undo, Reveal) get a new
 * key; any other repeat still hits the database's one-award-per-key rule.
 */
export async function freshAwardKeys(tx: Transaction, sessionId: string, given: Award[], commandId: string, keysAreNew = false): Promise<Award[]> {
  const awards = given.map(award => award.awardKey.length > MAX_AWARD_KEY ? { ...award, awardKey: fitAwardKey(award.awardKey) } : award);
  const keys = awards.filter(award => award.kind !== 'REVERSAL').map(award => award.awardKey);
  if (!keys.length || keysAreNew) return awards;
  const reversed = new Set((await tx.scoreEntry.findMany({ where: { sessionId, awardKey: { in: keys }, corrections: { some: { kind: 'REVERSAL' } } }, select: { awardKey: true } })).map(entry => entry.awardKey));
  return reversed.size ? awards.map(award => reversed.has(award.awardKey) ? { ...award, awardKey: fitAwardKey(`${award.awardKey}:again:${commandId}`) } : award) : awards;
}

/** The longest award key the database keeps (score_entries.award_key is varchar(200)). */
export const MAX_AWARD_KEY = 200;
/**
 * An award key that fits the database (owner, 16 Dec 2026: taking back a team's category failed when its key, a team
 * member's key with more added, went past 200 characters). A longer key keeps its start, which lookups by prefix use
 * (`criterion:<stage>:<key>:`), and ends in a hash of the whole key, so two different keys never become the same.
 */
export function fitAwardKey(key: string): string {
  return key.length <= MAX_AWARD_KEY ? key : `${key.slice(0, 150)}~${createHash('sha256').update(key).digest('hex').slice(0, 40)}`;
}

/** For the host's screen: the latest step, if it can still be undone, and until when the toast offers it. */
export async function readUndoOffer(client: PrismaClient, sessionId: string, now = new Date()): Promise<{ commandId: string; step: UndoStep; until: string } | null> {
  const last = await client.auditEvent.findFirst({ where: { sessionId, commandId: { not: null }, kind: { notIn: QUIET } }, orderBy: { revision: 'desc' },
    select: { kind: true, command: { select: { commandKey: true, actorKey: true, undo: true } } } });
  const step = last ? STEP_OF[last.kind] : undefined;
  if (!step || !last?.command?.actorKey.startsWith('host:')) return null;
  const undo = StepUndoSchema.safeParse(last.command.undo);
  if (!undo.success) return null;
  const until = Date.parse(undo.data.at) + UNDO_SECONDS * 1000;
  return until > now.getTime() ? { commandId: last.command.commandKey, step, until: new Date(until).toISOString() } : null;
}
