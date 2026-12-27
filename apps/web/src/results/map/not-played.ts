import type { RoomSnapshot } from '@party/contracts';
import { personOf, type Entrant, type Stage } from '../model.js';

/** Everybody in the room without a result of their own, as the row of a map's result ends with them; who came too late for this place last of all. */
export function notPlayed(state: RoomSnapshot, stage: Stage, known: ReadonlySet<string>): { entrant: Entrant; late: boolean }[] {
  return state.players.filter(player => !known.has(player.id)).map(player => ({ late: stage.minigame?.geoLate?.includes(player.id) ?? false,
    entrant: { key: player.id, name: player.displayName, person: personOf(state, player.id), team: null, place: null, winner: false, milli: null, entry: { playerId: player.id, teamId: null, value: null, place: null } } })).sort((a, b) => Number(a.late) - Number(b.late));
}
