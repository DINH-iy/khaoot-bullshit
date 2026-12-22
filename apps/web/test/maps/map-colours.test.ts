import { describe, expect, it } from 'vitest';
import { contrast, resolveTheme, THEME_PRESETS } from '@party/contracts';
import { mapColours } from '../../src/presentation/map-colours.js';
import { themeStyle } from '../../src/presentation/look.js';

// Page 47: the map takes its colours from the game's style.
describe('map colours', () => {
  it('keeps land at least 1.6 : 1 against the sea in every dark built-in style', () => {
    for (const [key, preset] of Object.entries(THEME_PRESETS)) {
      const colours = mapColours(preset.theme);
      if (colours.light) continue;
      expect(contrast(colours.land, colours.sea1), key).toBeGreaterThanOrEqual(1.6);
    }
  });

  it('turns light styles around: a tinted sea, near-white land and a darker gold', () => {
    const clean = mapColours(THEME_PRESETS['clean']!.theme);
    expect(clean.light).toBe(true);
    expect(clean.hit).toBe('#e58a00');
    expect(contrast(clean.land, '#ffffff')).toBeLessThan(1.15);
    expect(clean.glowOn).toBe(true);
    expect(clean.stars).toBe(false);
  });

  it('matches the board for Ocean and Studio', () => {
    // The board's rule (map-colours.js) for Ocean: sea from surface and second background, glow from the accent.
    // (MapEd's swatches #0A2F43 / #27667A were picked by hand; DIFFERENCES.md, 47.)
    const ocean = mapColours(THEME_PRESETS['ocean']!.theme);
    expect(ocean).toMatchObject({ glow: '#5ce1e6', sea1: '#093147', land: '#205d71', glowOn: true });
    expect(mapColours(THEME_PRESETS['studio']!.theme)).toMatchObject({ sea1: '#25223d', land: '#46406a' });
  });

  it('puts stars behind the globe only on the glowing dark styles, unless Look › Map says otherwise', () => {
    expect(mapColours(THEME_PRESETS['space']!.theme).stars).toBe(true);
    expect(mapColours(THEME_PRESETS['party']!.theme).stars).toBe(true);
    expect(mapColours(THEME_PRESETS['ocean']!.theme).stars).toBe(false);
    expect(mapColours(resolveTheme({ preset: 'ocean' }, { mapStars: true })).stars).toBe(true);
    expect(mapColours(resolveTheme({ preset: 'clean' }, { mapStars: true })).stars).toBe(false);
  });

  it('uses Look › Map’s own colours and keeps the gold', () => {
    const own = mapColours(resolveTheme({ preset: 'party' }, { mapColors: { sea: '#102030', land: '#405060', glow: '#ff00ff' } }));
    expect(own).toMatchObject({ sea1: '#102030', land: '#405060', glow: '#ff00ff', hit: '#ffc53d' });
  });

  it('adds the map variables to every look, and older themes resolve as before', () => {
    const style = themeStyle(resolveTheme()) as Record<string, string>;
    expect(style['--m-sea1']).toMatch(/^#[0-9a-f]{6}$/);
    expect(style['--m-land']).toMatch(/^#[0-9a-f]{6}$/);
    expect(resolveTheme({ preset: 'neon' }).mapColors).toEqual({});
  });
});
