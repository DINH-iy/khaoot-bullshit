import { brickMap, defaultLook, MINIGAMES, raceProgress, SPEED_RUN_COURSE, startBrickRun, type BrickSettings, type MinigameKey, type MinigameSettings, type PlayerLook, type RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { teamScored } from '../minigames/shared/frame/team-frame.js';

// Who stands on a result screen, best first, from what the server sent with the reveal. Nothing here is worked out that
// the server did not decide: places and points are its own; only who has no place gets an order (who got furthest).

export type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
export type Entry = Answer['entries'][number];
export interface Person { id: string; name: string; look: PlayerLook }
export interface Side { id: string; name: string; color: string; mark: string; members: Person[] }
export interface Entrant {
  key: string; name: string; person: Person | null; team: Side | null;
  /** The server's place (null: no result, wrong or out). */ place: number | null;
  /** Whether it stands with a crown. */ winner: boolean;
  /** The points it got, in thousandths; null for none. */ milli: string | null;
  entry: Entry;
}
export interface Result { game: MinigameKey; settings: MinigameSettings; stage: Stage; answer: Answer; entrants: Entrant[]; winners: Entrant[]; /** The lanes of a team round whose members' results are combined. */ combined: boolean }

export function personOf(state: RoomSnapshot, id: string): Person {
  const player = state.players.find(entry => entry.id === id);
  return { id, name: player?.displayName ?? translate('play', 'formerPlayer'), look: player?.look ?? defaultLook(id) };
}
export function sideOf(state: RoomSnapshot, stage: Stage, teamId: string): Side {
  const team = stage.teams?.teams.find(entry => entry.teamId === teamId); const relay = stage.minigame?.relay?.teams.find(entry => entry.teamId === teamId);
  const standing = state.view.teamStandings?.find(entry => entry.teamId === teamId);
  const name = team?.name ?? relay?.name ?? standing?.name ?? '';
  return { id: teamId, name, color: team?.color ?? standing?.color ?? 'var(--r-accent)', mark: team?.celebration?.emoji ?? standing?.celebration?.emoji ?? [...name][0]?.toUpperCase() ?? '', members: (team?.memberIds ?? relay?.drawers ?? standing?.memberIds ?? []).map(id => personOf(state, id)) };
}
const worth = (milli: string | undefined | null) => milli && Number(milli) !== 0 ? milli : null;

/** How far an entry got that has no place: more is further. */
function reached(result: Pick<Result, 'game' | 'settings' | 'stage'>, entry: Entry): number {
  if (result.game === 'speed-run') return progressOf(result, entry);
  if (result.game === 'brick-rally') return entry.bricks ? -entry.bricks.left : -Infinity;
  return entry.value ?? -Infinity;
}
/** Speed run: how much of the way this side did, 0 to 1. */
export function progressOf({ settings, stage }: Pick<Result, 'settings' | 'stage'>, entry: Entry): number {
  const side = stage.minigame?.steps?.sides.find(row => entry.playerId ? row.playerId === entry.playerId : row.teamId === entry.teamId);
  const cell = (side?.view as { cell?: number } | null | undefined)?.cell;
  return cell === undefined ? 0 : raceProgress((settings as { course?: readonly string[] }).course ?? SPEED_RUN_COURSE, cell);
}

/** Speed run and Hangman: who set off but was not done yet. The server's results only have who was; how far the others got is in their side. */
function onTheWay(stage: Stage, answer: Answer): Entry[] {
  if (answer.game !== 'speed-run' && answer.game !== 'hangman') return [];
  return (stage.minigame?.steps?.sides ?? []).filter(side => (side.playerId ?? side.teamId) && side.step > 0 && !answer.entries.some(entry => side.playerId ? entry.playerId === side.playerId : !entry.playerId && entry.teamId === side.teamId))
    .map(side => ({ playerId: side.playerId, teamId: side.playerId ? null : side.teamId, value: null, place: null }));
}

export function resultOf(state: RoomSnapshot, stage: Stage, answer: Answer): Result {
  const game = answer.game; const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings; const base = { game, settings, stage };
  const awards = new Map((stage.reveal?.awards ?? []).map(award => [award.playerId, award.amountMilli])); const teamAwards = new Map((stage.reveal?.teamAwards ?? []).map(award => [award.teamId, award.amountMilli]));
  const sides = answer.entries.filter(entry => !entry.playerId && entry.teamId); const combined = teamScored(stage) && sides.length > 0;
  const rows = combined ? sides : [...answer.entries.filter(entry => entry.playerId ?? entry.teamId), ...onTheWay(stage, answer)];
  const entrants = rows.map((entry): Entrant => {
    const person = entry.playerId ? personOf(state, entry.playerId) : null; const team = !person && entry.teamId ? sideOf(state, stage, entry.teamId) : null;
    const milli = person ? awards.get(person.id) : teamAwards.get(team!.id) ?? team!.members.map(member => awards.get(member.id)).find(amount => worth(amount));
    return { key: person?.id ?? team!.id, name: person?.name ?? team!.name, person, team, place: entry.place, winner: entry.place === 1, milli: worth(milli), entry };
  }).sort((a, b) => (a.place ?? 9999) - (b.place ?? 9999) || (a.place === null && b.place === null ? reached(base, b.entry) - reached(base, a.entry) || 0 : 0));
  // Nobody has a place: who got furthest leads, when anybody got anywhere (Brick Rally).
  if (game === 'brick-rally' && entrants.length && entrants.every(entry => entry.place === null) && entrants[0]!.entry.bricks && entrants[0]!.entry.bricks.left < startBrickRun(brickMap(settings as BrickSettings)).remaining) {
    const best = entrants[0]!.entry.bricks.left; for (const entrant of entrants) entrant.winner = entrant.entry.bricks?.left === best;
  }
  return { ...base, answer, entrants, winners: entrants.filter(entrant => entrant.winner), combined };
}
/** Which place each entrant's card, lane or row has on the screen, ties sharing one. */
export const placesShown = (entrants: readonly Entrant[]): number[] => entrants.map((entrant, index) => {
  if (entrant.winner) return 1; if (entrant.place !== null) return entrant.place;
  return index + 1;
});
/** The place of a result among all of them, most first: equal ones share one. */
export const placeOf = (value: number, all: readonly number[]) => 1 + all.filter(other => other > value).length;
