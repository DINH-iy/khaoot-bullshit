import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, NEW_GAME_THEME, newGameTheme, PAPER_PRESETS, paperTone, resolveTheme, THEME_PRESETS, withPaperTone } from '../src/index.js';

describe('Paper, light and dark', () => {
  it('is what new games start with; a stored game without a style keeps Party', () => {
    expect(NEW_GAME_THEME).toBe('paper-night'); expect(DEFAULT_THEME).toBe('party');
    expect(Object.keys(THEME_PRESETS).slice(0, 2)).toEqual(['paper', 'paper-night']);
  });
  it('is one style: only the background, text and button colours differ', () => {
    const { colors: light, ...lightRest } = THEME_PRESETS['paper']!.theme; const { colors: dark, ...darkRest } = THEME_PRESETS['paper-night']!.theme;
    expect(lightRest).toEqual(darkRest); expect(light.answers).toEqual(dark.answers); expect(light.answerText).toBe(dark.answerText); expect(light.background).not.toBe(dark.background);
  });
  it('knows its two sets however the game holds them, and lets go at the first changed colour', () => {
    expect(paperTone({ preset: 'paper' })).toBe('light'); expect(paperTone(newGameTheme())).toBe('dark');
    // Another corner or letter is still Paper's colours.
    expect(paperTone({ ...newGameTheme(), radius: 3 })).toBe('dark');
    expect(paperTone({ preset: 'paper', colors: { accent: '#123456' } })).toBeNull();
    expect(paperTone({ preset: 'studio' })).toBeNull(); expect(paperTone(undefined)).toBeNull();
  });
  it('swaps the colours and nothing else, there and back', () => {
    const own = { ...newGameTheme(), radius: 3, headingFont: 'serif' as const };
    const light = withPaperTone(own, 'light');
    expect({ ...light, colors: null }).toEqual({ ...own, colors: null }); expect(paperTone(light)).toBe('light');
    expect(withPaperTone(light, 'dark')).toEqual(own);
    expect(withPaperTone({ preset: 'paper' }, 'dark')).toEqual({ preset: PAPER_PRESETS.dark });
    expect(resolveTheme(withPaperTone({ preset: 'paper', radius: 2 }, 'dark'))).toEqual({ ...THEME_PRESETS['paper-night']!.theme, radius: 2 });
  });
});
