import { describe, expect, it } from 'vitest';
import { MINIGAME_KEYS, MinigameSettingsSchemas, type MinigameSettings } from '@party/contracts';
import { minigameResult } from '../../src/minigames/shared/result-label.js';

// The one-line result (“Done! 142 taps”): Where in the world? showed “Door 1”, Lucky doors' text, because it had no line of its own.
describe('a minigame’s one-line result', () => {
  const settings = (game: (typeof MINIGAME_KEYS)[number]) => (MinigameSettingsSchemas[game] as { parse: (value: unknown) => unknown }).parse({}) as MinigameSettings;
  it('says “Door” only for Lucky doors', () => {
    expect(minigameResult('lucky-doors', 0, {} as MinigameSettings)).toBe('Door 1');
    for (const game of MINIGAME_KEYS.filter(key => key !== 'lucky-doors')) {
      let label = '';
      try { label = minigameResult(game, 0, settings(game)); } catch { label = minigameResult(game, 0, {} as MinigameSettings); }
      expect(label, game).not.toMatch(/^Door /);
    }
  });
});
