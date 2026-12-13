import { randomInt, randomUUID } from 'node:crypto';
import { MAX_WHO_WROTE_CARDS, SubmissionValueSchema, type MostLikely } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import type { StageDefinition } from '../definition.js';
import type { Transaction } from '../model.js';
import type { Award } from '../teams/teams.js';
import { moreCards, readWhoWrote, type WhoWroteState } from './who-wrote.js';

/**
 * Most likely to… (the `mostlikely` scene in definition.ts). Each statement is a card and each card its own run of the
 * scene, as in Who wrote this? (who-wrote.ts): everyone votes for a player (never themselves), the run closes (timer
 * or host), the host reveals the votes, and Next opens the scene again for the next statement. The statements are
 * fixed as the first card opens and carried on in the run state (`texts`, by card id).
 */
type LikelyStage = Extract<StageDefinition, { kind: 'mostlikely' }>;
const shuffle = <T>(list: T[]) => { for (let at = list.length - 1; at > 0; at--) { const other = randomInt(at + 1); [list[at], list[other]] = [list[other]!, list[at]!]; } return list; };

/**
 * The cards as the scene opens: the author's statements in their order, then those players typed in the scene's
 * rounds (each round's latest run here; a round not played adds nothing), shuffled; with `shuffle`, all shuffled.
 * At most MAX_WHO_WROTE_CARDS. `previous`: the run of the card before, when the scene goes on.
 */
export async function openMostLikely(tx: Transaction, sessionId: string, stage: LikelyStage, previous: StageRun | null): Promise<WhoWroteState> {
  const before = previous ? readWhoWrote(previous.presentation) : null;
  if (before && moreCards(before)) return { ...before, index: before.index + 1 };
  const written = stage.statements.map(text => ({ id: randomUUID(), text }));
  const typed: { id: string; text: string }[] = []; const runs: string[] = [];
  for (const source of stage.sources) {
    const run = await tx.stageRun.findFirst({ where: { sessionId, nodeKey: source.nodeKey, stageKey: source.stageKey }, orderBy: { number: 'desc' }, select: { id: true } });
    if (!run) continue;
    runs.push(run.id);
    const rows = await tx.submission.findMany({ where: { stageRunId: run.id, slotKey: 'answer', playerId: { not: null } }, select: { id: true, value: true }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
    for (const row of rows) { const value = SubmissionValueSchema.safeParse(row.value); if (value.success && value.data.kind === 'text') typed.push({ id: row.id, text: value.data.text }); }
  }
  const cards = (stage.shuffle ? shuffle([...written, ...typed]) : [...written, ...shuffle(typed)]).slice(0, MAX_WHO_WROTE_CARDS);
  // Its rounds stay without names until the last card, like Who wrote this?'s.
  return { sources: runs, cards: cards.map(card => card.id), index: 0, texts: Object.fromEntries(cards.map(card => [card.id, card.text])) };
}

/** What every screen sees: the statement on show. */
export function mostLikelyView(run: StageRun): MostLikely | null {
  const state = readWhoWrote(run.presentation); const id = state?.cards[state.index];
  const statement = id ? state?.texts?.[id] : undefined;
  return state && statement !== undefined ? { index: state.index, total: state.cards.length, statement } : null;
}

/** A vote: a player in the room, not the voter. */
export async function checkLikely(tx: Transaction, run: StageRun, voterId: string, votedId: string): Promise<boolean> {
  if (votedId === voterId || !mostLikelyView(run)) return false;
  return Boolean(await tx.sessionPlayer.findFirst({ where: { id: votedId, sessionId: run.sessionId, leftAt: null }, select: { id: true } }));
}

async function votesOn(tx: Transaction, runId: string) {
  const rows = await tx.submission.findMany({ where: { stageRunId: runId, slotKey: 'answer' }, select: { id: true, playerId: true, value: true }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
  return rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return row.playerId && value.success && value.data.kind === 'likely' ? [{ id: row.id, playerId: row.playerId, votedId: value.data.playerId }] : []; });
}
/** The player(s) with the most votes: all of them on a tie; none without votes. */
const topOf = (votes: { votedId: string }[]) => {
  const counts = new Map<string, number>(); for (const vote of votes) counts.set(vote.votedId, (counts.get(vote.votedId) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  return [...counts].filter(([, count]) => count === most && most > 0).map(([id]) => id).sort();
};

export async function mostLikelyReveal(tx: Transaction, run: StageRun) {
  if (!mostLikelyView(run)) return null;
  const votes = await votesOn(tx, run.id);
  return { kind: 'mostLikely' as const, top: topOf(votes), votes: votes.map(({ playerId, votedId }) => ({ playerId, votedId })) };
}

/** At the reveal: points for each vote on the player (or tied players) with the most votes. Keys per vote: once. */
export async function mostLikelyAwards(tx: Transaction, run: StageRun, stage: LikelyStage): Promise<Award[]> {
  if (!mostLikelyView(run) || BigInt(stage.awardMilli) <= 0n) return [];
  const votes = await votesOn(tx, run.id); const top = new Set(topOf(votes));
  return votes.filter(vote => top.has(vote.votedId)).map(vote => ({ playerId: vote.playerId, amountMilli: BigInt(stage.awardMilli), stageRunId: run.id, awardKey: `answer:${vote.id}`, reason: 'Voted with the room' }));
}
