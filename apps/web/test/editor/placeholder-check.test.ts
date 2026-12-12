import { describe, expect, it } from 'vitest';
import { unknownGames } from '../../src/editor/scene/placeholder-check.js';
import type { Definition } from '../../src/editor/model.js';

describe('won:/lost: steps that name no scene', () => {
  const definition = { title: 'Game', nodes: [
    { key: 'sing', stages: [{ key: 'sing', kind: 'challenge', prompt: 'Karaoke' }] },
    { key: 'duel', stages: [{ key: 'duel', kind: 'info', title: 'Reaction duel', prompt: 'Go!' }] }], edges: [] } as unknown as Definition;
  it('knows a scene by its question, title or key (any case, quoted or not) and the previous round; names the rest once', () => {
    expect(unknownGames(definition, ['{players | lost:karaoke}', '{players | won:"Reaction duel" | list}', '{players | won:sing}', '{players | lost:last}'])).toEqual([]);
    expect(unknownGames(definition, ['{players | lost:Karoke | list}', '{teams | won:Karoke}', 'no chain {here}'])).toEqual(['karoke']);
  });
});
