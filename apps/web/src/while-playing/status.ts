import { isStepMinigame, UndercoverViewSchema, type RoomSnapshot } from '@party/contracts';
import type { Waiting } from '../before-results/parts.js';
import type { Stage } from '../results/model.js';
import { seat } from '../results/rounds/shared.js';
import { captainRound } from '../room/question-stage.js';

// Who is still busy and who is done, from what every screen already gets: whose answer is in, or how far a side of a game
// of steps is. Never what anybody answered, how well they did or who was first: everybody stands in the order they joined.

/** The table of Undercover, when the round is one. */
export const undercoverOf = (stage: Stage) => stage.minigame?.game === 'undercover' ? UndercoverViewSchema.safeParse(stage.minigame.undercover?.view).data ?? null : null;

/** The players whose answer is in. */
export function answeredOf(stage: Stage): Set<string> {
  const { minigame } = stage; const done = new Set(stage.answeredIds ?? []); const teams = stage.teams?.teams ?? [];
  const team = (teamId: string | null) => teams.find(entry => entry.teamId === teamId)?.memberIds ?? [];
  // A game of steps says it per side: without options there is nothing left to choose.
  if (minigame && isStepMinigame(minigame.game)) for (const side of minigame.steps?.sides ?? []) if (!side.options) for (const id of side.playerId ? [side.playerId] : team(side.teamId)) done.add(id);
  for (const teamId of stage.answeredTeamIds ?? []) for (const id of team(teamId)) done.add(id);
  for (const id of undercoverOf(stage)?.voters ?? []) done.add(id);
  return done;
}

/** Everybody in the round, busy or done: the teams when it is played in teams. */
export function playingPeople(state: RoomSnapshot, stage: Stage): Waiting[] {
  const done = answeredOf(stage); const together = stage.minigame?.game === 'undercover';
  const teams = together || stage.teams?.forming ? [] : (stage.teams?.teams ?? []).filter(team => team.teamId && team.memberIds.some(id => state.players.some(player => player.id === id)));
  if (teams.length) return teams.map(team => { const members = team.memberIds.filter(id => done.has(id)); return { entrant: seat(state, stage, { playerId: null, teamId: team.teamId }), out: false,
    doneIds: members, done: captainRound(stage) ? Boolean(stage.answeredTeamIds?.includes(team.teamId!) ?? members.length) : members.length === team.memberIds.length }; });
  // Whom a question is about does not answer it: they are on the screen already.
  return state.players.filter(player => player.id !== stage.aboutPlayer?.subjectId).map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: false, done: done.has(player.id) }));
}
/** Whether the screen may say per player who is done. In Who wrote this? its writer is the one who cannot answer: a tick on
    everybody else would point at them, so there only the count shows. */
export const namesDone = (stage: Stage) => stage.kind !== 'whowrote';
