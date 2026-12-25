import type { ReactNode } from 'react';
import type { Entrant } from '../results/model.js';
import { useReactions, type ReactionStore } from '../room-extras/reactions.js';

/** A player's latest reaction on their face, while the scoreboard is on the shared screen. */
export function ScoreBubbles({ store, children }: { store: ReactionStore | undefined; children: (extra: (entrant: Entrant) => ReactNode) => ReactNode }) {
  const bubbles = new Map(useReactions(store).map(reaction => [reaction.playerId, reaction]));
  return children(entrant => { const bubble = bubbles.get(entrant.key); return bubble && <i key={bubble.id} className={`res-bubble score-reaction ${bubble.kind}`} aria-hidden="true">{bubble.value}</i>; });
}
