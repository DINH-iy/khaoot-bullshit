import type { DrawTogetherSettings, DrawTogetherView } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { gameDefinition, minigameRules } from '../../game/definition.js';
import { locateRunStage } from '../../game/graph.js';
import { tableNow } from './play.js';
import { togetherView } from './view.js';

/**
 * Draw together's moves told to the phones as their own part of the round (`room.together`), instead of every phone
 * reading the whole room: a guess, a vote, a bet or a verdict changes only the round's table, and with 40 phones every
 * one of them made 40 reads (Pi load test, 2 Jan 2027: most of the room reads that timed out). Only when nothing but
 * the table changed (the round's other columns and the room as they were, no points); the host's screen and the shared
 * screen read the room as before (the check: shared/notice.ts). Checked move by move by test/database/game/draw-together-notice.
 *
 * Each player's part of the round as their view shows it (views.ts), read once for all of them; null if it is not Draw together.
 */
export async function togetherViews(client: PrismaClient, stageRunId: string, playerIds: readonly string[]): Promise<Map<string, DrawTogetherView> | null> {
  const run = await client.stageRun.findUnique({ where: { id: stageRunId }, include: { session: { select: { gameVersionId: true } } } });
  if (!run) return null;
  const entry = locateRunStage(await gameDefinition(client, run.session.gameVersionId), run);
  if (entry?.stage.kind !== 'minigame') return null;
  const rules = minigameRules(entry.stage); if (rules.game !== 'draw-together') return null;
  const settings = rules.settings as DrawTogetherSettings; const table = tableNow(run, settings); if (!table) return null;
  const names = new Map((await client.sessionTeam.findMany({ where: { id: { in: table.teams.map(team => team.teamId) } }, select: { id: true, name: true } })).map(team => [team.id, team.name]));
  return new Map(playerIds.map(playerId => [playerId, togetherView(table, settings, { playerId, host: false }, names)]));
}
