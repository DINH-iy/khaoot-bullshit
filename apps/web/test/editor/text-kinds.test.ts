import { describe, expect, it } from 'vitest';
import { resolveTheme, TEXT_TYPES } from '@party/contracts';
import { boldFor, weightOf } from '../../src/editor/look/fonts-section.js';
import { themeClass, themeStyle } from '../../src/presentation/look.js';

describe('the kinds of text keep the look’s data as it was', () => {
  it('stores each of the three weights as the old bold switch, the kind’s standard weight as nothing', () => {
    for (const type of TEXT_TYPES) for (const weight of ['regular', 'bold', 'heavy'] as const) expect(weightOf(type, boldFor(type, weight))).toBe(weight);
    expect(boldFor('heading', 'heavy')).toBeUndefined();
    expect(boldFor('body', 'bold')).toBeUndefined();
    expect(boldFor('small', 'regular')).toBe(false);
  });

  it('dresses chips, labels and timers only when the look changes Small text', () => {
    const plain = resolveTheme({ preset: 'studio' });
    expect(themeClass(plain)).not.toMatch(/-small/);
    const small = resolveTheme({ preset: 'studio', textScale: 1.2, textTypes: { small: { scale: 115, color: '#A796FF' } } });
    expect(themeClass(small)).toMatch(/\bks-small\b/);
    expect(themeClass(small)).toMatch(/\bkc-small\b/);
    expect(themeClass(small)).not.toMatch(/\bkf-small\b|\bkw-small\b/);
    // The look's overall size stays (old games keep it); Small text's own size multiplies it.
    expect(themeStyle(small)).toMatchObject({ '--r-scale': '1.2', '--r-scale-base': '1.2', '--type-small-scale': '1.15', '--type-small-color': '#A796FF' });
  });
});
