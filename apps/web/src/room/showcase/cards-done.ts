import type { RoomSnapshot } from '@party/contracts';
import { roomStage } from '../result-cards.js';
import { cardLengths, useCardIndex } from './card-clock.js';
import { showEntries } from './entries.js';

/** Whether the winner and the cards one by one (page 41) have been: then the round's result comes, with everyone in it (page 60). */
export function useCardsDone(state: RoomSnapshot | null | undefined, offset: number): boolean {
  const given = state?.view.stage; const stage = given && state.role === 'host' ? roomStage(given) : given; const mode = stage?.revealed ? stage.resultCards : undefined;
  const entries = state && stage && mode ? showEntries(state, stage) ?? [] : [];
  const index = useCardIndex(mode, cardLengths(mode, entries.map(entry => entry.kind === 'video' ? entry.durationMs ?? undefined : undefined)), offset);
  return !stage?.resultWinner && (!mode || index >= entries.length);
}
