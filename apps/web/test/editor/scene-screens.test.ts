import { describe, expect, it } from 'vitest';
import { SceneScreensSchema, SceneTranslationsSchema } from '@party/contracts';
import { screenView, screenWrite, withScreen } from '../../src/editor/scene/scene-screens.js';
import type { Definition, Stage } from '../../src/editor/model.js';
import { setTranslation, textRows, translationOf } from '../../src/editor/scene/translations.js';
import { localizeStage } from '../../src/presentation/scene-translations.js';

const quiz: Stage = { key: 'q', kind: 'collect', prompt: 'Which ocean?', textBoxes: [{ key: 'play', text: 'Think hard' }],
  presentation: { theme: { colors: { accent: '#ff0000' } } } };

describe('a scene’s intro and results screens', () => {
  it('stay the same as play until they get their own look', () => {
    expect(screenView(quiz, 'results')).toBe(quiz);
    const edited = screenWrite(quiz, { ...quiz, prompt: 'Which sea?' }, 'results');
    expect(edited.prompt).toBe('Which sea?');
    expect(edited['screens']).toBeUndefined();
  });

  it('edit the screen’s own text boxes and leave the scene’s alone', () => {
    const own = withScreen(quiz, 'results', { background: 'dots', colors: { background: '#112233' } });
    const view = screenView(own, 'results');
    expect(view['textBoxes']).toEqual([]);
    // The background goes over the scene's own look, which keeps its other colours.
    expect((view['presentation'] as { theme: unknown }).theme).toEqual({ colors: { accent: '#ff0000', background: '#112233' }, background: 'dots' });

    const next = screenWrite(own, { ...view, prompt: 'Which sea?', textBoxes: [{ key: 'answer', text: 'The Pacific!' }] }, 'results');
    expect(next.prompt).toBe('Which sea?');
    expect(next['textBoxes']).toEqual(quiz['textBoxes']);
    expect(next['presentation']).toEqual(quiz['presentation']);
    const screens = SceneScreensSchema.parse(next['screens']);
    // A screen's text box always gets a place: it sits over that screen.
    expect(screens.results?.textBoxes?.[0]).toMatchObject({ key: 'answer', text: 'The Pacific!', placement: { x: 50, width: 60 } });
    expect(screens.results?.background).toBe('dots');
    expect(screens.intro).toBeUndefined();
  });

  it('go back to play’s look when their own look is taken away', () => {
    const own = withScreen(withScreen(quiz, 'intro', { graphic: 'birthday' }), 'results', {});
    expect(Object.keys(own['screens'] as object)).toEqual(['intro', 'results']);
    const back = withScreen(withScreen(own, 'intro', undefined), 'results', undefined);
    expect(back).toEqual(quiz);
  });
});

describe('translating a screen’s own text boxes', () => {
  const own = withScreen(quiz, 'intro', { textBoxes: [{ key: 'hello', text: 'Get ready!', marks: [{ start: 0, end: 3, bold: true }] }, { key: 'podium', text: '', source: 'places' }] });
  const definition = { formatVersion: 2, title: 'T', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [own] }] } as unknown as Definition;

  it('lists them in the translations, writes and clears one, in the scene’s own translations', () => {
    const rows = textRows(definition, ['a']).filter(row => row.field.startsWith('screen:'));
    // A box that fills itself (the places) is not a text to translate.
    expect(rows.map(row => [row.field, row.original, row.number])).toEqual([['screen:intro:hello', 'Get ready!', 1]]);
    const translated = setTranslation(definition, rows[0]!, 'nl', 'Klaar?');
    expect(translated.nodes[0]!.stages[0]!['translations']).toEqual({ nl: { screens: { intro: { hello: 'Klaar?' } } } });
    expect(translationOf(translated, rows[0]!, 'nl')).toBe('Klaar?');
    expect(SceneTranslationsSchema.safeParse(translated.nodes[0]!.stages[0]!['translations']).success).toBe(true);
    expect(setTranslation(translated, rows[0]!, 'nl', ' ').nodes[0]!.stages[0]!['translations']).toBeUndefined();
  });

  it('shows the room’s language on the screen, without the original’s marks', () => {
    const stage = { id: 'x', prompt: 'Which ocean?', screens: { intro: { textBoxes: [{ key: 'hello', text: 'Get ready!', marks: [{ start: 0, end: 3, bold: true }] }] } },
      translations: { nl: { screens: { intro: { hello: 'Klaar?' } } } } } as unknown as Parameters<typeof localizeStage>[0];
    expect(localizeStage(stage, 'nl').screens?.intro?.textBoxes).toEqual([{ key: 'hello', text: 'Klaar?' }]);
    expect(localizeStage(stage, 'en').screens).toBe(stage.screens);
  });
});
