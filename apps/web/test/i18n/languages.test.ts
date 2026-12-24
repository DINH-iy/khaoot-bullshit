import { describe, expect, it } from 'vitest';
import { GAME_LANGUAGES, HANGMAN_HARD_WORDS, HANGMAN_WORD_LANGUAGES, HANGMAN_WORDS, UNDERCOVER_LANGUAGES, UNDERCOVER_PAIRS } from '@party/contracts';
import { LANGUAGES } from '../../src/i18n/language.js';
import { localizeDiagnostics } from '../../src/editor/shell/diagnostics.js';
import { ANIMATION_WORD_LISTS } from '../../src/minigames/relay-drawing/animation-relay.js';

// The owner's rule (11 December 2026): a language of the app is also a language of the games. Adding one to
// texts.json therefore also needs everything below; this test names what the new language still lacks.
const app = Object.keys(LANGUAGES);
const issue = { code: 'Unreachable node', message: 'Nothing leads to this scene. Connect a scene to it, or delete it.', nodeKey: null, stageIndex: null, path: '' };

describe('every app language is a game language too', () => {
  it('has the same languages in texts.json, the games (GAME_LANGUAGES) and the minigames’ word lists', () => {
    expect([...GAME_LANGUAGES], 'GAME_LANGUAGES in packages/contracts/src/presentation.ts').toEqual(app);
    expect([...HANGMAN_WORD_LANGUAGES], 'HANGMAN_WORD_LANGUAGES (hangman.ts)').toEqual(app);
    expect([...UNDERCOVER_LANGUAGES], 'UNDERCOVER_LANGUAGES (undercover.ts)').toEqual(app);
  });
  it('has words for hangman, undercover and the relay drawing in every language', () => {
    const missing = app.flatMap(language => [
      ...(HANGMAN_WORDS[language as keyof typeof HANGMAN_WORDS]?.length ? [] : [`hangman words in ${language}`]),
      ...(HANGMAN_HARD_WORDS[language as keyof typeof HANGMAN_HARD_WORDS]?.length ? [] : [`harder hangman words in ${language}`]),
      ...(UNDERCOVER_PAIRS[language as keyof typeof UNDERCOVER_PAIRS]?.length ? [] : [`undercover pairs in ${language}`]),
      ...(ANIMATION_WORD_LISTS[language]?.length ? [] : [`relay drawing words in ${language} (animation-relay.tsx)`]),
    ]);
    expect(missing).toEqual([]);
  });
  it('explains the editor’s problems in every language (editor/shell/diagnostics.ts)', () => {
    const untranslated = app.filter(language => language !== 'en' && localizeDiagnostics([issue], language as keyof typeof LANGUAGES)[0]!.message === issue.message);
    expect(untranslated).toEqual([]);
  });
});
