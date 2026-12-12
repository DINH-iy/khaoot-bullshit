import type { GameDefinition, StageDefinition } from './definition.js';
import { locateRunStage } from './graph.js';
import type { Transaction } from './model.js';

/**
 * Rounds. A scene with `newRound` starts a round; rounds are numbered along the path played (a scene played twice
 * starts two rounds), so the number comes from the stage runs, not from the game's map. A scene that starts a round
 * opens with a short round card (Round 2 · Music) on every screen; its clock starts after the card.
 */
export const ROUND_CARD_MS = 3500;

export const newRoundOf = (stage: StageDefinition) => 'newRound' in stage ? stage.newRound ?? null : null;

/** The round the stage run numbered `upTo` plays in: its number and name, or null before the first round. */
export async function roundOf(tx: Transaction, sessionId: string, definition: GameDefinition, upTo: number) {
  const runs = await tx.stageRun.findMany({ where: { sessionId, number: { lte: upTo } }, select: { nodeKey: true, stageKey: true, presentation: true }, orderBy: { number: 'asc' } });
  let number = 0; let name: string | undefined;
  for (const run of runs) {
    const round = (stage => stage ? newRoundOf(stage) : null)(locateRunStage(definition, run)?.stage);
    if (round) { number += 1; name = round.name; }
  }
  return number ? { number, ...(name ? { name } : {}) } : null;
}

/** Until when the round card shows: from the moment the scene opened, unless the host skipped it. */
export function roundCardUntil(stage: StageDefinition, run: { openedAt: Date; presentation: unknown }): string | null {
  if (!newRoundOf(stage) || (run.presentation as { roundCardSkipped?: unknown } | null)?.roundCardSkipped === true) return null;
  return new Date(run.openedAt.getTime() + ROUND_CARD_MS).toISOString();
}
