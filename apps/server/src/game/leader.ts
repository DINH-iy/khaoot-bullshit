import { newLeader, stepSettings, type LeaderStep } from '@party/contracts';
import type { StageDefinition } from './definition.js';
import { stepsOf, type SceneStep } from './explain.js';
import type { Transaction } from './model.js';
import { playerTotals } from './teams/carryover.js';
import { teamStandings } from './teams/team-views.js';
import { teamContext } from './teams/teams.js';

/**
 * Whether Next (and Back) goes past this step: the leader, in a scene that shows it only “when somebody new leads”, while
 * the same one still leads. Who leads is who the step would show: the game's teams in a team round, else the players in the room.
 */
export async function passesLeader(tx: Transaction, run: Parameters<typeof teamContext>[1] & { id: string; sessionId: string }, stage: StageDefinition, step: SceneStep): Promise<boolean> {
  if (step.side !== 'after' || stepsOf(stage, 'after')[step.index] !== 'leader' || (stepSettings(stage.after?.leader) as LeaderStep).when !== 'new') return false;
  const totals = await playerTotals(tx, run.sessionId);
  const teams = await teamContext(tx, run) ? await teamStandings(tx, run.sessionId, totals) : [];
  if (teams.length) {
    const given = await tx.scoreEntry.groupBy({ by: ['recipientTeamId'], where: { stageRunId: run.id, recipientTeamId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientTeamId: 'asc' } });
    return !newLeader(teams.map(team => ({ id: team.teamId, amountMilli: team.amountMilli })), new Map(given.map(row => [row.recipientTeamId!, row._sum.amountMilli ?? 0n])));
  }
  const [players, given] = await Promise.all([
    tx.sessionPlayer.findMany({ where: { sessionId: run.sessionId, leftAt: null }, select: { id: true } }),
    tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { stageRunId: run.id, recipientPlayerId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } }),
  ]);
  return !newLeader(players.map(player => ({ id: player.id, amountMilli: totals.get(player.id) ?? 0n })), new Map(given.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n])));
}
