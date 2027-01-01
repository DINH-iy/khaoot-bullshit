import { MinigameValueSchema, isMinigameKey, type MinigameSettings } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import { minigameRules, type GameDefinition } from '../../game/definition.js';
import { locateRunStage } from '../../game/graph.js';
import type { Transaction } from '../../game/model.js';
import { rankValue } from './rules.js';

// Each person's best result per minigame (the phone's “Your best ever”). Written when a minigame is revealed,
// in live rooms only: rehearsals, the test bench and tryouts never set a record. Brick Rally is left out
// (its times only compare on the same map), so are Speed run's mazes and Clap the beat at another pace, and games without a ranked result per player.

export interface BestScope { definition: GameDefinition; mode: 'LIVE' | 'REHEARSAL' }

export async function recordBests(tx: Transaction, stage: Pick<StageRun, 'id' | 'nodeKey' | 'stageKey' | 'presentation'>, scope: BestScope, now: Date): Promise<void> {
  if (scope.mode !== 'LIVE') return;
  const entry = locateRunStage(scope.definition, stage);
  if (entry?.stage.kind !== 'minigame' || !isMinigameKey(entry.stage.game) || entry.stage.game === 'brick-rally') return;
  const { game, settings } = minigameRules(entry.stage);
  if ((settings as MinigameSettings<'speed-run'>).maze || (settings as MinigameSettings<'clap-beat'>).pace) return;
  const submissions = await tx.submission.findMany({ where: { stageRunId: stage.id, slotKey: 'answer', player: { personId: { not: null } } },
    select: { value: true, player: { select: { personId: true } } } });
  // Each person's best of this round (a person in two seats counts once), then one statement for all of them.
  const best = new Map<string, { bestKey: number; value: number }>();
  for (const submission of submissions) {
    const parsed = MinigameValueSchema.safeParse(submission.value); const personId = submission.player?.personId;
    if (!parsed.success || !personId) continue;
    const bestKey = rankValue(game, settings, parsed.data);
    if (bestKey === null) continue;
    const known = best.get(personId); if (!known || bestKey < known.bestKey) best.set(personId, { bestKey, value: parsed.data.value });
  }
  if (!best.size) return;
  const people = [...best.keys()]; const keys = people.map(id => best.get(id)!.bestKey); const values = people.map(id => best.get(id)!.value);
  // Only a better result replaces the stored one (an equal one keeps the first time it was reached).
  await tx.$executeRaw`
    INSERT INTO minigame_bests ("personId", game, "bestKey", value, "achievedAt")
    SELECT person, ${game}, key, result, ${now} FROM unnest(${people}::uuid[], ${keys}::int[], ${values}::int[]) AS round(person, key, result)
    ON CONFLICT ("personId", game) DO UPDATE SET "bestKey" = EXCLUDED."bestKey", value = EXCLUDED.value, "achievedAt" = EXCLUDED."achievedAt"
    WHERE minigame_bests."bestKey" > EXCLUDED."bestKey"`;
}

/** A player's best ever in this game, or null (a guest, or never played it in a live room). */
export async function bestFor(client: Pick<Transaction, 'minigameBest'>, personId: string | null, game: string): Promise<number | null> {
  if (!personId) return null;
  return (await client.minigameBest.findUnique({ where: { personId_game: { personId, game } }, select: { value: true } }))?.value ?? null;
}
