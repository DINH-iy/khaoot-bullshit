import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { StageRun } from '../generated/prisma/client.js';
import type { StageDefinition } from './definition.js';
import { EligibilitySchema, type Transaction } from './model.js';
import { earned } from './scoring/place-awards.js';
import { route, teamContext, type Award } from './teams/teams.js';

/**
 * Picked but not sent: in a room without Save on tap a phone first picks a choice, then sends it. Each pick is kept
 * on the round (never in any view), and when the round closes before the answer was sent the latest pick counts as
 * the answer, with the time it was picked.
 */
// `by`: the player who picked (a team's captain picks for the team); `playerId`/`teamId`: whose answer it is.
const PickSchema = z.object({ choiceKey: z.string(), by: z.string(), playerId: z.string().nullable(), teamId: z.string().nullable(), at: z.string() });
const PicksSchema = z.record(z.string(), PickSchema);
type Pick = z.infer<typeof PickSchema>;

const readPicks = (presentation: unknown) => PicksSchema.safeParse((presentation as { picks?: unknown } | null)?.picks).data ?? {};

/** Keeps `actorKey`'s latest pick on the round. */
export async function keepPick(tx: Transaction, stage: StageRun, actorKey: string, pick: Omit<Pick, 'at'>, now: Date): Promise<void> {
  const picks = { ...readPicks(stage.presentation), [actorKey]: { ...pick, at: now.toISOString() } };
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), picks } } });
}

/** As the round closes: each pick whose answerer sent nothing becomes their answer (and earns what it earns). */
export async function sendPicks(tx: Transaction, stage: StageRun, definition: StageDefinition): Promise<Award[]> {
  const picks = readPicks(stage.presentation);
  if (!Object.keys(picks).length) return [];
  const { picks: _sent, ...rest } = stage.presentation as Record<string, unknown>;
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: rest as object } });
  if (definition.kind !== 'collect' || definition.input.kind !== 'choice') return [];
  const options = definition.input.options;
  const eligible = EligibilitySchema.safeParse(stage.eligibility).data?.playerIds ?? [];
  const context = await teamContext(tx, stage);
  const sent = new Set((await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer' }, select: { actorKey: true } })).map(row => row.actorKey));
  const awards: Award[] = [];
  for (const [actorKey, pick] of Object.entries(picks)) {
    if (sent.has(actorKey) || !options.some(option => option.key === pick.choiceKey)) continue;
    if (!eligible.includes(pick.by)) continue;
    const value = { kind: 'choice' as const, choiceKey: pick.choiceKey };
    const submission = await tx.submission.create({ data: { id: randomUUID(), sessionId: stage.sessionId, stageRunId: stage.id, actorKey,
      playerId: pick.playerId, teamId: pick.teamId, value, receivedAt: new Date(pick.at) } });
    const result = earned(definition, value);
    if (result) awards.push(...route({ ...result, stageRunId: stage.id, awardKey: `answer:${submission.id}` }, { playerId: pick.playerId ?? pick.by, teamId: pick.teamId }, context));
  }
  return awards;
}
