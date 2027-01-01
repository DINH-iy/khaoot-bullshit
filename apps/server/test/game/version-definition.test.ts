import { describe, expect, it } from 'vitest';
import { versionDefinition } from '../../src/game/definition.js';
import { preparedGame } from '../../src/game/prepared-game.js';

const saved = () => JSON.parse(JSON.stringify(preparedGame)) as unknown;

describe('a saved version is parsed once', () => {
  it('answers the same parsed game for the same version, frozen so no reader can change it for the others', () => {
    const first = versionDefinition({ id: 'version-a', definition: saved() });
    expect(versionDefinition({ id: 'version-a', definition: saved() })).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.nodes[0])).toBe(true);
    expect(() => { (first as { title: string }).title = 'changed'; }).toThrow();
  });

  it('keeps only recent versions, and still refuses a broken one', () => {
    const first = versionDefinition({ id: 'version-old', definition: saved() });
    for (let index = 0; index < 40; index++) versionDefinition({ id: `version-${index}`, definition: saved() });
    expect(versionDefinition({ id: 'version-old', definition: saved() })).not.toBe(first);
    expect(() => versionDefinition({ id: 'version-broken', definition: { formatVersion: 1 } })).toThrow();
  });
});
