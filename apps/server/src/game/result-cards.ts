import { SubmissionValueSchema } from '@party/contracts';
import { ballotTally } from './scoring/ballot.js';
import { VotePresentationSchema, type Transaction } from './model.js';
import type { StageDefinition } from './definition.js';

/**
 * The host's marks on a revealed round's result cards (page 40, stage.resultCard): skipped cards stay out of the
 * one-by-one show, hidden cards never reach the room (screen and phones, one by one or all at once), and an unnamed card
 * shows without its maker's name. Kept in the stage's presentation; a stage without them (an older room) has none.
 */
export interface CardMarks { skipped: string[]; hidden: string[]; unnamed: string[] }

const ids = (value: unknown): string[] => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];

export function readCardMarks(presentation: unknown): CardMarks {
  const marks = (presentation as { resultCardMarks?: Partial<Record<keyof CardMarks, unknown>> } | null)?.resultCardMarks;
  return { skipped: ids(marks?.skipped), hidden: ids(marks?.hidden), unnamed: ids(marks?.unnamed) };
}

/** The marks after one stage.resultCard command: each field given sets or clears that mark for the card. */
export function markCard(marks: CardMarks, cardId: string, change: { skipped?: boolean | undefined; hidden?: boolean | undefined; named?: boolean | undefined }): CardMarks {
  const set = (list: string[], on: boolean | undefined) => on === undefined ? list : on ? [...new Set([...list, cardId])] : list.filter(id => id !== cardId);
  return { skipped: set(marks.skipped, change.skipped), hidden: set(marks.hidden, change.hidden), unnamed: set(marks.unnamed, change.named === undefined ? undefined : !change.named) };
}

type Entry = { assetId: string } | { submissionId: string };
/** A card's id: the upload's or drawing's asset, or the voted answer's submission. */
export const cardId = (entry: Entry) => 'assetId' in entry ? entry.assetId : entry.submissionId;

/**
 * What the room (everyone but the host) gets: the cards it may see, and the place of the card on show among them.
 * Past the last card (`index` = how many there are) the room sees the round's result, whatever was taken away.
 * Hidden cards go everywhere; skipped ones only in a one-by-one show the host clicks through. `index` is the host's
 * place in the full list; a card taken away while on show leaves the room on the card before it.
 */
export function roomCards<T extends Entry>(entries: T[], marks: CardMarks, manual: boolean, index: number): { entries: T[]; index: number } {
  const gone = new Set([...marks.hidden, ...(manual ? marks.skipped : [])]);
  if (!gone.size) return { entries, index };
  const kept = entries.filter(entry => !gone.has(cardId(entry)));
  if (index >= entries.length) return { entries: kept, index: kept.length };
  const before = entries.slice(0, index + 1).filter(entry => !gone.has(cardId(entry))).length;
  return { entries: kept, index: Math.max(0, Math.min(kept.length - 1, before - 1)) };
}

/**
 * The cards of a revealed round in the order every screen shows them (as the view builds them): uploads as they were
 * stored, drawings as they came in, voted answers most votes first. Used where the server itself moves the show on.
 */
export async function cardOrder(tx: Transaction, stage: { id: string; presentation: unknown }, definition: StageDefinition): Promise<string[]> {
  if (definition.kind === 'collect' && definition.input.kind === 'media')
    return (await tx.asset.findMany({ where: { stageRunId: stage.id, submissionId: { not: null } }, select: { id: true }, orderBy: { createdAt: 'asc' } })).map(asset => asset.id);
  if (definition.kind === 'collect' && definition.input.kind === 'drawing')
    return (await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { value: true }, orderBy: { receivedAt: 'asc' } }))
      .flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'drawing' ? [value.data.assetId] : []; });
  if (definition.kind !== 'vote') return [];
  const source = VotePresentationSchema.safeParse(stage.presentation); if (!source.success) return [];
  const [candidates, votes] = await Promise.all([
    tx.submission.findMany({ where: { stageRunId: source.data.sourceStageRunId, slotKey: 'answer' }, select: { id: true } }),
    tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { value: true } }),
  ]);
  const totals = ballotTally(definition, votes);
  return candidates.map(row => ({ id: row.id, votes: totals.get(row.id) ?? 0 })).sort((a, b) => b.votes - a.votes || (a.id < b.id ? -1 : 1)).map(row => row.id);
}

/** The vote's winner shows first (page 41): a vote on pictures, drawings or videos with at least one vote, until the host goes on. */
export function winnerPending(presentation: unknown, entries: readonly { votes: number }[], pictures: boolean): boolean {
  return pictures && entries.some(entry => entry.votes > 0) && (presentation as { resultWinnerShown?: unknown } | null)?.resultWinnerShown !== true;
}
