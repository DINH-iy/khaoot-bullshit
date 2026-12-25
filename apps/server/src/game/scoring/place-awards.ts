import { ballotTally } from './ballot.js';
import { guessPoints, isSharedPrediction, SubmissionValueSchema, type SubmissionValue } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import { minigameRules, stagePlaces, type StageDefinition } from '../definition.js';
import { minigameOutcome } from '../../minigames/shared/outcome.js';
import { places, readMinigameRun } from '../../minigames/shared/rules.js';
import { route, teamContext, type Award } from '../teams/teams.js';
import { VotePresentationSchema, type Transaction } from '../model.js';
import { whoWroteAwards } from '../show/who-wrote.js';
import { aboutPlayerAwards } from '../show/about-player.js';
import { mostLikelyAwards } from '../show/most-likely.js';

/** The points a correct answer earns as it comes in (quiz and ordering rounds). */
export function earned(stage: StageDefinition, value: SubmissionValue): { amountMilli: bigint; reason: string } | null {
  if (stage.kind !== 'collect') return null;
  const rule = stage.scoring;
  if (rule.kind === 'correct-choice' && value.kind === 'choice' && value.choiceKey === rule.correctChoiceKey) return { amountMilli: BigInt(rule.awardMilli), reason: 'Correct choice' };
  if (rule.kind === 'correct-order' && value.kind === 'order' && value.keys.length === rule.correctOrder.length && value.keys.every((key, index) => key === rule.correctOrder[index])) return { amountMilli: BigInt(rule.awardMilli), reason: 'Correct order' };
  return null;
}

/**
 * Points given once, as a stage is revealed (after everyone has answered):
 * a minigame's places; the fastest correct answers of a quiz or ordering round;
 * the most-voted answers of a vote. Equal results share a place and its points.
 * Award keys are per stage and answer, so a stage can never pay twice.
 */
export async function revealAwards(tx: Transaction, stage: StageRun, definition: StageDefinition): Promise<Award[]> {
  if (definition.kind === 'minigame') {
    const rows = await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { playerId: true, teamId: true, value: true, receivedAt: true }, orderBy: { receivedAt: 'asc' } });
    const run = isSharedPrediction(definition.game) || definition.game === 'draw-together' ? readMinigameRun(stage.presentation) : undefined;
    return minigameOutcome(minigameRules(definition), rows, await teamContext(tx, stage), stage.id, run).awards;
  }
  if (definition.kind === 'collect' && definition.scoring.kind === 'closest-number') return guessAwards(tx, stage, definition);
  if (definition.kind === 'whowrote') return whoWroteAwards(tx, stage, definition);
  if (definition.kind === 'aboutplayer') return aboutPlayerAwards(tx, stage, definition);
  if (definition.kind === 'mostlikely') return mostLikelyAwards(tx, stage, definition);
  const points = stagePlaces(definition);
  if (!points) return [];
  const pointsFor = (place: number | undefined) => place === undefined ? 0n : BigInt(points[place - 1] ?? '0');
  if (definition.kind === 'collect') {
    const rows = await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true, receivedAt: true, value: true }, orderBy: { receivedAt: 'asc' } });
    const correct = rows.filter(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && earned(definition, value.data) !== null; });
    const placed = places(correct, row => row.receivedAt.getTime());
    const context = await teamContext(tx, stage);
    return correct.flatMap(row => route({ amountMilli: pointsFor(placed.get(row)), stageRunId: stage.id, awardKey: `place:${stage.id}:${row.id}`, reason: `Fastest correct: place ${placed.get(row)}` }, { playerId: row.playerId, teamId: row.teamId }, context));
  }
  if (definition.kind === 'vote') {
    const ballot = VotePresentationSchema.safeParse(stage.presentation);
    if (!ballot.success) return [];
    const candidates = await tx.submission.findMany({ where: { stageRunId: ballot.data.sourceStageRunId, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true } });
    const votes = await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { value: true } });
    const totalsByAnswer = ballotTally(definition, votes);
    // Only answers with at least one vote take a place.
    const tally = candidates.map(candidate => ({ ...candidate, votes: totalsByAnswer.get(candidate.id) ?? 0 })).filter(entry => entry.votes > 0);
    const placed = places(tally, entry => -entry.votes);
    const sourceTeams = await teamContext(tx, await tx.stageRun.findUniqueOrThrow({ where: { id: ballot.data.sourceStageRunId } }));
    return tally.flatMap(entry => route({ amountMilli: pointsFor(placed.get(entry)), stageRunId: stage.id, awardKey: `place:${stage.id}:${entry.id}`, reason: `Most votes: place ${placed.get(entry)}` }, { playerId: entry.playerId, teamId: entry.teamId }, sourceTeams));
  }
  // A challenge's places are given by the host, one judgment at a time.
  return [];
}

/** The guesses of a Guess the number round, closest first (equal guesses: the earlier first). */
export async function rankedGuesses(tx: Transaction, stageRunId: string, answer: number) {
  const rows = await tx.submission.findMany({ where: { stageRunId, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true, receivedAt: true, value: true }, orderBy: { receivedAt: 'asc' } });
  return rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'number' ? [{ ...row, guess: value.data.value, distance: Math.abs(value.data.value - answer) }] : []; })
    .sort((a, b) => a.distance - b.distance || a.receivedAt.getTime() - b.receivedAt.getTime());
}

/**
 * Guess the number, at the reveal: every guess earns points by how close it is (the closest all of them, see
 * guessPoints), and the closest guesses take the round's places on top. Equal distances share a place.
 */
async function guessAwards(tx: Transaction, stage: StageRun, definition: Extract<StageDefinition, { kind: 'collect' }>): Promise<Award[]> {
  const rule = definition.scoring; const input = definition.input;
  if (rule.kind !== 'closest-number' || input.kind !== 'number') return [];
  const guesses = await rankedGuesses(tx, stage.id, rule.answer);
  if (!guesses.length) return [];
  const closest = guesses[0]!.distance; const span = input.max - input.min;
  const points = stagePlaces(definition); const placed = places(guesses, row => row.distance);
  const context = await teamContext(tx, stage);
  return guesses.flatMap(row => {
    const author = { playerId: row.playerId, teamId: row.teamId };
    const place = placed.get(row); const extra = points && place !== undefined ? BigInt(points[place - 1] ?? '0') : 0n;
    return [...route({ amountMilli: guessPoints(BigInt(rule.awardMilli), row.distance, closest, span), stageRunId: stage.id, awardKey: `answer:${row.id}`, reason: row.distance === closest ? 'Closest guess' : 'Guess' }, author, context),
      ...route({ amountMilli: extra, stageRunId: stage.id, awardKey: `place:${stage.id}:${row.id}`, reason: `Closest guess: place ${place}` }, author, context)];
  });
}
