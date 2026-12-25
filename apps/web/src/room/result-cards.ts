import type { RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = NonNullable<NonNullable<Stage['reveal']>['answer']>;
type CardAnswer = Extract<Answer, { kind: 'media' | 'drawing' | 'vote' }>;
export type CardEntry = CardAnswer['entries'][number];

/**
 * A revealed upload, drawing or vote round's result cards (page 40). The host's view carries every card with its marks
 * (stage.resultCard): skipped cards stay out of the one-by-one show, hidden ones out of the room, unnamed ones show
 * without their maker. The server leaves those out for the room; the host's own copy of the screen leaves them out here.
 */
export function cardAnswer(stage: Stage | null | undefined): CardAnswer | null {
  const answer = stage?.revealed ? stage.reveal?.answer : null;
  return answer && (answer.kind === 'media' || answer.kind === 'drawing' || answer.kind === 'vote') ? answer : null;
}

/** A card's id: the upload's or drawing's asset, or the voted answer's submission (as the server names it). */
export const cardId = (entry: CardEntry) => 'assetId' in entry ? entry.assetId : entry.submissionId;

export function cardMarks(stage: Stage) {
  const marks = stage.resultMarks;
  return { skipped: new Set(marks?.skipped ?? []), hidden: new Set(marks?.hidden ?? []), unnamed: new Set(marks?.unnamed ?? []) };
}

/** Whether the host steps through the cards one by one (and so may skip some). */
export const manualCards = (stage: Stage | null | undefined) => stage?.resultCards?.mode === 'manual';

/** The card the room sees in place `from + step`, skipping skipped and hidden cards; null past either end. With `end` the round's result follows the last card. */
export function stepCard(stage: Stage, from: number, step: 1 | -1, end = false): number | null {
  const answer = cardAnswer(stage); if (!answer || !manualCards(stage)) return null;
  const { skipped, hidden } = cardMarks(stage);
  for (let at = from + step; at >= 0 && at < answer.entries.length; at += step) { const id = cardId(answer.entries[at]!); if (!skipped.has(id) && !hidden.has(id)) return at; }
  return end && step === 1 && from < answer.entries.length ? answer.entries.length : null;
}

/** The host's copy of the shared screen shows the cards as the room gets them (the server's roomCards, result-cards.ts). */
export function roomStage(stage: Stage): Stage {
  const answer = cardAnswer(stage); const cards = stage.resultCards; const { skipped, hidden } = cardMarks(stage);
  if (!answer || (!skipped.size && !hidden.size)) return stage;
  const manual = cards?.mode === 'manual';
  const gone = (entry: CardEntry) => hidden.has(cardId(entry)) || (manual && skipped.has(cardId(entry)));
  const entries = (answer.entries as CardEntry[]).filter(entry => !gone(entry));
  const before = (answer.entries as CardEntry[]).slice(0, (cards?.index ?? 0) + 1).filter(entry => !gone(entry)).length;
  return { ...stage, ...(cards ? { resultCards: { ...cards, index: cards.index >= answer.entries.length ? entries.length : Math.max(0, Math.min(entries.length - 1, before - 1)) } } : {}),
    ballot: stage.ballot?.filter(entry => !hidden.has(entry.submissionId)) ?? null,
    reveal: { ...stage.reveal!, answer: { ...answer, entries } as Answer } };
}

/** What the cards are, for the Round tab's tool and the big button: photos, uploads (videos too), drawings or voted answers. */
export function cardsWord(stage: Stage): 'photos' | 'uploads' | 'drawings' | 'answers' {
  const answer = cardAnswer(stage);
  return answer?.kind === 'drawing' ? 'drawings' : answer?.kind === 'vote' ? 'answers' : answer?.entries.every(entry => 'mediaKind' in entry && entry.mediaKind === 'image') ? 'photos' : 'uploads';
}
const NEXT = { photos: 'nextPhoto', uploads: 'nextUpload', drawings: 'nextDrawing', answers: 'nextVotedAnswer' } as const;
/** The big button's words while the host shows the cards one by one: Next photo, Next drawing… */
export const nextCardKey = (stage: Stage) => NEXT[cardsWord(stage)];
