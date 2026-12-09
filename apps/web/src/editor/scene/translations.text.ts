import { defineTexts } from '../../i18n/texts.js';

// The Languages dialog (boards Translations, TranslationsAddLang, TranslationsPhone). English only for now (OPEN_POINTS.md §15).
const EN = {
  title: 'Languages', sub: 'Players pick their language on their phone; the shared screen uses the room’s language',
  add: 'Add a language', addHead: 'Pick a language', onlyMissing: 'Only missing', where: 'Where', original: 'Original', empty: 'Empty shows the original text',
  copy: 'Copy the original into “{where}”', translationOf: '{language}: {where} of {scene}', foot: '{language}: {done} of {total} texts · this game, all scenes', saved: 'Saved as you type',
  none: 'No language added yet. Add one, and every text of the game gets a field next to its original.', allDone: 'Every text has a translation in {language}.',
  fieldTitle: 'Title', fieldPrompt: 'Text', fieldExplanation: 'Intro text', fieldOption: 'Option {number}', fieldAnswer: 'Answer {number}', fieldItem: 'Item {number}', part: 'part {number}',
  languages: 'Languages', count: '{done} of {total}', open: 'Translate into {language}: {done} of {total} texts done', remove: 'Remove {language}', removed: 'Removed the {language} texts.',
  noTexts: 'This game has no texts to translate yet.',
  find: 'Find a language', addedTag: 'Added', addHint: 'Adds a tab here with every text still empty. Players pick it when they join; anything not translated shows in the original.',
  export: 'Export for a translator', translateTo: 'Translate to {language}', done: 'Done', progress: '{done} of {total}', copyOriginal: 'Copy the original',
  back: 'Back', next: 'Next', nextMissing: 'Next missing', noLanguageFound: 'No language with that name.',
} as const;
export const TRANSLATIONS_TEXTS = defineTexts('editor-translations', EN, { nl: EN, de: EN, ro: EN });
