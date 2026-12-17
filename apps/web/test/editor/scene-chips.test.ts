import { describe, expect, it } from 'vitest';
import { HideChipsSchema } from '@party/contracts';
import { sceneChips, setChipShown } from '../../src/editor/scene/fields/chips-fields.js';
import type { Stage } from '../../src/editor/model.js';

const challenge = { id: 's1', kind: 'challenge', prompt: 'Wrap a present', maxAwardMilli: '3000' } as unknown as Stage;

describe('a scene’s chips library', () => {
  it('lists the team chips with every scene that has chips, and only the chips that scene can show', () => {
    expect(sceneChips(challenge)).toContain('teams');
    expect(sceneChips(challenge)).not.toContain('captains'); // nobody answers on a phone in a challenge
    expect(sceneChips({ id: 's2', kind: 'info', prompt: 'Hi' } as unknown as Stage)).toEqual([]);
  });

  it('keeps a removed chip, so Add brings it back, and leaves hideChips out once nothing is hidden', () => {
    const removed = setChipShown(setChipShown(challenge, 'teams', false), 'judges', false);
    expect(removed['hideChips']).toEqual(['teams', 'judges']);
    expect(HideChipsSchema.safeParse(removed['hideChips']).success).toBe(true);
    expect(setChipShown(removed, 'teams', false)['hideChips']).toEqual(['teams', 'judges']); // removing twice changes nothing
    const back = setChipShown(setChipShown(removed, 'teams', true), 'judges', true);
    expect('hideChips' in back).toBe(false);
  });
});
