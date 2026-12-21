import type { StageDefinition } from '../definition.js';
import type { Transaction } from '../model.js';
import type { Award } from '../teams/teams.js';

/** The judgment that counts for each judged player of a round: rows are never edited, a change replaces (page 40). */
export interface CurrentJudgment { id: string; playerId: string; amountMilli: bigint }

export async function currentJudgments(tx: Transaction, stageRunId: string): Promise<CurrentJudgment[]> {
  const rows = await tx.stageJudgment.findMany({ where: { stageRunId }, select: { id: true, playerId: true, amountMilli: true, replacesId: true }, orderBy: { playerId: 'asc' } });
  const replaced = new Set(rows.flatMap(row => row.replacesId ? [row.replacesId] : []));
  return rows.filter(row => !replaced.has(row.id)).map(({ id, playerId, amountMilli }) => ({ id, playerId, amountMilli }));
}

/**
 * Whether a judgment can still change (page 40): a challenge until its reveal; a writing, upload or drawing round,
 * judged after its reveal, while it is on screen. Before page 40 a judgment was final.
 */
export const judgmentOpen = (run: { revealedAt: Date | null }, stage: StageDefinition) => stage.kind !== 'challenge' || !run.revealedAt;

/**
 * The points an earlier judgment gave (its award key, and the keys a change or an undo derived from it), taken back
 * with REVERSAL entries: the ledger keeps both, the totals follow the new judgment.
 */
export async function takeBack(tx: Transaction, stageRunId: string, awardKey: string, commandId: string): Promise<Award[]> {
  const earlier = await tx.scoreEntry.findMany({ where: { stageRunId, kind: 'AWARD', awardKey: { startsWith: awardKey }, corrections: { none: { kind: 'REVERSAL' } } }, orderBy: { awardKey: 'asc' } });
  return earlier.filter(given => given.awardKey === awardKey || given.awardKey.startsWith(`${awardKey}:`)).map(given => ({
    ...(given.recipientPlayerId ? { playerId: given.recipientPlayerId } : { teamId: given.recipientTeamId! }), ...(given.lineupId ? { lineupId: given.lineupId } : {}),
    amountMilli: -given.amountMilli, stageRunId, awardKey: `rejudge:${given.id}:${commandId}`, reason: 'Host judgment changed', kind: 'REVERSAL', reversesEntryId: given.id }));
}
