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
 * Hidden cards go everywhere; skipped ones only in a one-by-one show the host clicks through. `index` is the host's
 * place in the full list; a card taken away while on show leaves the room on the card before it.
 */
export function roomCards<T extends Entry>(entries: T[], marks: CardMarks, manual: boolean, index: number): { entries: T[]; index: number } {
  const gone = new Set([...marks.hidden, ...(manual ? marks.skipped : [])]);
  if (!gone.size) return { entries, index };
  const kept = entries.filter(entry => !gone.has(cardId(entry)));
  const before = entries.slice(0, index + 1).filter(entry => !gone.has(cardId(entry))).length;
  return { entries: kept, index: Math.max(0, Math.min(kept.length - 1, before - 1)) };
}
