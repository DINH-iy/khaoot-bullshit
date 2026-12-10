import { describe, expect, it } from 'vitest';
import { cardFacts } from '../../src/authoring/drafts.js';
import { builtInGames } from '../../src/game/templates.js';

// The host menu card of one of your games: rounds, time, what is in it and its colours, drafts too.
const chaos = builtInGames.find(game => game.key === 'friday-night-chaos')!.definition;

describe('the card of one of your games', () => {
  it('reads a finished game', () => {
    const { card } = cardFacts(chaos);
    expect(card).toMatchObject({ branches: true, features: expect.arrayContaining(['quiz', 'routes']) });
    expect(card!.stageCount).toBeGreaterThan(0);
  });

  it('still reads a draft that is not finished and carries the editor layout', () => {
    // An empty question and the editor's card positions: not publishable yet, but the host menu should still say what is in it.
    const draft = structuredClone(chaos) as unknown as Record<string, unknown> & { nodes: { stages: Record<string, unknown>[] }[] };
    draft.editor = { positions: {} };
    draft.nodes[0]!.stages[0]!.prompt = '';
    const { card } = cardFacts(draft);
    expect(card).toEqual(cardFacts(chaos).card);
  });

  it('leaves the card out when not even the scenes can be read', () => {
    expect(cardFacts({ title: 'Nothing yet' })).toEqual({});
  });
});
