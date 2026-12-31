import type { GameCommand } from '@party/contracts';
import { requireGame } from '../errors.js';
import type { Transaction } from '../model.js';
import { playerTotals } from './carryover.js';
import { teamStandings } from './team-views.js';
import { createLineup, currentGameLineup, LineupInfoSchema, readForming } from './teams.js';

type EditedTeam = Extract<GameCommand, { type: 'teams.edit' }>['teams'][number];

/**
 * The host changes the game's teams mid-game (Players → Edit teams; owner, 31 Dec 2026): who is in which team, the
 * captains, names and colours, teams added or removed. It makes a new game lineup, which the next team round plays in
 * (a round on screen keeps the teams it has). Every total stays as it was: each team starts from its total at this
 * moment, players keep their own points, and a removed team's points stay in the history.
 */
export async function editGameTeams(tx: Transaction, sessionId: string, teams: readonly EditedTeam[], now: Date) {
  const current = await currentGameLineup(tx, sessionId); requireGame(current, 'INVALID_STATE');
  // Not while teams are being made (the teams screen does that), nor during a live quiz board (its points count as
  // they are played, so its totals are still moving).
  const latest = await tx.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' } });
  const live = (latest?.presentation as { quizBoard?: { live?: unknown } } | null)?.quizBoard?.live === true && !latest?.revealedAt;
  requireGame(!latest || (!readForming(latest.presentation) && !live), 'INVALID_STATE');

  // Everybody in the room is in exactly one team; every team has someone in it; a captain is one of its members.
  const present = new Set((await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true } })).map(player => player.id));
  const placed = teams.flatMap(team => team.memberIds);
  requireGame(placed.length === present.size && new Set(placed).size === placed.length && placed.every(id => present.has(id)), 'INVALID_COMMAND');
  requireGame(teams.every(team => team.memberIds.length > 0 && (team.captainId === null || team.memberIds.includes(team.captainId))), 'INVALID_COMMAND');
  const names = teams.map(team => team.name.toLocaleLowerCase());
  requireGame(new Set(names).size === names.length, 'INVALID_COMMAND');
  const kept = teams.flatMap(team => team.teamId ? [team.teamId] : []);
  requireGame(new Set(kept).size === kept.length, 'INVALID_COMMAND');
  const rows = await tx.sessionTeam.findMany({ where: { sessionId } });
  const byId = new Map(rows.map(row => [row.id, row]));
  requireGame(kept.every(id => byId.has(id)), 'INVALID_COMMAND');
  // Two teams never share a name (checked above), so a name can only be held by a team that is renamed too (moved out of
  // the way first, below) or by a removed one (it gives the name up, or a new team takes over its row).

  // Each team's total right now, by the team (kept teams carry theirs under a new name too; new teams start at 0).
  const totals = new Map((await teamStandings(tx, sessionId, await playerTotals(tx, sessionId))).map(team => [team.teamId, team.amountMilli]));
  const start = Object.fromEntries(teams.map(team => [team.name, team.teamId ? totals.get(team.teamId) ?? '0' : '0']));

  // Renamed teams keep their row (and so their history): first out of the way, so two teams can swap names.
  const renamed = teams.filter(team => team.teamId && byId.get(team.teamId)!.name !== team.name);
  for (const team of renamed) await tx.sessionTeam.update({ where: { id: team.teamId! }, data: { name: `~${team.teamId}`.slice(0, 60) } });
  for (const team of renamed) {
    // A removed team that had this name gives it up (it keeps its points under a marked name in the history).
    const holder = await tx.sessionTeam.findFirst({ where: { sessionId, name: team.name } });
    if (holder) await tx.sessionTeam.update({ where: { id: holder.id }, data: { name: `${team.name.slice(0, 40)} (${holder.id.slice(0, 4)})` } });
    await tx.sessionTeam.update({ where: { id: team.teamId! }, data: { name: team.name } });
  }

  // Points rule of the teams being changed: members' own points count for their team (`members`), or not (fixed starts).
  const info = LineupInfoSchema.parse(current.carryover);
  const base = await baseRule(tx, sessionId);
  const lineup = await createLineup(tx, sessionId, { formatVersion: 1, scope: 'game', carryover: base === 'members' ? 'members' : 'manual', start, edited: true,
    ...(info.follow ? { follow: info.follow } : {}), ...(info.formedAt ? { formedAt: info.formedAt } : {}) },
    teams.map(team => ({ name: team.name, color: team.color, members: [...team.memberIds], captain: team.captainId })));
  // The moment points are counted from, on the game's own clock (reveals are stamped with it too).
  await tx.teamLineup.update({ where: { id: lineup.id }, data: { createdAt: now } });
  return lineup;
}

/** The carryover rule of the lineup the current totals are counted from (the latest that is not a plain copy). */
async function baseRule(tx: Transaction, sessionId: string) {
  const lineups = (await tx.teamLineup.findMany({ where: { sessionId }, orderBy: { number: 'desc' }, select: { carryover: true } }))
    .map(lineup => LineupInfoSchema.safeParse(lineup.carryover)).flatMap(info => info.success && info.data.scope === 'game' ? [info.data] : []);
  return (lineups.find(info => info.carryover !== 'keep') ?? lineups.at(-1))?.carryover ?? 'fresh';
}
