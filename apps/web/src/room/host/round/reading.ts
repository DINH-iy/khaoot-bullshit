import type { RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * Whether the players are reading How it works now, whatever the round is: a minigame's Ready moment, a duel's or
 * Territory's, or the maker's own explanation. Not while teams are made, on a step before it (a title card), or while a
 * drawn minigame is still on its cards.
 */
export const readingNow = (stage: Stage) => Boolean(stage.explain && stage.status === 'ACTIVE' && !stage.teams?.forming && !stage.step && !(stage.minigameDraw && !stage.minigameDraw.drawn));

/** Who is ready, among the players in the room (someone who left no longer counts). */
export function readyList(state: RoomSnapshot, stage: Stage) {
  const ready = new Set(stage.explain?.readyIds ?? []); const players = state.players;
  return { players, ready, count: players.filter(player => ready.has(player.id)).length, total: stage.eligibleCount || players.length, reading: players.filter(player => !ready.has(player.id)) };
}
