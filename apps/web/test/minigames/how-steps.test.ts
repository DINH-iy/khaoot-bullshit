import { describe, expect, it } from 'vitest';
import { MINIGAME_KEYS } from '@party/contracts';
import texts from '../../src/i18n/texts.json' with { type: 'json' };
import { howSteps } from '../../src/minigames/shared/frame/how-steps.js';

const all = (texts as { texts: Record<string, { en?: string }> }).texts;

describe('how to play in three steps (page 53, 34)', () => {
  it('gives every minigame three steps, each with its own English text', () => {
    for (const game of MINIGAME_KEYS) {
      const steps = howSteps(game, undefined);
      expect(steps, game).toHaveLength(3);
      for (let step = 1; step <= 3; step++) expect(all[`minigame-kit.step.${game}.${step}`]?.en, `${game} ${step}`).toBeTruthy();
      expect(new Set(steps.map(entry => entry.text)).size, game).toBe(3);
    }
  });
  it('puts Stop the clock’s own target in its last step', () => {
    expect(howSteps('stop-clock', { targetMs: 7500 })[2]!.text).toBe('Stop at 7.50');
  });
});
