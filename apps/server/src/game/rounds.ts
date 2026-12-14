import type { GameDefinition, StageDefinition } from './definition.js';
import { locateRunStage } from './graph.js';
import type { Transaction } from './model.js';
import { laterCard } from './show/who-wrote.js';

/**
 * Rounds. A scene with `newRound` starts a round; rounds are numbered along the path played (a scene played twice
 * starts two rounds), so the number comes from the stage runs, not from the game's map. A Round scene (an info scene
 * with `newRound`) is the round's intro itself. Older games carry `newRound` on other scenes: those open with a short
 * round card (Round 2 · Music) on every screen; their clock starts after the card.
 */
export const ROUND_CARD_MS = 3500;

export const newRoundOf = (stage: StageDefinition) => 'newRound' in stage ? stage.newRound ?? null : null;
/** A scene from before the Round scene that starts a round: it shows a round card before its own content. */
export const roundCardOf = (stage: StageDefinition) => stage.kind === 'info' ? null : newRoundOf(stage);
/** A Round scene that moves on by itself once its countdown ends. */
export const roundMovesOn = (stage: StageDefinition) => stage.kind === 'info' && stage.newRound?.auto === true && stage.durationMs !== null;

/** The round the stage run numbered `upTo` plays in: its number and name, or null before the first round. */
export async function roundOf(tx: Transaction, sessionId: string, definition: GameDefinition, upTo: number) {
  const runs = await tx.stageRun.findMany({ where: { sessionId, number: { lte: upTo } }, select: { nodeKey: true, stageKey: true, presentation: true }, orderBy: { number: 'asc' } });
  let number = 0; let name: string | undefined; let final = false; let chip = true;
  for (const run of runs) {
    const round = (stage => stage ? newRoundOf(stage) : null)(locateRunStage(definition, run)?.stage);
    if (round && !laterCard(run.presentation)) { number += 1; name = round.name; final = round.final === true; chip = round.chip !== false; }
  }
  // A round marked final (on its Round scene) stays the final round for every scene in it; so does a hidden round chip.
  return number ? { number, ...(name ? { name } : {}), ...(final ? { final: true as const } : {}), ...(chip ? {} : { chip: false as const }) } : null;
}

/** Until when the round card shows: from the moment the scene opened, unless the host skipped it. */
export function roundCardUntil(stage: StageDefinition, run: { openedAt: Date; presentation: unknown }): string | null {
  if (!roundCardOf(stage) || laterCard(run.presentation) || (run.presentation as { roundCardSkipped?: unknown } | null)?.roundCardSkipped === true) return null;
  return new Date(run.openedAt.getTime() + ROUND_CARD_MS).toISOString();
}
