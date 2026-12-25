import type { DrawTogetherSettings } from '@party/contracts';
import type { Award, TeamContext } from '../../game/teams/teams.js';
import { togetherPoints, type TogetherTable } from './rules.js';

/** Everyone's points of the round. Someone who joined halfway shares in their team's points. */
export function togetherAwards(table: TogetherTable, settings: DrawTogetherSettings, context: TeamContext, stageRunId: string): Award[] {
  return togetherPoints(table, settings).flatMap(({ key, reason, points, teamId, playerId }) => {
    const team = table.teams.find(entry => entry.teamId === teamId || (playerId !== undefined && entry.members.includes(playerId))); if (!team) return [];
    const base = { amountMilli: BigInt(points) * 1000n, stageRunId, reason }; const awardKey = `together:${stageRunId}:${key}:${playerId ?? team.teamId}`;
    return [...(context.points !== 'members' ? [{ ...base, teamId: team.teamId, lineupId: context.lineupId, awardKey: `${awardKey}:team` }] : []),
      ...(context.points !== 'team' ? (playerId ? [playerId] : team.members).map(id => ({ ...base, playerId: id, awardKey: `${awardKey}:${id}` })) : [])];
  });
}
