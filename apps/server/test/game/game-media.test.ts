import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { gameMediaIds } from '../../src/game/room-settings.js';
import type { GameDefinition } from '../../src/game/definition.js';

describe('the files a game names for the screens to load ahead', () => {
  it('finds ids anywhere in the game, but never in a quiz board, whose files go by their round', () => {
    const [picture, logo, board] = [randomUUID(), randomUUID(), randomUUID()];
    const definition = {
      formatVersion: 1, title: 'T', startNodeKey: 'a', edges: [], presentation: { theme: { logo: { id: logo.toUpperCase() } } },
      nodes: [
        { key: 'a', stages: [{ key: 's', kind: 'info', media: { id: picture, kind: 'image' } }] },
        { key: 'b', stages: [{ key: 'q', kind: 'quizboard', categories: [{ questions: [{ media: { id: board, kind: 'image' } }] }] }] },
      ],
    } as unknown as GameDefinition;
    const ids = gameMediaIds(definition);
    expect(ids).toEqual(expect.arrayContaining([picture, logo]));
    expect(ids).not.toContain(board);
  });
});
